import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';

/** Free-fly debug camera toggled by F1 (or started via ?cam=free). */
export class FreeCameraSystem implements System {
  readonly name = 'freeCamera';

  private ctx: GameContext | null = null;
  private enabled = false;
  private readonly keys = new Set<string>();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly move = new THREE.Vector3();

  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onKeyUp: ((e: KeyboardEvent) => void) | null = null;
  private onMouseMove: ((e: MouseEvent) => void) | null = null;
  private onCanvasClick: (() => void) | null = null;

  init(ctx: GameContext): void {
    this.ctx = ctx;

    if (ctx.params.cam === 'free') {
      this.setEnabled(true);
    }

    this.onKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'F1' && ctx.params.debug) {
        e.preventDefault();
        this.setEnabled(!this.enabled);
        return;
      }
      if (this.enabled) {
        this.keys.add(e.code);
      }
    };

    this.onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };

    this.onMouseMove = (e: MouseEvent): void => {
      if (!this.enabled || !this.ctx) return;
      if (document.pointerLockElement !== this.ctx.renderer.domElement) return;

      const sens = config.debug.freeCamLookSensitivity;
      const maxPitch = config.debug.freeCamMaxPitchRad;
      this.euler.setFromQuaternion(this.ctx.camera.quaternion, 'YXZ');
      this.euler.y -= e.movementX * sens;
      this.euler.x = Math.max(-maxPitch, Math.min(maxPitch, this.euler.x - e.movementY * sens));
      this.ctx.camera.quaternion.setFromEuler(this.euler);
    };

    this.onCanvasClick = (): void => {
      if (!this.enabled || !this.ctx || this.ctx.params.smoke) return;
      const dom = this.ctx.renderer.domElement;
      if (document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    ctx.renderer.domElement.addEventListener('click', this.onCanvasClick);
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.keys.clear();
      if (document.pointerLockElement === this.ctx?.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  update(dt: number): void {
    if (!this.enabled || !this.ctx) return;

    const cam = this.ctx.camera;
    const speed =
      config.debug.freeCamMoveSpeed *
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
        ? config.debug.freeCamFastMultiplier
        : 1);

    this.forward.set(0, 0, -1).applyQuaternion(cam.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    this.move.set(0, 0, 0);

    if (this.keys.has('KeyW')) this.move.add(this.forward);
    if (this.keys.has('KeyS')) this.move.sub(this.forward);
    if (this.keys.has('KeyD')) this.move.add(this.right);
    if (this.keys.has('KeyA')) this.move.sub(this.right);
    if (this.keys.has('KeyE')) this.move.y += 1;
    if (this.keys.has('KeyQ')) this.move.y -= 1;

    if (this.move.lengthSq() > 0) {
      this.move.normalize().multiplyScalar(speed * dt);
      cam.position.add(this.move);
    }
  }

  dispose(): void {
    if (this.onKeyDown) window.removeEventListener('keydown', this.onKeyDown);
    if (this.onKeyUp) window.removeEventListener('keyup', this.onKeyUp);
    if (this.onMouseMove) window.removeEventListener('mousemove', this.onMouseMove);
    if (this.onCanvasClick && this.ctx) {
      this.ctx.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    }
    this.setEnabled(false);
  }
}
