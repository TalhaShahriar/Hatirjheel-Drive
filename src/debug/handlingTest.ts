import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { VehicleSystem } from '../vehicle/vehicle';

export interface HandlingTestResult {
  zeroToHundredSec: number | null;
  topSpeedKmh: number;
}

/** Headless handling benchmark (?handlingtest=1) measuring 0-100 km/h and top speed. */
export class HandlingTestSystem implements System {
  readonly name = 'handlingTest';

  private readonly vehicle: VehicleSystem;
  private result: HandlingTestResult | null = null;

  constructor(vehicle: VehicleSystem) {
    this.vehicle = vehicle;
  }

  init(ctx: GameContext): void {
    if (!ctx.params.handlingtest) return;

    const dt = config.physics.fixedStep;
    const totalSteps = Math.round(30 / dt); // 30 simulated seconds
    let zeroToHundredSec: number | null = null;
    let topSpeedKmh = 0;

    this.vehicle.resetCar();
    ctx.input.setAutodriveThrottle(true);

    for (let step = 1; step <= totalSteps; step += 1) {
      ctx.input.fixedUpdate(dt);
      this.vehicle.fixedUpdate(dt);
      ctx.physics.fixedUpdate(dt);

      // Update telemetry speed from vehicle by calling update with alpha=1
      this.vehicle.update(dt, 1);
      const speedKmh = this.vehicle.telemetry.speedKmh;
      if (speedKmh > topSpeedKmh) {
        topSpeedKmh = speedKmh;
      }
      if (zeroToHundredSec === null && speedKmh >= 100) {
        zeroToHundredSec = Math.round(step * dt * 100) / 100;
      }
    }

    ctx.input.setAutodriveThrottle(false);
    ctx.input.throttle = 0;
    this.vehicle.resetCar();

    this.result = {
      zeroToHundredSec,
      topSpeedKmh: Math.round(topSpeedKmh * 10) / 10,
    };

    console.log(
      `[HandlingTest] 0-100 km/h: ${this.result.zeroToHundredSec ?? 'N/A'} s | Top speed: ${this.result.topSpeedKmh} km/h`,
    );
  }

  update(): void {
    if (this.result && window.__game) {
      window.__game.handling = this.result;
    }
  }
}
