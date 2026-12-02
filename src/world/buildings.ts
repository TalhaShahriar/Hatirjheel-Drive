import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import { registerBookmark } from '../debug/bookmarks';
import { createFacadeMaterial, type FacadeMaterialSet } from '../render/materials/facadeMaterial';
import { loadBakedAO, loadProbes, sampleProbeMultiplier, type ProbeData } from './aoLoader';
import {
  buildBuildingGeometry,
  cleanBuildingRing,
  computeBuildingColor,
  computeBuildingHeight,
  computeMinimumAreaOBB,
  mergeBuildingBuffers,
  type BuildingBuffers,
} from './buildingGeometry';
import { getLoopPointAtFraction } from './roads';
import type { WorldData } from './worldData';

interface RooftopPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  isTank: boolean;
  darkTank: boolean;
}

interface BuildingChunk {
  cx: number;
  cz: number;
  mesh: THREE.Mesh;
  tankMesh: THREE.InstancedMesh | null;
  acMesh: THREE.InstancedMesh | null;
  colliders: { body: RAPIER.RigidBody; collider: RAPIER.Collider }[];
}

function toBuildingGeometry(buf: BuildingBuffers): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(buf.normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(buf.uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(buf.colors, 3));
  geo.setAttribute('aBuildingSeed', new THREE.BufferAttribute(buf.seeds, 1));
  geo.setIndex(new THREE.BufferAttribute(buf.indices, 1));
  return geo;
}

function buildRoadSpatialGrid(worldData: WorldData, cellSize: number): Map<string, [number, number][]> {
  const grid = new Map<string, [number, number][]>();
  const addPt = (x: number, z: number): void => {
    const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
    let list = grid.get(key);
    if (!list) {
      list = [];
      grid.set(key, list);
    }
    list.push([x, z]);
  };

  for (const road of worldData.roads) {
    if (road.kind !== 'drivable') continue;
    const pts = road.points;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i]!;
      addPt(a[0], a[1]);
      if (i + 1 < pts.length) {
        const b = pts[i + 1]!;
        const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.floor(dist / 8);
        for (let s = 1; s <= steps; s += 1) {
          const t = s / (steps + 1);
          addPt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        }
      }
    }
  }
  return grid;
}

function isNearDrivableRoad(
  ring: readonly [number, number][],
  grid: Map<string, [number, number][]>,
  cellSize: number,
  maxDistSq: number,
): boolean {
  for (const [vx, vz] of ring) {
    const cx = Math.floor(vx / cellSize);
    const cz = Math.floor(vz / cellSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const pts = grid.get(`${cx + dx},${cz + dz}`);
        if (!pts) continue;
        for (const [rx, rz] of pts) {
          const ddx = vx - rx;
          const ddz = vz - rz;
          if (ddx * ddx + ddz * ddz <= maxDistSq) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

function minDistToLakeSq(x: number, z: number, lakePts: readonly [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < lakePts.length; i += 2) {
    const p = lakePts[i]!;
    const dx = x - p[0];
    const dz = z - p[1];
    const dSq = dx * dx + dz * dz;
    if (dSq < best) best = dSq;
  }
  return best;
}

/** Chunked Dhaka building skyline with TSL facades, rooftop props, and OBB colliders. */
export class BuildingsSystem implements System {
  readonly name = 'buildings';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private materials: FacadeMaterialSet | null = null;
  private readonly chunks = new Map<string, BuildingChunk>();
  private tankGeo: THREE.CylinderGeometry | null = null;
  private tankMat: THREE.MeshStandardMaterial | null = null;
  private acGeo: THREE.BoxGeometry | null = null;
  private acMat: THREE.MeshStandardMaterial | null = null;
  private lodMat: THREE.MeshStandardMaterial | null = null;
  private probeData: ProbeData | null = null;
  private currentEnvMult = 1.0;

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  async init(ctx: GameContext): Promise<void> {
    this.ctx = ctx;
    const [mat, aoData, probeData] = await Promise.all([
      createFacadeMaterial(),
      loadBakedAO(),
      loadProbes(),
    ]);
    this.materials = mat;
    this.probeData = probeData;

    this.tankGeo = new THREE.CylinderGeometry(1.2, 1.2, 1.6, 10);
    this.tankMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.1 });
    this.acGeo = new THREE.BoxGeometry(0.8, 0.6, 0.6);
    this.acMat = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.55, metalness: 0.2 });
    this.lodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0x1a1510, emissiveIntensity: 0.4 });

    const lakePts: [number, number][] = [];
    for (const lake of this.worldData.lakes) {
      for (const pt of lake.outer) {
        lakePts.push(pt);
      }
    }

    const roadGridCell = 30;
    const roadGrid = buildRoadSpatialGrid(this.worldData, roadGridCell);
    const colliderDistSq = config.buildings.colliderRoadDist ** 2;
    const chunkSize = config.buildings.chunkSize;

    const chunkBuffers = new Map<string, BuildingBuffers[]>();
    const chunkRooftops = new Map<string, RooftopPlacement[]>();
    const chunkColliders = new Map<string, { body: RAPIER.RigidBody; collider: RAPIER.Collider }[]>();

    let densestKey = '0,0';
    let densestCount = 0;

    for (const b of this.worldData.buildings) {
      const cleaned = cleanBuildingRing(b.ring);
      if (!cleaned) continue;
      const { ring, area } = cleaned;

      let cx = 0;
      let cz = 0;
      for (const p of ring) {
        cx += p[0];
        cz += p[1];
      }
      cx /= ring.length;
      cz /= ring.length;

      const distLake = Math.sqrt(minDistToLakeSq(cx, cz, lakePts));
      const height = computeBuildingHeight(b, distLake);
      const color = computeBuildingColor(b.id);
      const key = `${Math.floor(cx / chunkSize)},${Math.floor(cz / chunkSize)}`;
      const aoChunk = aoData?.chunks[key];
      const bIdx = chunkBuffers.get(key)?.length ?? 0;
      if (aoChunk && bIdx < aoChunk.count) {
        const ao = (aoData.data[aoChunk.offset + bIdx] ?? 255) / 255;
        const aoFactor = 0.6 + 0.4 * ao;
        color[0] *= aoFactor;
        color[1] *= aoFactor;
        color[2] *= aoFactor;
      }
      const seed = (b.id % 10000) + 1;
      const buf = buildBuildingGeometry(ring, height, color, seed);

      let list = chunkBuffers.get(key);
      if (!list) {
        list = [];
        chunkBuffers.set(key, list);
      }
      list.push(buf);
      if (list.length > densestCount) {
        densestCount = list.length;
        densestKey = key;
      }

      if (area > config.buildings.rooftopMinAreaSqM) {
        const rng = makeRng(config.seed + b.id * 31);
        const propCount = 1 + Math.floor(rng() * 3);
        let rList = chunkRooftops.get(key);
        if (!rList) {
          rList = [];
          chunkRooftops.set(key, rList);
        }
        for (let p = 0; p < propCount; p += 1) {
          const isTank = p === 0 && rng() < 0.7;
          rList.push({
            x: cx + (rng() - 0.5) * 3.0,
            y: height + (isTank ? 0.8 : 0.3),
            z: cz + (rng() - 0.5) * 3.0,
            yaw: rng() * Math.PI * 2,
            isTank,
            darkTank: rng() < 0.5,
          });
        }
      }

      if (isNearDrivableRoad(ring, roadGrid, roadGridCell, colliderDistSq)) {
        const obb = computeMinimumAreaOBB(ring);
        const col = ctx.physics.createStaticCuboid(
          [obb.halfW, height * 0.5, obb.halfD],
          [obb.cx, height * 0.5, obb.cz],
          obb.yawRad,
        );
        let cList = chunkColliders.get(key);
        if (!cList) {
          cList = [];
          chunkColliders.set(key, cList);
        }
        cList.push(col);
      }
    }

    const dummy = new THREE.Object3D();
    const tankColorBlack = new THREE.Color(0x1b2028);
    const tankColorBlue = new THREE.Color(0x4b5c6b);

    for (const [key, parts] of chunkBuffers) {
      const merged = mergeBuildingBuffers(parts);
      const geo = toBuildingGeometry(merged);
      const mesh = new THREE.Mesh(geo, this.materials.facade);
      mesh.name = `buildings_${key}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      ctx.scene.add(mesh);

      const rooftops = chunkRooftops.get(key) ?? [];
      const tanks = rooftops.filter((r) => r.isTank);
      const acs = rooftops.filter((r) => !r.isTank);

      let tankMesh: THREE.InstancedMesh | null = null;
      if (tanks.length > 0) {
        tankMesh = new THREE.InstancedMesh(this.tankGeo, this.tankMat, tanks.length);
        for (let i = 0; i < tanks.length; i += 1) {
          const t = tanks[i]!;
          dummy.position.set(t.x, t.y, t.z);
          dummy.rotation.set(0, t.yaw, 0);
          dummy.updateMatrix();
          tankMesh.setMatrixAt(i, dummy.matrix);
          tankMesh.setColorAt(i, t.darkTank ? tankColorBlack : tankColorBlue);
        }
        tankMesh.instanceMatrix.needsUpdate = true;
        if (tankMesh.instanceColor) tankMesh.instanceColor.needsUpdate = true;
        ctx.scene.add(tankMesh);
      }

      let acMesh: THREE.InstancedMesh | null = null;
      if (acs.length > 0) {
        acMesh = new THREE.InstancedMesh(this.acGeo, this.acMat, acs.length);
        for (let i = 0; i < acs.length; i += 1) {
          const a = acs[i]!;
          dummy.position.set(a.x, a.y, a.z);
          dummy.rotation.set(0, a.yaw, 0);
          dummy.updateMatrix();
          acMesh.setMatrixAt(i, dummy.matrix);
        }
        acMesh.instanceMatrix.needsUpdate = true;
        ctx.scene.add(acMesh);
      }

      const [kx, kz] = key.split(',').map(Number);
      this.chunks.set(key, {
        cx: ((kx ?? 0) + 0.5) * chunkSize,
        cz: ((kz ?? 0) + 0.5) * chunkSize,
        mesh,
        tankMesh,
        acMesh,
        colliders: chunkColliders.get(key) ?? [],
      });
    }

    const [dcx, dcz] = densestKey.split(',').map(Number);
    const targetX = ((dcx ?? 0) + 0.5) * chunkSize;
    const targetZ = ((dcz ?? 0) + 0.5) * chunkSize;
    registerBookmark('skyline', () => {
      const pose = getLoopPointAtFraction(0.5);
      return {
        position: [pose.x, pose.y + 3, pose.z],
        target: [targetX, 18, targetZ],
      };
    });
  }

  update(dt = 0.016): void {
    if (!this.ctx || !this.materials || !this.lodMat) return;
    const cam = this.ctx.camera.position;
    if (this.probeData) {
      const targetMult = sampleProbeMultiplier(this.probeData, cam.x, cam.z);
      this.currentEnvMult += (targetMult - this.currentEnvMult) * Math.min(1, dt * 2);
      this.ctx.scene.environmentIntensity = config.lighting.environmentIntensity * this.currentEnvMult;
    }
    for (const c of this.chunks.values()) {
      const dist = Math.hypot(c.cx - cam.x, c.cz - cam.z);
      const targetMat = dist > 400 ? this.lodMat : this.materials.facade;
      if (c.mesh.material !== targetMat) {
        c.mesh.material = targetMat;
      }
    }
  }

  dispose(): void {
    if (!this.ctx) return;
    for (const chunk of this.chunks.values()) {
      this.ctx.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      if (chunk.tankMesh) this.ctx.scene.remove(chunk.tankMesh);
      if (chunk.acMesh) this.ctx.scene.remove(chunk.acMesh);
      for (const col of chunk.colliders) {
        this.ctx.physics.remove(col.body);
      }
    }
    this.chunks.clear();
    this.tankGeo?.dispose();
    this.tankMat?.dispose();
    this.acGeo?.dispose();
    this.acMat?.dispose();
    this.materials?.dispose();
    this.ctx = null;
  }
}
