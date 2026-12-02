import { config } from './config';
import { GamepadReader } from './gamepad';
import type { System } from './types';

export type InputAction =
  | 'throttle'
  | 'brake'
  | 'steerLeft'
  | 'steerRight'
  | 'handbrake'
  | 'reset'
  | 'cycleCamera'
  | 'toggleHeadlights';

const KEY_BINDINGS: Record<string, InputAction> = {
  KeyW: 'throttle',
  ArrowUp: 'throttle',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'steerLeft',
  ArrowLeft: 'steerLeft',
  KeyD: 'steerRight',
  ArrowRight: 'steerRight',
  Space: 'handbrake',
  KeyR: 'reset',
  KeyC: 'cycleCamera',
  KeyH: 'toggleHeadlights',
};

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function isTextInputFocused(): boolean {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    (active as HTMLElement).isContentEditable
  );
}

/** Smoothed keyboard input state (table-driven for future gamepad support). */
export class InputState implements System {
  readonly name = 'input';

  throttle = 0;
  brake = 0;
  steer = 0;
  handbrake = false;
  reset = false;
  cycleCamera = false;
  toggleHeadlights = false;

  private readonly held = new Set<InputAction>();
  private readonly gamepad = new GamepadReader();
  private autodriveThrottle = false;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private onKeyUp: ((e: KeyboardEvent) => void) | null = null;
  private onBlur: (() => void) | null = null;

  init(): void {
    this.onKeyDown = (e: KeyboardEvent): void => {
      if (isTextInputFocused()) return;
      const action = KEY_BINDINGS[e.code];
      if (!action) return;

      if (action === 'reset') {
        if (!e.repeat) this.reset = true;
        return;
      }
      if (action === 'cycleCamera') {
        if (!e.repeat) this.cycleCamera = true;
        return;
      }
      if (action === 'toggleHeadlights') {
        if (!e.repeat) this.toggleHeadlights = true;
        return;
      }
      this.held.add(action);
    };

    this.onKeyUp = (e: KeyboardEvent): void => {
      const action = KEY_BINDINGS[e.code];
      if (action) {
        this.held.delete(action);
      }
    };

    this.onBlur = (): void => {
      this.held.clear();
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  setAutodriveThrottle(active: boolean): void {
    this.autodriveThrottle = active;
  }

  fixedUpdate(dt: number): void {
    const gp = this.gamepad.read();
    if (gp.resetPressed) this.reset = true;
    if (gp.cycleCameraPressed) this.cycleCamera = true;

    const kbThrottle = this.autodriveThrottle || this.held.has('throttle') ? 1 : 0;
    const kbBrake = this.held.has('brake') ? 1 : 0;
    const kbSteer = (this.held.has('steerLeft') ? 1 : 0) - (this.held.has('steerRight') ? 1 : 0);

    const targetThrottle = Math.max(kbThrottle, gp.throttle);
    const targetBrake = Math.max(kbBrake, gp.brake);
    const targetSteer = Math.abs(gp.steer) > Math.abs(kbSteer) ? gp.steer : kbSteer;

    this.throttle = moveToward(this.throttle, targetThrottle, config.input.throttleRate * dt);
    this.brake = moveToward(this.brake, targetBrake, config.input.brakeRate * dt);

    const steerRate =
      targetSteer === 0 ? config.input.steerReturnRate : config.input.steerRate;
    this.steer = moveToward(this.steer, targetSteer, steerRate * dt);
    this.handbrake = this.held.has('handbrake') || gp.handbrake;
  }

  consumeReset(): boolean {
    const val = this.reset;
    this.reset = false;
    return val;
  }

  consumeCycleCamera(): boolean {
    const val = this.cycleCamera;
    this.cycleCamera = false;
    return val;
  }

  consumeToggleHeadlights(): boolean {
    const val = this.toggleHeadlights;
    this.toggleHeadlights = false;
    return val;
  }

  dispose(): void {
    if (this.onKeyDown) window.removeEventListener('keydown', this.onKeyDown);
    if (this.onKeyUp) window.removeEventListener('keyup', this.onKeyUp);
    if (this.onBlur) window.removeEventListener('blur', this.onBlur);
    this.held.clear();
  }
}
