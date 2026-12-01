import { config } from '../core/config';

export type GearIndicator = 'D' | 'R' | 'N';

/** Determine D / R / N display indicator from forward speed and pedals. */
export function getGearIndicator(
  forwardSpeedMs: number,
  throttle: number,
  brake: number,
): GearIndicator {
  if (forwardSpeedMs > 0.5 || throttle > 0.05) return 'D';
  if (forwardSpeedMs < -0.5 || (brake > 0.05 && Math.abs(forwardSpeedMs) <= 0.5)) return 'R';
  return 'N';
}

/** Return virtual gear number 1..6 for the given speed in km/h. */
export function getGear(speedKmh: number): number {
  const shifts = config.hud.shiftPointsKmh;
  for (let i = 0; i < shifts.length; i += 1) {
    const threshold = shifts[i];
    if (threshold !== undefined && speedKmh < threshold) {
      return i + 1;
    }
  }
  return shifts.length + 1;
}

/** Compute sawtooth RPM (idle 900 .. redline 8000) across 6 virtual gears. */
export function getRpm(speedKmh: number, throttle: number): number {
  const { idleRpm, redlineRpm, shiftPointsKmh } = config.hud;
  const gear = getGear(speedKmh);
  const lowKmh = gear === 1 ? 0 : (shiftPointsKmh[gear - 2] ?? 0) * 0.65;
  const highKmh = shiftPointsKmh[gear - 1] ?? 280;
  const span = Math.max(1, highKmh - lowKmh);
  const ratio = Math.min(1, Math.max(0, (speedKmh - lowKmh) / span));
  const baseRpm = idleRpm + ratio * (redlineRpm - idleRpm);
  const throttleBoost = speedKmh < 2 ? throttle * 1600 : 0;
  return Math.min(redlineRpm, Math.round(baseRpm + throttleBoost));
}
