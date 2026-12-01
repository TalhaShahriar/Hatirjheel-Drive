import { config } from './config';

export interface LoopCallbacks {
  fixedUpdate(dt: number): void;
  update(dt: number, alpha: number): void;
  render(): void;
}

export interface GameLoop {
  start(): void;
  stop(): void;
}

const MAX_FRAME_DT = 0.1;

/** Fixed-step accumulator loop with max substeps and interpolation alpha. */
export function createGameLoop(callbacks: LoopCallbacks): GameLoop {
  let rafId = 0;
  let running = false;
  let lastTimeMs = 0;
  let accumulator = 0;

  const tick = (nowMs: number): void => {
    if (!running) return;

    const rawDt = (nowMs - lastTimeMs) / 1000;
    lastTimeMs = nowMs;
    const frameDt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

    accumulator += frameDt;
    const fixedDt = config.physics.fixedStep;
    let subSteps = 0;
    while (accumulator >= fixedDt && subSteps < config.physics.maxSubSteps) {
      callbacks.fixedUpdate(fixedDt);
      accumulator -= fixedDt;
      subSteps += 1;
    }

    if (subSteps === config.physics.maxSubSteps && accumulator >= fixedDt) {
      accumulator = 0;
    }

    const alpha = accumulator / fixedDt;
    callbacks.update(frameDt, alpha);
    callbacks.render();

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
