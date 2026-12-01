import { config } from './config';

export interface GamepadSample {
  connected: boolean;
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  resetPressed: boolean;
  cycleCameraPressed: boolean;
}

function applyDeadzoneAndCurve(raw: number, deadzone: number, exponent: number): number {
  const abs = Math.abs(raw);
  if (abs <= deadzone) return 0;
  const norm = (abs - deadzone) / (1 - deadzone);
  return Math.sign(raw) * Math.pow(norm, exponent);
}

/** Polls standard HTML5 Gamepad API with edge-triggered buttons. */
export class GamepadReader {
  private prevY = false;
  private prevRb = false;

  private readonly sample: GamepadSample = {
    connected: false,
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    resetPressed: false,
    cycleCameraPressed: false,
  };

  read(): GamepadSample {
    const pads = navigator.getGamepads?.() ?? [];
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i += 1) {
      const candidate = pads[i];
      if (candidate && candidate.connected) {
        pad = candidate;
        break;
      }
    }

    if (!pad) {
      this.sample.connected = false;
      this.sample.throttle = 0;
      this.sample.brake = 0;
      this.sample.steer = 0;
      this.sample.handbrake = false;
      this.sample.resetPressed = false;
      this.sample.cycleCameraPressed = false;
      this.prevY = false;
      this.prevRb = false;
      return this.sample;
    }

    const rawX = pad.axes[0] ?? 0;
    const steerCurve = applyDeadzoneAndCurve(
      rawX,
      config.input.gamepadDeadzone,
      config.input.gamepadSteerExponent,
    );

    const yDown = pad.buttons[3]?.pressed ?? false;
    const rbDown = pad.buttons[5]?.pressed ?? false;

    this.sample.connected = true;
    this.sample.throttle = pad.buttons[7]?.value ?? 0;
    this.sample.brake = pad.buttons[6]?.value ?? 0;
    this.sample.steer = -steerCurve;
    this.sample.handbrake = pad.buttons[0]?.pressed ?? false;
    this.sample.resetPressed = yDown && !this.prevY;
    this.sample.cycleCameraPressed = rbDown && !this.prevRb;

    this.prevY = yDown;
    this.prevRb = rbDown;
    return this.sample;
  }
}
