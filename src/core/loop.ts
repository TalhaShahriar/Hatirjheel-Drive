import { CONFIG } from './config';

export interface LoopCallbacks {
  fixedUpdate(dt: number): void;
  render(alpha: number): void;
}

export interface GameLoop {
  start(): void;
  stop(): void;
}

/** Fixed-timestep (60 Hz) accumulator loop with render interpolation alpha. */
export function createGameLoop(callbacks: LoopCallbacks): GameLoop {
  let rafId = 0;
  let running = false;
  let lastTimeMs = 0;
  let accumulator = 0;

  const tick = (nowMs: number): void => {
    if (!running) return;

    const rawDt = (nowMs - lastTimeMs) / 1000;
    lastTimeMs = nowMs;
    const frameDt = Math.min(Math.max(rawDt, 0), CONFIG.timing.maxFrameDt);

    accumulator += frameDt;
    const fixedDt = CONFIG.timing.fixedDt;
    while (accumulator >= fixedDt) {
      callbacks.fixedUpdate(fixedDt);
      accumulator -= fixedDt;
    }

    const alpha = accumulator / fixedDt;
    callbacks.render(alpha);

    if (running) {
      rafId = requestAnimationFrame(tick);
    }
  };

  return {
    start(): void {
      if (running) return;
      running = true;
      lastTimeMs = performance.now();
      accumulator = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop(): void {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    },
  };
}
