import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { getBookmarkNames } from './bookmarks';

export interface GameHookStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface GameHook {
  ready: boolean;
  backend: string;
  errors: string[];
  bookmarks: string[];
  stats: GameHookStats;
  car: {
    speedKmh: number;
    position: [number, number, number];
  };
  handling?: {
    zeroToHundredSec: number | null;
    topSpeedKmh: number;
  };
}

declare global {
  interface Window {
    __game?: GameHook;
  }
}

/** Exposes window.__game for automated smoke tests and captures runtime errors. */
export class TestHookSystem implements System {
  readonly name = 'testHook';

  private ctx: GameContext | null = null;
  private frameCount = 0;
  private origConsoleError: ((...args: unknown[]) => void) | null = null;
  private onWindowError: ((ev: ErrorEvent) => void) | null = null;
  private onUnhandledRejection: ((ev: PromiseRejectionEvent) => void) | null = null;

  private readonly hook: GameHook = {
    ready: false,
    backend: 'unknown',
    errors: [],
    bookmarks: [],
    stats: {
      fps: 0,
      frameMs: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
    },
    car: {
      speedKmh: 0,
      position: [0, 0, 0],
    },
  };

  init(ctx: GameContext): void {
    this.ctx = ctx;
    this.frameCount = 0;

    const isWebGPU =
      'isWebGPUBackend' in ctx.renderer.backend &&
      (ctx.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
    this.hook.backend = isWebGPU ? 'WebGPU' : 'WebGL2';
    this.hook.bookmarks = getBookmarkNames();

    window.__game = this.hook;

    this.onWindowError = (ev: ErrorEvent): void => {
      this.hook.errors.push(ev.message || String(ev.error));
    };
    this.onUnhandledRejection = (ev: PromiseRejectionEvent): void => {
      const reason = ev.reason instanceof Error ? ev.reason.message : String(ev.reason);
      this.hook.errors.push(reason);
    };
    window.addEventListener('error', this.onWindowError);
    window.addEventListener('unhandledrejection', this.onUnhandledRejection);

    this.origConsoleError = console.error.bind(console);
    const orig = this.origConsoleError;
    console.error = (...args: unknown[]): void => {
      this.hook.errors.push(args.map((a) => String(a)).join(' '));
      orig(...args);
    };
  }

  update(dt: number): void {
    if (!this.ctx) return;

    const info = this.ctx.renderer.info;
    this.hook.stats.fps = dt > 0 ? Math.round(1 / dt) : 0;
    this.hook.stats.frameMs = Math.round(dt * 10000) / 10;
    this.hook.stats.drawCalls = info.render.drawCalls;
    this.hook.stats.triangles = info.render.triangles;
    this.hook.stats.geometries = info.memory.geometries;
    this.hook.stats.textures = info.memory.textures;

    if (!this.hook.ready) {
      this.frameCount += 1;
      if (this.frameCount >= config.debug.readyFrameCount) {
        this.hook.ready = true;
      }
    }
  }

  dispose(): void {
    if (this.onWindowError) {
      window.removeEventListener('error', this.onWindowError);
    }
    if (this.onUnhandledRejection) {
      window.removeEventListener('unhandledrejection', this.onUnhandledRejection);
    }
    if (this.origConsoleError) {
      console.error = this.origConsoleError;
    }
  }
}
