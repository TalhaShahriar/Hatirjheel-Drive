import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2 } from 'three/tsl';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import { loadTexture } from '../render/loaders';
import { cleanBuildingRing } from './buildingGeometry';
import type { WorldData } from './worldData';

interface SignPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  signIdx: number;
}

/** Instanced emissive Bangla/English shopfront signboards on buildings within 60 m of drivable roads. */
export class SignsSystem implements System {
  readonly name = 'signs';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private mesh: THREE.InstancedMesh | null = null;
  private geo: THREE.PlaneGeometry | null = null;
  private mat: THREE.MeshStandardNodeMaterial | null = null;

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  async init(ctx: GameContext): Promise<void> {
    this.ctx = ctx;
    const rng = makeRng(config.seed + 4204);
    const atlasTex = await loadTexture('assets/signs/atlas.png', THREE.SRGBColorSpace);
    atlasTex.wrapS = THREE.ClampToEdgeWrapping;
    atlasTex.wrapT = THREE.ClampToEdgeWrapping;

    // Spatial grid of drivable road points (cell 60 m)
    const cell = 60;
    const roadGrid = new Map<string, [number, number][]>();
    for (const r of this.worldData.roads) {
      if (r.kind !== 'drivable') continue;
      for (let i = 0; i < r.points.length; i += 2) {
        const pt = r.points[i]!;
        const key = `${Math.floor(pt[0] / cell)},${Math.floor(pt[1] / cell)}`;
        let list = roadGrid.get(key);
        if (!list) {
          list = [];
          roadGrid.set(key, list);
        }
        list.push(pt);
      }
    }

    const nearRoad = (x: number, z: number): boolean => {
      const cx = Math.floor(x / cell);
      const cz = Math.floor(z / cell);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const pts = roadGrid.get(`${cx + dx},${cz + dz}`);
          if (!pts) continue;
          for (const [rx, rz] of pts) {
            if ((x - rx) ** 2 + (z - rz) ** 2 <= 3600) return true;
          }
        }
      }
      return false;
    };

    const placements: SignPlacement[] = [];
    for (const b of this.worldData.buildings) {
      const cleaned = cleanBuildingRing(b.ring);
      if (!cleaned) continue;
      const { ring } = cleaned;
      const p0 = ring[0]!;
      if (!nearRoad(p0[0], p0[1])) continue;

      let placed = 0;
      const target = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < ring.length && placed < target; i += 1) {
        const a = ring[i]!;
        const c = ring[(i + 1) % ring.length]!;
        const dx = c[0] - a[0];
        const dz = c[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 3.5) continue;
        const nx = -dz / len;
        const nz = dx / len;
        const mx = (a[0] + c[0]) * 0.5 + nx * 0.08;
        const mz = (a[1] + c[1]) * 0.5 + nz * 0.08;
        placements.push({
          x: mx,
          y: 3.0 + rng() * 0.8,
          z: mz,
          yaw: Math.atan2(nx, nz),
          signIdx: Math.floor(rng() * 32),
        });
        placed += 1;
      }
    }

    if (placements.length === 0) return;

    this.geo = new THREE.PlaneGeometry(2.8, 0.7);
    const uvRects = new Float32Array(placements.length * 4);
    for (let i = 0; i < placements.length; i += 1) {
      const s = placements[i]!.signIdx;
      const col = s % 4;
      const row = Math.floor(s / 4);
      uvRects[i * 4] = col * 0.25;
      uvRects[i * 4 + 1] = 1 - (row + 1) * 0.125;
      uvRects[i * 4 + 2] = 0.25;
      uvRects[i * 4 + 3] = 0.125;
    }
    this.geo.setAttribute('aSignUv', new THREE.InstancedBufferAttribute(uvRects, 4));

    const aRect = attribute('aSignUv', 'vec4');
    const signUv = vec2(aRect.x.add(uv().x.mul(aRect.z)), aRect.y.add(uv().y.mul(aRect.w)));
    const texCol = texture(atlasTex, signUv).rgb;

    this.mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0.0 });
    this.mat.colorNode = texCol;
    this.mat.emissiveNode = texCol.mul(1.2);

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, placements.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < placements.length; i += 1) {
      const p = placements[i]!;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    ctx.scene.add(this.mesh);
  }

  dispose(): void {
    if (!this.ctx) return;
    if (this.mesh) this.ctx.scene.remove(this.mesh);
    this.geo?.dispose();
    this.mat?.dispose();
    this.ctx = null;
  }
}
