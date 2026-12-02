import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { weldVertices } from './roadGeometry';
import type { WorldData, WorldLake } from './worldData';

function pointSegDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-9) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToLakeRings(x: number, z: number, lake: WorldLake): number {
  let minD = Infinity;
  const checkRing = (ring: readonly [number, number][]): void => {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const d = pointSegDist2D(x, z, a[0], a[1], b[0], b[1]);
      if (d < minD) minD = d;
    }
  };
  checkRing(lake.outer);
  for (const h of lake.holes) checkRing(h);
  return minD;
}

function signedAreaXZ(ring: readonly [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum * 0.5;
}

function subdivideTriangles(
  pts: [number, number][],
  tris: number[][],
  maxEdge: number,
): { pts: [number, number][]; tris: number[][] } {
  let curTris = tris;
  for (let pass = 0; pass < 4; pass += 1) {
    const nextTris: number[][] = [];
    const midCache = new Map<string, number>();
    let splitAny = false;

    const getMid = (i0: number, i1: number): number => {
      const a = Math.min(i0, i1);
      const b = Math.max(i0, i1);
      const key = `${a}_${b}`;
      const existing = midCache.get(key);
      if (existing !== undefined) return existing;
      const p0 = pts[a]!;
      const p1 = pts[b]!;
      const idx = pts.length;
      pts.push([(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5]);
      midCache.set(key, idx);
      return idx;
    };

    for (const tri of curTris) {
      const i0 = tri[0]!;
      const i1 = tri[1]!;
      const i2 = tri[2]!;
      const p0 = pts[i0]!;
      const p1 = pts[i1]!;
      const p2 = pts[i2]!;
      const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const d20 = Math.hypot(p0[0] - p2[0], p0[1] - p2[1]);

      if (Math.max(d01, d12, d20) <= maxEdge) {
        nextTris.push(tri);
        continue;
      }

      splitAny = true;
      const m01 = getMid(i0, i1);
      const m12 = getMid(i1, i2);
      const m20 = getMid(i2, i0);
      nextTris.push([i0, m01, m20], [m01, i1, m12], [m20, m12, i2], [m01, m12, m20]);
    }

    curTris = nextTris;
    if (!splitAny) break;
  }
  return { pts, tris: curTris };
}

/** Triangulates lakes with shoreDist attribute and builds sloped shore embankments. */
export class LakeSystem implements System {
  readonly name = 'lake';

  private readonly worldData: WorldData;
  private ctx: GameContext | null = null;
  private readonly lakeMeshes: THREE.Mesh[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly bodies: RAPIER.RigidBody[] = [];

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  setWaterMaterial(mat: THREE.Material): void {
    for (const m of this.lakeMeshes) {
      m.material = mat;
    }
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const { lakeY, embankmentWidth, embankmentRoadSkipDist, lakeSubdivMaxEdge, shoreDistCap } =
      config.world;

    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x0b3c49,
      roughness: 0.25,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const bankMat = new THREE.MeshStandardMaterial({
      color: 0x3b4228,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    this.materials.push(lakeMat, bankMat);

    // 1. Lake meshes
    for (const lake of this.worldData.lakes) {
      const contour = lake.outer.map(([x, z]) => new THREE.Vector2(x, z));
      const holes = lake.holes.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
      const rawTris = THREE.ShapeUtils.triangulateShape(contour, holes);

      const allPts: [number, number][] = [
        ...lake.outer.map(([x, z]): [number, number] => [x, z]),
        ...lake.holes.flatMap((h) => h.map(([x, z]): [number, number] => [x, z])),
      ];
      const { pts, tris } = subdivideTriangles(allPts, rawTris, lakeSubdivMaxEdge);

      const positions = new Float32Array(pts.length * 3);
      const normals = new Float32Array(pts.length * 3);
      const shoreDist = new Float32Array(pts.length);

      for (let i = 0; i < pts.length; i += 1) {
        const [x, z] = pts[i]!;
        positions[i * 3] = x;
        positions[i * 3 + 1] = lakeY;
        positions[i * 3 + 2] = z;
        normals[i * 3 + 1] = 1;
        shoreDist[i] = Math.min(shoreDistCap, distToLakeRings(x, z, lake));
      }

      const indices = new Uint32Array(tris.length * 3);
      for (let i = 0; i < tris.length; i += 1) {
        const t = tris[i]!;
        indices[i * 3] = t[0]!;
        indices[i * 3 + 1] = t[2]!;
        indices[i * 3 + 2] = t[1]!;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('shoreDist', new THREE.BufferAttribute(shoreDist, 1));
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      this.geometries.push(geo);
      const mesh = new THREE.Mesh(geo, lakeMat);
      this.lakeMeshes.push(mesh);
      ctx.scene.add(mesh);
    }

    // 2. Embankment strips + trimesh collider
    const roadPts = this.worldData.roads.filter((r) => r.kind === 'drivable');
    const bankVerts: number[] = [];
    const bankIndices: number[] = [];

    for (const lake of this.worldData.lakes) {
      const ring = lake.outer;
      if (ring.length < 3) continue;
      // If signedAreaXZ > 0 (CW in +X,+Z), inward normal is (-dz, dx); else (dz, -dx)
      const inwardSign = signedAreaXZ(ring) > 0 ? 1 : -1;

      for (let i = 0; i < ring.length; i += 1) {
        const a = ring[i]!;
        const b = ring[(i + 1) % ring.length]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;

        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;
        let nearRoad = false;
        for (const r of roadPts) {
          for (let j = 0; j < r.points.length - 1; j += 1) {
            const p0 = r.points[j]!;
            const p1 = r.points[j + 1]!;
            if (pointSegDist2D(mx, mz, p0[0], p0[1], p1[0], p1[1]) < embankmentRoadSkipDist) {
              nearRoad = true;
              break;
            }
          }
          if (nearRoad) break;
        }
        if (nearRoad) continue;

        const nx = ((-dz / len) * inwardSign) * embankmentWidth;
        const nz = ((dx / len) * inwardSign) * embankmentWidth;

        const base = bankVerts.length / 3;
        bankVerts.push(
          a[0], 0, a[1],
          b[0], 0, b[1],
          a[0] + nx, lakeY, a[1] + nz,
          b[0] + nx, lakeY, b[1] + nz,
        );
        bankIndices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    if (bankIndices.length >= 3) {
      const posArr = new Float32Array(bankVerts);
      const idxArr = new Uint32Array(bankIndices);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
      geo.computeVertexNormals();
      this.geometries.push(geo);
      ctx.scene.add(new THREE.Mesh(geo, bankMat));

      const welded = weldVertices(posArr, idxArr);
      const { body, collider } = ctx.physics.createStaticTrimesh(welded.vertices, welded.indices);
      this.bodies.push(body);
      this.colliders.push(collider);
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const c of this.colliders) this.ctx?.physics.remove(c);
    for (const b of this.bodies) this.ctx?.physics.remove(b);
  }
}
