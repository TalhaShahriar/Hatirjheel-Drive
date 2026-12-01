import { config, qualityPresets } from './config';
import type { GameContext, System } from './types';

/** Adjusts renderScale dynamically based on 2-second average FPS (disabled in smoke mode). */
export class DynamicResolutionSystem implements System {
  readonly name = 'dynamicResolution';

  private ctx: GameContext | null = null;
  private elapsed = 0;
  private frames = 0;
  private cooldown = 0;

  init(ctx: GameContext): void {
    this.ctx = ctx;
    this.elapsed = 0;
    this.frames = 0;
    this.cooldown = 0;
  }

  update(dt: number): void {
    if (!this.ctx || this.ctx.params.smoke) return;

    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    this.elapsed += dt;
    this.frames += 1;

    const dr = config.dynamicResolution;
    if (this.elapsed < dr.windowSeconds) return;

    const avgFps = this.frames / this.elapsed;
    this.elapsed = 0;
    this.frames = 0;

    if (this.cooldown > 0) return;

    const current = config.render.renderScale;
    const maxScale = qualityPresets[config.quality.preset].renderScale;
    let next = current;

    if (avgFps < dr.lowFpsThreshold && current > dr.minScale) {
      next = Math.max(dr.minScale, Math.round((current - dr.step) * 10) / 10);
    } else if (avgFps > dr.highFpsThreshold && current < maxScale) {
      next = Math.min(maxScale, Math.round((current + dr.step) * 10) / 10);
    }

    if (next !== current) {
      config.render.renderScale = next;
      const pixelRatio = Math.min(window.devicePixelRatio, config.render.maxPixelRatio) * next;
      this.ctx.renderer.setPixelRatio(pixelRatio);
      this.ctx.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.cooldown = dr.cooldownSeconds;
    }
  }
}
