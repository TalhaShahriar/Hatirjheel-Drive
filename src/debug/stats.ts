import { config } from '../core/config';
import type { GameContext, System } from '../core/types';

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

/** Top-left monospace performance stats overlay, active when ?debug=1. */
export class StatsOverlaySystem implements System {
  readonly name = 'statsOverlay';

  private ctx: GameContext | null = null;
  private el: HTMLDivElement | null = null;
  private backend = 'unknown';

  private windowTime = 0;
  private windowFrames = 0;
  private minFpsInWindow = Infinity;
  private avgFps = 0;
  private minFps = 0;

  init(ctx: GameContext): void {
    this.ctx = ctx;
    config.debug.showStats = ctx.params.debug;
    if (!ctx.params.debug) return;

    const isWebGPU =
      'isWebGPUBackend' in ctx.renderer.backend &&
      (ctx.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
    this.backend = isWebGPU ? 'WebGPU' : 'WebGL2';

    const el = document.createElement('div');
    el.id = 'debug-stats';
    Object.assign(el.style, {
      position: 'fixed',
      top: '8px',
      left: '8px',
      padding: '8px 10px',
      background: 'rgba(0, 0, 0, 0.65)',
      color: '#e2e8f0',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: '12px',
      lineHeight: '1.45',
      whiteSpace: 'pre',
      pointerEvents: 'none',
      borderRadius: '4px',
      zIndex: '20',
    });
    document.body.appendChild(el);
    this.el = el;
  }

  update(dt: number): void {
    if (!this.el || !this.ctx) return;

    const instFps = dt > 0 ? 1 / dt : 0;
    this.windowTime += dt;
    this.windowFrames += 1;
    if (instFps < this.minFpsInWindow) {
      this.minFpsInWindow = instFps;
    }

    if (this.windowTime >= 1) {
      this.avgFps = Math.round(this.windowFrames / this.windowTime);
      this.minFps = Math.round(this.minFpsInWindow);
      this.windowTime = 0;
      this.windowFrames = 0;
      this.minFpsInWindow = Infinity;
    }

    const info = this.ctx.renderer.info;
    const frameMs = (dt * 1000).toFixed(1);
    const mem = (performance as PerformanceWithMemory).memory;
    const heapLine = mem
      ? `\nHeap: ${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB`
      : '';

    this.el.textContent =
      `FPS: ${this.avgFps} (min ${this.minFps}) | ${frameMs} ms` +
      `\nCalls: ${info.render.drawCalls} | Tris: ${info.render.triangles}` +
      `\nGeoms: ${info.memory.geometries} | Tex: ${info.memory.textures}` +
      `\nBackend: ${this.backend} | Quality: ${config.quality.preset}` +
      `\nScale: ${config.render.renderScale.toFixed(1)}` +
      heapLine;
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}
