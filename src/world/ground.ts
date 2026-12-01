import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { WorldData } from './worldData';

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const CHUNK_SIZE = 250;

export function getWorldBounds(worldData: WorldData): WorldBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const r of worldData.roads) {
    for (const [x, z] of r.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  for (const l of worldData.lakes) {
    for (const [x, z] of l.outer) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  const m = config.world.boundaryMargin;
  return { minX: minX - m, maxX: maxX + m, minZ: minZ - m, maxZ: maxZ + m };
}

/** Hole-cut ground mesh, chunked trimesh colliders, and invisible world boundary walls. */
export class GroundSystem implements System {
  readonly name = 'ground';

  private readonly worldData: WorldData;
  private ctx: GameContext | null = null;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly bodies: RAPIER.RigidBody[] = [];

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    // Remove solid cuboid so there is no invisible floor over lake water
    ctx.physics.removeGroundCuboid();

    const bounds = getWorldBounds(this.worldData);
    const pad = 150;
    const x0 = bounds.minX - pad;
    const x1 = bounds.maxX + pad;
    const z0 = bounds.minZ - pad;
    const z1 = bounds.maxZ + pad;

    const contour = [
      new THREE.Vector2(x0, z0),
      new THREE.Vector2(x1, z0),
      new THREE.Vector2(x1, z1),
      new THREE.Vector2(x0, z1),
    ];
    const holes = this.worldData.lakes.map((l) => l.outer.map(([x, z]) => new THREE.Vector2(x, z)));
    const tris = THREE.ShapeUtils.triangulateShape(contour, holes);

    const allPts: [number, number][] = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
      ...this.worldData.lakes.flatMap((l) => l.outer.map(([x, z]): [number, number] => [x, z])),
    ];

    const y = config.world.groundY;
    const positions = new Float32Array(allPts.length * 3);
    const normals = new Float32Array(allPts.length * 3);
    for (let i = 0; i < allPts.length; i += 1) {
      const [px, pz] = allPts[i]!;
      positions[i * 3] = px;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = pz;
      normals[i * 3 + 1] = 1;
    }

    const indices = new Uint32Array(tris.length * 3);
    for (let i = 0; i < tris.length; i += 1) {
      const t = tris[i]!;
      indices[i * 3] = t[0]!;
      indices[i * 3 + 1] = t[2]!;
      indices[i * 3 + 2] = t[1]!;
    }

    const groundGeo = new THREE.BufferGeometry();
    groundGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    groundGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    groundGeo.setIndex(new THREE.BufferAttribute(indices, 1));
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x243028,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    this.geometries.push(groundGeo);
    this.materials.push(groundMat);
    ctx.scene.add(new THREE.Mesh(groundGeo, groundMat));

    // Chunked ground trimesh colliders
    const chunkTris = new Map<string, number[]>();
    for (const tri of tris) {
      const i0 = tri[0]!;
      const i1 = tri[1]!;
      const i2 = tri[2]!;
      const p0 = allPts[i0]!;
      const p1 = allPts[i1]!;
      const p2 = allPts[i2]!;
      const cx = (p0[0] + p1[0] + p2[0]) / 3;
      const cz = (p0[1] + p1[1] + p2[1]) / 3;
      const key = `${Math.floor(cx / CHUNK_SIZE)},${Math.floor(cz / CHUNK_SIZE)}`;
      let list = chunkTris.get(key);
      if (!list) {
        list = [];
        chunkTris.set(key, list);
      }
      list.push(i0, i2, i1);
    }

    for (const triIndices of chunkTris.values()) {
      const remap = new Map<number, number>();
      const verts: number[] = [];
      const idx: number[] = [];
      for (const origIdx of triIndices) {
        let local = remap.get(origIdx);
        if (local === undefined) {
          local = verts.length / 3;
          remap.set(origIdx, local);
          const p = allPts[origIdx]!;
          verts.push(p[0], y, p[1]);
        }
        idx.push(local);
      }
      if (idx.length >= 3) {
        const { body, collider } = ctx.physics.createStaticTrimesh(
          new Float32Array(verts),
          new Uint32Array(idx),
        );
        this.bodies.push(body);
        this.colliders.push(collider);
      }
    }

    // 4 invisible boundary walls around bounds
    const h = config.world.boundaryHeight * 0.5;
    const thick = config.world.boundaryThickness * 0.5;
    const spanX = (bounds.maxX - bounds.minX) * 0.5 + thick * 2;
    const spanZ = (bounds.maxZ - bounds.minZ) * 0.5 + thick * 2;
    const midX = (bounds.minX + bounds.maxX) * 0.5;
    const midZ = (bounds.minZ + bounds.maxZ) * 0.5;

    const walls: [readonly [number, number, number], readonly [number, number, number]][] = [
      [[spanX, h, thick], [midX, h - 1, bounds.minZ - thick]],
      [[spanX, h, thick], [midX, h - 1, bounds.maxZ + thick]],
      [[thick, h, spanZ], [bounds.minX - thick, h - 1, midZ]],
      [[thick, h, spanZ], [bounds.maxX + thick, h - 1, midZ]],
    ];
    for (const [he, pos] of walls) {
      const { body, collider } = ctx.physics.createStaticCuboid(he, pos);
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
