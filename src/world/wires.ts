import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import type { WorldData } from './worldData';

const CHUNK_SIZE = 250;

function mergeWireGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vTotal = 0;
  let iTotal = 0;
  for (const g of geos) {
    vTotal += g.getAttribute('position').count;
    iTotal += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const pos = new Float32Array(vTotal * 3);
  const norm = new Float32Array(vTotal * 3);
  const idx = new Uint32Array(iTotal);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    pos.set(p.array as Float32Array, vOff * 3);
    norm.set(n.array as Float32Array, vOff * 3);
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i += 1) idx[iOff + i] = (gi[i] ?? 0) + vOff;
      iOff += gi.length;
    } else {
      for (let i = 0; i < p.count; i += 1) idx[iOff + i] = vOff + i;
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

function makeCatenaryGeo(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  sag: number,
  radius: number,
): THREE.TubeGeometry {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5 - sag;
  const mz = (az + bz) * 0.5;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(ax, ay, az),
    new THREE.Vector3(mx, my, mz),
    new THREE.Vector3(bx, by, bz),
  );
  return new THREE.TubeGeometry(curve, 6, radius, 4, false);
}

/** Utility poles every 40 m with sagging catenary wires and 10 street-crossing bundles. */
export class WiresSystem implements System {
  readonly name = 'wires';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private poleMesh: THREE.InstancedMesh | null = null;
  private poleGeo: THREE.BoxGeometry | null = null;
  private poleMat: THREE.MeshStandardMaterial | null = null;
  private wireMat: THREE.MeshStandardMaterial | null = null;
  private readonly wireMeshes: THREE.Mesh[] = [];

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const rng = makeRng(config.seed + 4202);

    this.poleGeo = new THREE.BoxGeometry(0.25, 7, 0.25);
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.9 });
    this.wireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.75 });

    const poles: { x: number; z: number; yaw: number }[] = [];
    const wireByChunk = new Map<string, THREE.BufferGeometry[]>();

    const addWireToChunk = (cx: number, cz: number, geo: THREE.BufferGeometry): void => {
      const key = `${Math.floor(cx / CHUNK_SIZE)},${Math.floor(cz / CHUNK_SIZE)}`;
      let list = wireByChunk.get(key);
      if (!list) {
        list = [];
        wireByChunk.set(key, list);
      }
      list.push(geo);
    };

    for (const road of this.worldData.roads) {
      if (road.kind !== 'drivable' || road.bridge || road.points.length < 2) continue;
      let acc = 0;
      let prevPole: { x: number; z: number } | null = null;
      for (let i = 0; i < road.points.length - 1; i += 1) {
        const a = road.points[i]!;
        const b = road.points[i + 1]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        acc += len;
        if (acc >= 40) {
          acc = 0;
          const nx = -dz / len;
          const nz = dx / len;
          const px = a[0] + nx * (road.width * 0.5 + 1.4);
          const pz = a[1] + nz * (road.width * 0.5 + 1.4);
          poles.push({ x: px, z: pz, yaw: Math.atan2(dx, dz) });

          if (prevPole) {
            const span = Math.hypot(px - prevPole.x, pz - prevPole.z);
            if (span > 5 && span < 65) {
              const sag = 0.4 * (span / 40);
              const wireCount = 3 + Math.floor(rng() * 3);
              for (let w = 0; w < wireCount; w += 1) {
                const yOff = 6.2 + (w - 1.5) * 0.15 + (rng() - 0.5) * 0.08;
                addWireToChunk(
                  (px + prevPole.x) * 0.5,
                  (pz + prevPole.z) * 0.5,
                  makeCatenaryGeo(prevPole.x, yOff, prevPole.z, px, yOff, pz, sag, 0.015),
                );
              }
            }
          }
          prevPole = { x: px, z: pz };
        }
      }
    }

    // 10 random street-crossing bundle tubes
    const drivable = this.worldData.roads.filter((r) => r.kind === 'drivable' && !r.bridge && r.points.length >= 2);
    for (let c = 0; c < 10 && drivable.length > 0; c += 1) {
      const road = drivable[Math.floor(rng() * drivable.length)]!;
      const idx = Math.floor(rng() * (road.points.length - 1));
      const a = road.points[idx]!;
      const b = road.points[idx + 1]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const half = road.width * 0.5 + 2.0;
      addWireToChunk(
        a[0],
        a[1],
        makeCatenaryGeo(
          a[0] - nx * half,
          6.4,
          a[1] - nz * half,
          a[0] + nx * half,
          6.4,
          a[1] + nz * half,
          0.35,
          0.04,
        ),
      );
    }

    if (poles.length > 0) {
      this.poleMesh = new THREE.InstancedMesh(this.poleGeo, this.poleMat, poles.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < poles.length; i += 1) {
        const p = poles[i]!;
        dummy.position.set(p.x, 3.5, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.updateMatrix();
        this.poleMesh.setMatrixAt(i, dummy.matrix);
      }
      this.poleMesh.instanceMatrix.needsUpdate = true;
      ctx.scene.add(this.poleMesh);
    }

    for (const [key, geos] of wireByChunk) {
      const merged = mergeWireGeos(geos);
      const mesh = new THREE.Mesh(merged, this.wireMat);
      mesh.name = `wires_${key}`;
      ctx.scene.add(mesh);
      this.wireMeshes.push(mesh);
    }
  }

  dispose(): void {
    if (!this.ctx) return;
    if (this.poleMesh) this.ctx.scene.remove(this.poleMesh);
    for (const m of this.wireMeshes) {
      this.ctx.scene.remove(m);
      m.geometry.dispose();
    }
    this.wireMeshes.length = 0;
    this.poleGeo?.dispose();
    this.poleMat?.dispose();
    this.wireMat?.dispose();
    this.ctx = null;
  }
}
