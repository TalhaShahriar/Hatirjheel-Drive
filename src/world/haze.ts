import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';

const SPRITE_COUNT = 300;
const RANGE = 60;

/** Floating soft humid haze dust sprites within 60 m of the camera (MEDIUM & HIGH only). */
export class HazeSystem implements System {
  readonly name = 'haze';

  private ctx: GameContext | null = null;
  private mesh: THREE.InstancedMesh | null = null;
  private geo: THREE.PlaneGeometry | null = null;
  private mat: THREE.MeshBasicMaterial | null = null;
  private tex: THREE.CanvasTexture | null = null;
  private readonly offsets = new Float32Array(SPRITE_COUNT * 3);
  private readonly speeds = new Float32Array(SPRITE_COUNT * 2);
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (config.quality.preset === 'low') return;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const c2d = canvas.getContext('2d');
    if (c2d) {
      const grad = c2d.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(200, 220, 240, 0.05)');
      grad.addColorStop(1, 'rgba(200, 220, 240, 0)');
      c2d.fillStyle = grad;
      c2d.fillRect(0, 0, 64, 64);
    }
    this.tex = new THREE.CanvasTexture(canvas);
    this.geo = new THREE.PlaneGeometry(0.9, 0.9);
    this.mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const rng = makeRng(config.seed + 4205);
    for (let i = 0; i < SPRITE_COUNT; i += 1) {
      this.offsets[i * 3] = (rng() - 0.5) * RANGE * 2;
      this.offsets[i * 3 + 1] = 0.5 + rng() * 12;
      this.offsets[i * 3 + 2] = (rng() - 0.5) * RANGE * 2;
      this.speeds[i * 2] = (rng() - 0.5) * 0.6;
      this.speeds[i * 2 + 1] = (rng() - 0.5) * 0.6;
    }

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, SPRITE_COUNT);
    this.mesh.frustumCulled = false;
    ctx.scene.add(this.mesh);
  }

  update(dt: number): void {
    if (!this.ctx || !this.mesh) return;
    const active = config.quality.preset !== 'low';
    this.mesh.visible = active;
    if (!active) return;

    this.elapsed += dt;
    const cam = this.ctx.camera.position;
    const quat = this.ctx.camera.quaternion;

    for (let i = 0; i < SPRITE_COUNT; i += 1) {
      const ox = this.offsets[i * 3]! + this.speeds[i * 2]! * this.elapsed;
      const oz = this.offsets[i * 3 + 2]! + this.speeds[i * 2 + 1]! * this.elapsed;
      const wx = cam.x + ((((ox % (RANGE * 2)) + RANGE * 2) % (RANGE * 2)) - RANGE);
      const wz = cam.z + ((((oz % (RANGE * 2)) + RANGE * 2) % (RANGE * 2)) - RANGE);
      const wy = this.offsets[i * 3 + 1]! + Math.sin(this.elapsed * 0.5 + i) * 0.3;

      this.dummy.position.set(wx, wy, wz);
      this.dummy.quaternion.copy(quat);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    if (!this.ctx) return;
    if (this.mesh) this.ctx.scene.remove(this.mesh);
    this.geo?.dispose();
    this.mat?.dispose();
    this.tex?.dispose();
    this.ctx = null;
  }
}
