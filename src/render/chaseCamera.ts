import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { registerBookmark } from '../debug/bookmarks';
import type { VehicleTelemetry } from '../vehicle/vehicle';

export type CameraMode = 'chase' | 'hood' | 'farChase';

const MODES: readonly CameraMode[] = ['chase', 'hood', 'farChase'];

/** Spring-damped chase camera with speed FOV, impact shake, and 3 modes. */
export class ChaseCameraSystem implements System {
  readonly name = 'chaseCamera';

  private ctx: GameContext | null = null;
  private modeIndex = 0;
  private impactStrength = 0;
  private elapsed = 0;
  private hasInitPose = false;
  private holdingBookmark = false;

  private readonly getTelemetry: () => VehicleTelemetry;
  private readonly isFreeCamActive: () => boolean;

  private readonly heading = new THREE.Vector3(0, 0, -1);
  private readonly velDir = new THREE.Vector3(0, 0, -1);
  private readonly targetDir = new THREE.Vector3(0, 0, -1);
  private readonly smoothedDir = new THREE.Vector3(0, 0, -1);
  private readonly desiredPos = new THREE.Vector3();
  private readonly springPos = new THREE.Vector3();
  private readonly springVel = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly localOffset = new THREE.Vector3();
  private readonly shakeOffset = new THREE.Vector3();

  private onImpact: ((payload: { strength: number }) => void) | null = null;

  constructor(getTelemetry: () => VehicleTelemetry, isFreeCamActive: () => boolean) {
    this.getTelemetry = getTelemetry;
    this.isFreeCamActive = isFreeCamActive;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (ctx.params.cam === 'farChase') {
      this.modeIndex = 2;
      this.holdingBookmark = false;
    } else {
      this.holdingBookmark = Boolean(ctx.params.cam && ctx.params.cam !== 'spawn');
    }
    this.onImpact = ({ strength }): void => {
      this.impactStrength = Math.max(this.impactStrength, strength);
    };
    ctx.bus.on('carImpact', this.onImpact);

    registerBookmark('spawn', () => {
      const yaw = config.car.spawnHeadingRad;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const [sx, sy, sz] = config.car.spawnPos;
      return {
        position: [
          sx - fx * config.camera.chaseDist,
          sy + config.camera.chaseHeight,
          sz - fz * config.camera.chaseDist,
        ],
        target: [
          sx + fx * config.camera.chaseLookAhead,
          sy + config.camera.chaseLookHeight,
          sz + fz * config.camera.chaseLookAhead,
        ],
      };
    });

    registerBookmark('farChase', () => {
      const yaw = config.car.spawnHeadingRad;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const [sx, sy, sz] = config.car.spawnPos;
      return {
        position: [
          sx - fx * config.camera.farChaseDist,
          sy + config.camera.farChaseHeight,
          sz - fz * config.camera.farChaseDist,
        ],
        target: [
          sx + fx * config.camera.chaseLookAhead,
          sy + config.camera.chaseLookHeight,
          sz + fz * config.camera.chaseLookAhead,
        ],
      };
    });
  }

  getMode(): CameraMode {
    return MODES[this.modeIndex] ?? 'chase';
  }

  update(dt: number): void {
    if (!this.ctx) return;

    if (this.ctx.input.consumeCycleCamera()) {
      this.modeIndex = (this.modeIndex + 1) % MODES.length;
      this.hasInitPose = false;
      this.holdingBookmark = false;
    }

    if (this.isFreeCamActive() || this.holdingBookmark) return;

    this.elapsed += dt;
    const c = config.camera;
    const tel = this.getTelemetry();
    const cam = this.ctx.camera;

    const speedRatio = Math.min(1, tel.speedKmh / c.fovMaxSpeedKmh);
    const targetFov = c.fovMin + (c.fovMax - c.fovMin) * speedRatio;
    const fovAlpha = Math.min(1, c.fovSmoothRate * dt);
    const nextFov = cam.fov + (targetFov - cam.fov) * fovAlpha;
    if (Math.abs(nextFov - cam.fov) > 0.01) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }

    if (this.impactStrength > 0) {
      this.impactStrength = Math.max(0, this.impactStrength - dt / c.impactDecaySeconds);
    }

    const mode = this.getMode();
    if (mode === 'hood') {
      this.localOffset.set(...c.hoodOffset).applyQuaternion(tel.quaternion);
      cam.position.copy(tel.position).add(this.localOffset);
      this.heading.set(0, 0, -1).applyQuaternion(tel.quaternion);
      this.lookTarget.copy(cam.position).addScaledVector(this.heading, c.hoodLookAhead);
      this.applyShake(cam.position, tel.speedKmh);
      cam.position.y = Math.max(cam.position.y, c.minGroundClearance);
      cam.lookAt(this.lookTarget);
      return;
    }

    this.heading.set(0, 0, -1).applyQuaternion(tel.quaternion);
    this.heading.y = 0;
    if (this.heading.lengthSq() > 1e-6) this.heading.normalize();

    const horizSpeedSq = tel.velocity.x * tel.velocity.x + tel.velocity.z * tel.velocity.z;
    if (horizSpeedSq > 0.25) {
      this.velDir.set(tel.velocity.x, 0, tel.velocity.z).normalize();
    } else {
      this.velDir.copy(this.heading);
    }

    const blendT = Math.min(
      1,
      Math.max(0, (tel.speedKmh - c.velBlendMinKmh) / (c.velBlendMaxKmh - c.velBlendMinKmh)),
    );
    const blendWeight = blendT * c.velBlendMaxWeight;
    this.targetDir.copy(this.heading).lerp(this.velDir, blendWeight).normalize();
    this.smoothedDir.lerp(this.targetDir, Math.min(1, c.dirSmoothRate * dt)).normalize();

    const dist = mode === 'farChase' ? c.farChaseDist : c.chaseDist;
    const height = mode === 'farChase' ? c.farChaseHeight : c.chaseHeight;

    this.desiredPos
      .copy(tel.position)
      .addScaledVector(this.smoothedDir, -dist)
      .setY(tel.position.y + height);

    if (!this.hasInitPose) {
      this.springPos.copy(this.desiredPos);
      this.springVel.set(0, 0, 0);
      this.hasInitPose = true;
    } else if (dt > 0) {
      // Critically damped spring: omega = stiffness, 2*zeta*omega = damping*stiffness
      const k = c.springStiffness * c.springStiffness;
      const d = c.springDamping * c.springStiffness;
      const ax = (this.desiredPos.x - this.springPos.x) * k - this.springVel.x * d;
      const ay = (this.desiredPos.y - this.springPos.y) * k - this.springVel.y * d;
      const az = (this.desiredPos.z - this.springPos.z) * k - this.springVel.z * d;
      this.springVel.x += ax * dt;
      this.springVel.y += ay * dt;
      this.springVel.z += az * dt;
      this.springPos.addScaledVector(this.springVel, dt);
    }

    cam.position.copy(this.springPos);
    this.applyShake(cam.position, tel.speedKmh);
    cam.position.y = Math.max(cam.position.y, c.minGroundClearance);

    this.lookTarget
      .copy(tel.position)
      .addScaledVector(this.smoothedDir, c.chaseLookAhead)
      .setY(tel.position.y + c.chaseLookHeight);
    cam.lookAt(this.lookTarget);
  }

  private applyShake(pos: THREE.Vector3, speedKmh: number): void {
    const c = config.camera;
    const amp = c.shakeBaseAmp + c.shakeSpeedAmp * speedKmh + this.impactStrength * c.impactMaxAmp;
    const t = this.elapsed;
    this.shakeOffset.set(
      Math.sin(t * 29.3) * Math.cos(t * 13.7) * amp,
      Math.sin(t * 37.1) * Math.cos(t * 19.9) * amp * 0.7,
      0,
    );
    pos.add(this.shakeOffset);
  }

  dispose(): void {
    if (this.onImpact && this.ctx) {
      this.ctx.bus.off('carImpact', this.onImpact);
    }
  }
}
