import type { GameContext, System } from '../core/types';

const AUTODRIVE_SECONDS = 3;

/** Debug-only system (?autodrive=1) that holds full throttle for 3 seconds. */
export class AutodriveSystem implements System {
  readonly name = 'autodrive';

  private ctx: GameContext | null = null;
  private remaining = 0;

  init(ctx: GameContext): void {
    this.ctx = ctx;
    this.remaining = ctx.params.autodrive ? AUTODRIVE_SECONDS : 0;
  }

  fixedUpdate(dt: number): void {
    if (!this.ctx || !this.ctx.params.autodrive) return;
    if (this.remaining > 0) {
      this.remaining = Math.max(0, this.remaining - dt);
      this.ctx.input.setAutodriveThrottle(true);
    } else {
      this.ctx.input.setAutodriveThrottle(false);
    }
  }
}
