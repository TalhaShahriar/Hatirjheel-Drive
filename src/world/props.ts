import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { mergeBuffers, smoothPolyline, type GeometryBuffers } from './roadGeometry';
import type { WorldData, WorldRoad } from './worldData';

const CHUNK_SIZE = 250;

function toBuffers(geo: THREE.BufferGeometry): GeometryBuffers {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const pos = nonIdx.getAttribute('position') as THREE.BufferAttribute;
  const norm = nonIdx.getAttribute('normal') as THREE.BufferAttribute;
  const uv = nonIdx.getAttribute('uv') as THREE.BufferAttribute;
  const count = pos.count;
  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) indices[i] = i;
  const out: GeometryBuffers = {
    positions: new Float32Array(pos.array),
    normals: new Float32Array(norm.array),
    uvs: uv ? new Float32Array(uv.array) : new Float32Array(count * 2),
    indices,
  };
  if (nonIdx !== geo) nonIdx.dispose();
  geo.dispose();
  return out;
}

function buffersToGeo(buf: GeometryBuffers): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(buf.normals, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(buf.uvs, 2));
  g.setIndex(new THREE.BufferAttribute(buf.indices, 1));
  return g;
}

function buildProceduralLampGeo(): { body: THREE.BufferGeometry; emissive: THREE.BufferGeometry } {
  const parts: GeometryBuffers[] = [];

  const pole = new THREE.CylinderGeometry(0.08, 0.09, 8.0, 8);
  pole.translate(0, 4.0, 0);
  parts.push(toBuffers(pole));

  // 6-segment curved arm extending +Z from (0, 7.8, 0) to (0, 8.2, 1.4)
  for (let i = 0; i < 6; i += 1) {
    const t0 = i / 6;
    const t1 = (i + 1) / 6;
    const y0 = 7.7 + Math.sin(t0 * Math.PI * 0.6) * 0.55;
    const z0 = t0 * 1.4;
    const y1 = 7.7 + Math.sin(t1 * Math.PI * 0.6) * 0.55;
    const z1 = t1 * 1.4;
    const segLen = Math.hypot(y1 - y0, z1 - z0);
    const seg = new THREE.CylinderGeometry(0.045, 0.045, segLen, 6);
    seg.rotateX(Math.atan2(z1 - z0, y1 - y0));
    seg.translate(0, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    parts.push(toBuffers(seg));
  }

  const head = new THREE.BoxGeometry(0.35, 0.12, 0.9);
  head.translate(0, 8.22, 1.4);
  parts.push(toBuffers(head));

  const lens = new THREE.PlaneGeometry(0.32, 0.84);
  lens.rotateX(Math.PI / 2);
  lens.translate(0, 8.155, 1.4);

  return { body: buffersToGeo(mergeBuffers(parts)), emissive: lens };
}

function buildRailingGeo(): THREE.BufferGeometry {
  const parts: GeometryBuffers[] = [];
  for (const z of [-0.9, 0.9]) {
    const post = new THREE.BoxGeometry(0.08, 1.0, 0.08);
    post.translate(0, 0.5, z);
    parts.push(toBuffers(post));
  }
  for (const y of [0.5, 0.92]) {
    const rail = new THREE.BoxGeometry(0.06, 0.06, 2.0);
    rail.translate(0, y, 0);
    parts.push(toBuffers(rail));
  }
  return buffersToGeo(mergeBuffers(parts));
}

function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const half = size * 0.5;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const r2 = dx * dx + dy * dy;
        const alpha = r2 >= 1 ? 0 : Math.exp(-r2 * 4) * 255;
        const idx = (y * size + x) * 4;
        img.data[idx] = 255;
        img.data[idx + 1] = 255;
        img.data[idx + 2] = 255;
        img.data[idx + 3] = Math.round(alpha);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

function bridgeY(s: number, totalLen: number, road: WorldRoad, baseY: number): number {
  if (!road.bridge || totalLen < 1) return baseY;
  const layer = Math.max(1, road.layer || 1);
  let maxH = layer * 6;
  if (totalLen < 80) maxH *= totalLen / 80;
  maxH = Math.min(maxH, 0.08 * (totalLen * 0.5));
  return baseY + maxH * smoothstep(0, 40, s) * smoothstep(0, 40, totalLen - s);
}

interface ChunkProps {
  sodiumLamps: THREE.Matrix4[];
  ledLamps: THREE.Matrix4[];
  pools: THREE.Matrix4[];
  railings: THREE.Matrix4[];
  bollards: THREE.Matrix4[];
}

export interface PlacedLamp {
  x: number;
  y: number;
  z: number;
  isLed: boolean;
}

/** Chunked instanced street lamps, fake light pools, railings, and bollards. */
export class PropsSystem implements System {
  readonly name = 'props';

  private readonly worldData: WorldData;
  private ctx: GameContext | null = null;
  private poolMat: THREE.MeshBasicMaterial | null = null;
  private poolTex: THREE.CanvasTexture | null = null;
  private readonly placedLamps: PlacedLamp[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly bodies: RAPIER.RigidBody[] = [];

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  getPlacedLamps(): readonly PlacedLamp[] {
    return this.placedLamps;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;

    const chunks = new Map<string, ChunkProps>();
    const getChunk = (x: number, z: number): ChunkProps => {
      const k = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
      let c = chunks.get(k);
      if (!c) {
        c = { sodiumLamps: [], ledLamps: [], pools: [], railings: [], bollards: [] };
        chunks.set(k, c);
      }
      return c;
    };

    // Spatial hash for 12 m lamp deduplication
    const lampCells = new Map<string, [number, number][]>();
    const canPlaceLamp = (x: number, z: number): boolean => {
      const cx = Math.floor(x / 12);
      const cz = Math.floor(z / 12);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const list = lampCells.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (const [lx, lz] of list) {
            if ((x - lx) * (x - lx) + (z - lz) * (z - lz) < 144) return false;
          }
        }
      }
      const key = `${cx},${cz}`;
      let arr = lampCells.get(key);
      if (!arr) {
        arr = [];
        lampCells.set(key, arr);
      }
      arr.push([x, z]);
      return true;
    };

    const loopRoads = this.worldData.roads.filter((r) => r.loop);
    const lakePts = this.worldData.lakes[0]?.outer ?? [];
    const lakeCells = new Map<string, [number, number][]>();
    for (let i = 0; i < lakePts.length; i += 2) {
      const p = lakePts[i]!;
      const k = `${Math.floor(p[0] / 50)},${Math.floor(p[1] / 50)}`;
      let arr = lakeCells.get(k);
      if (!arr) {
        arr = [];
        lakeCells.set(k, arr);
      }
      arr.push(p);
    }
    const nearLake = (x: number, z: number): boolean => {
      const cx = Math.floor(x / 50);
      const cz = Math.floor(z / 50);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const list = lakeCells.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (const p of list) {
            if ((x - p[0]) * (x - p[0]) + (z - p[1]) * (z - p[1]) < 45 * 45) return true;
          }
        }
      }
      return false;
    };

    // Junctions (3+ drivable roads meeting)
    const nodeHits = new Map<string, { x: number; z: number; count: number }>();
    for (const r of this.worldData.roads) {
      if (r.kind !== 'drivable' || r.points.length < 2) continue;
      for (const ep of [r.points[0]!, r.points[r.points.length - 1]!]) {
        const k = `${Math.round(ep[0] * 10)},${Math.round(ep[1] * 10)}`;
        const e = nodeHits.get(k);
        if (e) e.count += 1;
        else nodeHits.set(k, { x: ep[0], z: ep[1], count: 1 });
      }
    }
    const juncCells = new Map<string, { x: number; z: number }[]>();
    for (const n of nodeHits.values()) {
      if (n.count < 3) continue;
      const k = `${Math.floor(n.x / 16)},${Math.floor(n.z / 16)}`;
      let arr = juncCells.get(k);
      if (!arr) {
        arr = [];
        juncCells.set(k, arr);
      }
      arr.push(n);
    }
    const nearJunction = (x: number, z: number): boolean => {
      const cx = Math.floor(x / 16);
      const cz = Math.floor(z / 16);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const list = juncCells.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          for (const j of list) {
            if ((x - j.x) * (x - j.x) + (z - j.z) * (z - j.z) < 64) return true;
          }
        }
      }
      return false;
    };

    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);

    // 1. OSM lamp nodes within 200 m of loop
    for (const [lx, lz] of this.worldData.lamps) {
      let bestD2 = Infinity;
      let dirX = 0;
      let dirZ = 1;
      for (const r of loopRoads) {
        for (const [rx, rz] of r.points) {
          const d2 = (rx - lx) * (rx - lx) + (rz - lz) * (rz - lz);
          if (d2 < bestD2) {
            bestD2 = d2;
            dirX = rx - lx;
            dirZ = rz - lz;
          }
        }
      }
      if (bestD2 <= 200 * 200 && canPlaceLamp(lx, lz)) {
        quat.setFromAxisAngle(up, Math.atan2(dirX, dirZ));
        pos.set(lx, 0, lz);
        mat4.compose(pos, quat, scale);
        getChunk(lx, lz).sodiumLamps.push(mat4.clone());
        this.placedLamps.push({ x: lx, y: 0, z: lz, isLed: false });

        pos.set(lx, 0.035, lz);
        mat4.compose(pos, new THREE.Quaternion(), scale);
        getChunk(lx, lz).pools.push(mat4.clone());
      }
    }

    // 2. Loop road lamps (30 m) + railings (2 m)
    for (const road of loopRoads) {
      const pts = smoothPolyline(road.points, 2);
      if (pts.length < 2) continue;
      let totalLen = 0;
      const dists = [0];
      for (let i = 1; i < pts.length; i += 1) {
        totalLen += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        dists.push(totalLen);
      }

      const halfW = road.width * 0.5;
      let nextLampS = 5;
      let nextRailS = 1;

      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        const tx = dx / len;
        const tz = dz / len;
        const nx = tz;
        const nz = -tx;
        const s = dists[i] ?? 0;
        const y = bridgeY(s, totalLen, road, 0.02);

        if (s >= nextLampS) {
          nextLampS += 30;
          for (const side of [-1, 1]) {
            const off = halfW + 0.8;
            const lx = a[0] + nx * side * off;
            const lz = a[1] + nz * side * off;
            if (canPlaceLamp(lx, lz)) {
              quat.setFromAxisAngle(up, Math.atan2(-nx * side, -nz * side));
              pos.set(lx, y, lz);
              mat4.compose(pos, quat, scale);
              getChunk(lx, lz).sodiumLamps.push(mat4.clone());
              this.placedLamps.push({ x: lx, y, z: lz, isLed: false });

              const px = a[0] + nx * side * Math.max(0, halfW - 1.5);
              const pz = a[1] + nz * side * Math.max(0, halfW - 1.5);
              pos.set(px, y + 0.015, pz);
              mat4.compose(pos, new THREE.Quaternion(), scale);
              getChunk(px, pz).pools.push(mat4.clone());
            }
          }
        }

        if (s >= nextRailS) {
          nextRailS += 2;
          const railYaw = Math.atan2(tx, tz);
          quat.setFromAxisAngle(up, railYaw);
          for (const side of [-1, 1]) {
            const rx = a[0] + nx * side * (halfW + 0.3);
            const rz = a[1] + nz * side * (halfW + 0.3);
            if (!road.bridge && !nearLake(rx, rz)) continue;
            if (nearJunction(rx, rz)) continue;
            pos.set(rx, y, rz);
            mat4.compose(pos, quat, scale);
            getChunk(rx, rz).railings.push(mat4.clone());
            if (road.bridge) {
              const { body, collider } = ctx.physics.createStaticCuboid([0.1, 0.5, 1.0], [rx, y + 0.5, rz]);
              body.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true);
              this.bodies.push(body);
              this.colliders.push(collider);
            }
          }
        }
      }
    }

    // 3. Walkway LED lamps (25 m) + bollards (8 m)
    for (const road of this.worldData.roads) {
      if (road.kind !== 'walkway' || road.points.length < 2) continue;
      const pts = smoothPolyline(road.points, 2);
      let s = 0;
      let nextLampS = 8;
      let nextBollardS = 4;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        s += len;
        const nx = dz / len;
        const nz = -dx / len;
        if (s >= nextLampS) {
          nextLampS += 25;
          const lx = a[0] + nx * (road.width * 0.5 + 1.5);
          const lz = a[1] + nz * (road.width * 0.5 + 1.5);
          if (canPlaceLamp(lx, lz)) {
            quat.setFromAxisAngle(up, Math.atan2(-nx, -nz));
            pos.set(lx, 0.2, lz);
            mat4.compose(pos, quat, scale);
            getChunk(lx, lz).ledLamps.push(mat4.clone());
            this.placedLamps.push({ x: lx, y: 0.2, z: lz, isLed: true });
          }
        }
        if (s >= nextBollardS) {
          nextBollardS += 8;
          const bx = a[0] - nx * (road.width * 0.5 + 0.15);
          const bz = a[1] - nz * (road.width * 0.5 + 0.15);
          pos.set(bx, 0.62, bz);
          mat4.compose(pos, new THREE.Quaternion(), scale);
          getChunk(bx, bz).bollards.push(mat4.clone());
        }
      }
    }

    // Shared geometries & materials
    const lampGeo = buildProceduralLampGeo();
    const railGeo = buildRailingGeo();
    const bollardGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8);
    const poolGeo = new THREE.PlaneGeometry(14, 14);
    poolGeo.rotateX(-Math.PI / 2);
    this.geometries.push(lampGeo.body, lampGeo.emissive, railGeo, bollardGeo, poolGeo);

    const lampBodyMat = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.6, metalness: 0.6 });
    const sodiumMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xffb347,
      emissiveIntensity: 6,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xcfe6ff,
      emissive: 0xcfe6ff,
      emissiveIntensity: 5,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.5, metalness: 0.7 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.6 });

    this.poolTex = createLightPoolTexture();
    this.poolMat = new THREE.MeshBasicMaterial({
      map: this.poolTex,
      color: 0xffb347,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.materials.push(lampBodyMat, sodiumMat, ledMat, railMat, bollardMat, this.poolMat);

    const addInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[]): void => {
      if (mats.length === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      for (let i = 0; i < mats.length; i += 1) im.setMatrixAt(i, mats[i]!);
      im.instanceMatrix.needsUpdate = true;
      ctx.scene.add(im);
    };

    for (const c of chunks.values()) {
      addInstanced(lampGeo.body, lampBodyMat, c.sodiumLamps);
      addInstanced(lampGeo.emissive, sodiumMat, c.sodiumLamps);
      addInstanced(lampGeo.body, lampBodyMat, c.ledLamps);
      addInstanced(lampGeo.emissive, ledMat, c.ledLamps);
      addInstanced(poolGeo, this.poolMat, c.pools);
      addInstanced(railGeo, railMat, c.railings);
      addInstanced(bollardGeo, bollardMat, c.bollards);
    }
  }

  update(): void {
    if (this.poolMat) {
      this.poolMat.opacity = 0.25 + 0.15 * config.lighting.wetness;
    }
  }

  dispose(): void {
    this.poolTex?.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const c of this.colliders) this.ctx?.physics.remove(c);
    for (const b of this.bodies) this.ctx?.physics.remove(b);
  }
}
