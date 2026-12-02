import * as THREE from 'three/webgpu';
import { float, positionLocal, positionWorld, sin, time, vec3 } from 'three/tsl';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import type { WorldData } from './worldData';

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  kind: 'broadleaf' | 'palm' | 'bush';
  tint: number;
}

interface TreeChunk {
  cx: number;
  cz: number;
  broadleaf: THREE.InstancedMesh | null;
  palm: THREE.InstancedMesh | null;
  bush: THREE.InstancedMesh | null;
  impostor: THREE.InstancedMesh | null;
}

const CHUNK_SIZE = 250;

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vertCount = 0;
  let idxCount = 0;
  for (const g of geos) {
    vertCount += g.getAttribute('position').count;
    idxCount += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const pos = new Float32Array(vertCount * 3);
  const norm = new Float32Array(vertCount * 3);
  const idx = new Uint32Array(idxCount);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    pos.set(p.array as Float32Array, vOff * 3);
    norm.set(n.array as Float32Array, vOff * 3);
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i += 1) {
        idx[iOff + i] = (gi[i] ?? 0) + vOff;
      }
      iOff += gi.length;
    } else {
      for (let i = 0; i < p.count; i += 1) {
        idx[iOff + i] = vOff + i;
      }
      iOff += p.count;
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function buildBroadleafGeo(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 6);
  trunk.translate(0, 1.3, 0);
  const c1 = new THREE.IcosahedronGeometry(1.5, 1);
  c1.translate(0, 3.2, 0);
  const c2 = new THREE.IcosahedronGeometry(1.2, 1);
  c2.translate(0.5, 4.1, 0.3);
  const c3 = new THREE.IcosahedronGeometry(1.0, 1);
  c3.translate(-0.4, 4.6, -0.3);
  return mergeGeos([trunk, c1, c2, c3]);
}

function buildPalmGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s += 1) {
    const seg = new THREE.CylinderGeometry(0.12 - s * 0.012, 0.14 - s * 0.012, 1.25, 6);
    seg.translate(Math.sin(s * 0.2) * 0.15, 0.6 + s * 1.15, 0);
    parts.push(seg);
  }
  for (let f = 0; f < 8; f += 1) {
    const angle = (f / 8) * Math.PI * 2;
    const frond = new THREE.BoxGeometry(0.38, 0.06, 2.2);
    frond.translate(0, 0, 1.1);
    frond.rotateX(0.32);
    frond.rotateY(angle);
    frond.translate(0.2, 6.1, 0);
    parts.push(frond);
  }
  return mergeGeos(parts);
}

function buildBushGeo(): THREE.BufferGeometry {
  const b1 = new THREE.IcosahedronGeometry(0.75, 1);
  b1.translate(0, 0.55, 0);
  const b2 = new THREE.IcosahedronGeometry(0.55, 1);
  b2.translate(0.45, 0.45, 0.25);
  return mergeGeos([b1, b2]);
}

function buildImpostorGeo(): THREE.BufferGeometry {
  const p1 = new THREE.PlaneGeometry(3.2, 5.2);
  p1.translate(0, 2.6, 0);
  const p2 = new THREE.PlaneGeometry(3.2, 5.2);
  p2.rotateY(Math.PI * 0.5);
  p2.translate(0, 2.6, 0);
  return mergeGeos([p1, p2]);
}

function createSwayMaterial(baseColor: number, isDoubleSided = false): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: baseColor,
    roughness: 0.85,
    metalness: 0.0,
    side: isDoubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
  const swayWeight = positionLocal.y.mul(0.25).clamp(0, 1);
  const phase = time.mul(0.8).add(positionWorld.x.mul(0.17)).add(positionWorld.z.mul(0.13));
  const dx = sin(phase).mul(0.05).mul(swayWeight);
  const dz = sin(phase.mul(1.3).add(1.1)).mul(0.035).mul(swayWeight);
  mat.positionNode = positionLocal.add(vec3(dx, float(0), dz));
  return mat;
}

/** Instanced OSM + walkway trees and embankment bushes with TSL wind sway and 150m/450m LOD. */
export class TreesSystem implements System {
  readonly name = 'trees';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly chunks: TreeChunk[] = [];
  private broadleafGeo: THREE.BufferGeometry | null = null;
  private palmGeo: THREE.BufferGeometry | null = null;
  private bushGeo: THREE.BufferGeometry | null = null;
  private impostorGeo: THREE.BufferGeometry | null = null;
  private treeMat: THREE.MeshStandardNodeMaterial | null = null;
  private impostorMat: THREE.MeshStandardNodeMaterial | null = null;

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    this.broadleafGeo = buildBroadleafGeo();
    this.palmGeo = buildPalmGeo();
    this.bushGeo = buildBushGeo();
    this.impostorGeo = buildImpostorGeo();
    this.treeMat = createSwayMaterial(0x2d5a34, false);
    this.impostorMat = createSwayMaterial(0x234629, true);

    const rng = makeRng(config.seed + 4201);
    const placements: TreePlacement[] = [];

    // 1. OSM tree nodes
    for (const [x, z] of this.worldData.trees) {
      placements.push({
        x,
        z,
        scale: 0.8 + rng() * 0.6,
        yaw: rng() * Math.PI * 2,
        kind: rng() < 0.25 ? 'palm' : 'broadleaf',
        tint: 0.8 + rng() * 0.35,
      });
    }

    // 2. Walkway trees every 10 m
    for (const road of this.worldData.roads) {
      if (road.kind !== 'walkway' || road.points.length < 2) continue;
      let acc = 0;
      for (let i = 0; i < road.points.length - 1; i += 1) {
        const a = road.points[i]!;
        const b = road.points[i + 1]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        const nx = -dz / len;
        const nz = dx / len;
        acc += len;
        if (acc >= 10) {
          acc = 0;
          const side = rng() < 0.5 ? 1 : -1;
          const off = road.width * 0.5 + 3.2;
          placements.push({
            x: a[0] + nx * side * off,
            z: a[1] + nz * side * off,
            scale: 0.8 + rng() * 0.6,
            yaw: rng() * Math.PI * 2,
            kind: rng() < 0.22 ? 'palm' : 'broadleaf',
            tint: 0.8 + rng() * 0.35,
          });
        }
      }
    }

    // 3. Embankment bushes
    for (const lake of this.worldData.lakes) {
      for (let i = 0; i < lake.outer.length; i += 8) {
        const pt = lake.outer[i]!;
        if (rng() < 0.45) {
          placements.push({
            x: pt[0] + (rng() - 0.5) * 1.5,
            z: pt[1] + (rng() - 0.5) * 1.5,
            scale: 0.7 + rng() * 0.6,
            yaw: rng() * Math.PI * 2,
            kind: 'bush',
            tint: 0.75 + rng() * 0.35,
          });
        }
      }
    }

    const byChunk = new Map<string, TreePlacement[]>();
    for (const p of placements) {
      const key = `${Math.floor(p.x / CHUNK_SIZE)},${Math.floor(p.z / CHUNK_SIZE)}`;
      let list = byChunk.get(key);
      if (!list) {
        list = [];
        byChunk.set(key, list);
      }
      list.push(p);
    }

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    for (const [key, list] of byChunk) {
      const [kx, kz] = key.split(',').map(Number);
      const bList = list.filter((p) => p.kind === 'broadleaf');
      const pList = list.filter((p) => p.kind === 'palm');
      const uList = list.filter((p) => p.kind === 'bush');
      const impList = [...bList, ...pList];

      const makeInst = (
        geo: THREE.BufferGeometry,
        mat: THREE.Material,
        items: TreePlacement[],
      ): THREE.InstancedMesh | null => {
        if (items.length === 0) return null;
        const mesh = new THREE.InstancedMesh(geo, mat, items.length);
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i]!;
          dummy.position.set(item.x, 0, item.z);
          dummy.rotation.set(0, item.yaw, 0);
          dummy.scale.setScalar(item.scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          col.setRGB(item.tint, item.tint * 1.05, item.tint * 0.9);
          mesh.setColorAt(i, col);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        ctx.scene.add(mesh);
        return mesh;
      };

      const impostor = makeInst(this.impostorGeo, this.impostorMat, impList);
      if (impostor) impostor.visible = false;

      this.chunks.push({
        cx: ((kx ?? 0) + 0.5) * CHUNK_SIZE,
        cz: ((kz ?? 0) + 0.5) * CHUNK_SIZE,
        broadleaf: makeInst(this.broadleafGeo, this.treeMat, bList),
        palm: makeInst(this.palmGeo, this.treeMat, pList),
        bush: makeInst(this.bushGeo, this.treeMat, uList),
        impostor,
      });
    }
  }

  update(): void {
    if (!this.ctx) return;
    const cam = this.ctx.camera.position;
    for (const c of this.chunks) {
      const dist = Math.hypot(c.cx - cam.x, c.cz - cam.z);
      const visible = dist <= 450;
      const useImpostor = dist > 150;
      if (c.broadleaf) c.broadleaf.visible = visible && !useImpostor;
      if (c.palm) c.palm.visible = visible && !useImpostor;
      if (c.bush) c.bush.visible = visible && !useImpostor;
      if (c.impostor) c.impostor.visible = visible && useImpostor;
    }
  }

  dispose(): void {
    if (!this.ctx) return;
    for (const c of this.chunks) {
      if (c.broadleaf) this.ctx.scene.remove(c.broadleaf);
      if (c.palm) this.ctx.scene.remove(c.palm);
      if (c.bush) this.ctx.scene.remove(c.bush);
      if (c.impostor) this.ctx.scene.remove(c.impostor);
    }
    this.chunks.length = 0;
    this.broadleafGeo?.dispose();
    this.palmGeo?.dispose();
    this.bushGeo?.dispose();
    this.impostorGeo?.dispose();
    this.treeMat?.dispose();
    this.impostorMat?.dispose();
    this.ctx = null;
  }
}
