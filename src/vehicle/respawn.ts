import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { WorldBounds } from '../world/ground';
import type { VehicleSystem } from './vehicle';

/** Auto-respawns car with a 1s fade when in water, out of bounds, or flipped+stopped > 5s. */
export class RespawnSystem implements System {
  readonly name = 'respawn';

  private ctx: GameContext | null = null;
  private readonly vehicle: VehicleSystem;
  private readonly bounds: WorldBounds | null;
  private readonly lakeTestPos: readonly [number, number] | null;

  private fadingOut = false;
  private fadeTimer = 0;
  private flippedTimer = 0;
  private readonly carUp = new THREE.Vector3();

  constructor(
    vehicle: VehicleSystem,
    bounds: WorldBounds | null,
    lakeTestPos: readonly [number, number] | null = null,
  ) {
    this.vehicle = vehicle;
    this.bounds = bounds;
    this.lakeTestPos = lakeTestPos;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (ctx.params.lakeTest && this.lakeTestPos) {
      this.vehicle.teleportTo(this.lakeTestPos[0], -1.5, this.lakeTestPos[1]);
    }
  }

  private setFade(visible: boolean): void {
    const el = document.getElementById('hud-fade');
    if (!el) return;
    if (visible) el.classList.add('active');
    else el.classList.remove('active');
  }

  update(dt: number): void {
    if (!this.ctx) return;
    const tel = this.vehicle.telemetry;

    if (this.fadingOut) {
      this.fadeTimer += dt;
      if (this.fadeTimer >= config.respawn.fadeSeconds) {
        this.vehicle.resetCar(false);
        this.fadingOut = false;
        this.fadeTimer = 0;
        this.flippedTimer = 0;
        this.setFade(false);
      }
      return;
    }

    const inWater = tel.position.y < config.respawn.waterY;
    const outOfBounds =
      this.bounds !== null &&
      (tel.position.x < this.bounds.minX ||
        tel.position.x > this.bounds.maxX ||
        tel.position.z < this.bounds.minZ ||
        tel.position.z > this.bounds.maxZ);

    this.carUp.set(0, 1, 0).applyQuaternion(tel.quaternion);
    if (this.carUp.y < config.respawn.flippedDotThreshold && tel.speedKmh < 2) {
      this.flippedTimer += dt;
    } else {
      this.flippedTimer = 0;
    }

    if (inWater || outOfBounds || this.flippedTimer >= config.respawn.flippedStopSeconds) {
      this.fadingOut = true;
      this.fadeTimer = 0;
      this.setFade(true);
    }
  }
}
