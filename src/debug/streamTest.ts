import type { GameContext, System } from '../core/types';
import { getLoopPointAtFraction } from '../world/roads';
import type { StreamingSystem } from '../world/streaming';

/** Teleports camera/car along the loop at 300 km/h when /?streamtest=1 is passed. */
export class StreamTestSystem implements System {
  readonly name = 'streamTest';

  private ctx: GameContext | null = null;
  private readonly streaming: StreamingSystem;
  private frac = 0;
  private heapStartMb = 0;

  constructor(streaming: StreamingSystem) {
    this.streaming = streaming;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (!ctx.params.streamtest) return;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    this.heapStartMb = mem ? mem.usedJSHeapSize / 1048576 : 0;
  }

  update(dt: number): void {
    if (!this.ctx || !this.ctx.params.streamtest) return;
    // 300 km/h = 83.33 m/s over ~25820 m loop
    this.frac = (this.frac + (83.33 * dt) / 25820) % 1;
    const pose = getLoopPointAtFraction(this.frac);
    this.ctx.camera.position.set(pose.x, pose.y + 4, pose.z);

    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const heapEndMb = mem ? mem.usedJSHeapSize / 1048576 : 0;
    if (window.__game) {
      (window.__game as unknown as Record<string, unknown>).stream = {
        loaded: this.streaming.getLoadedCount(),
        queued: this.streaming.getQueueCount(),
        maxBuildMs: Number(this.streaming.maxBuildMs.toFixed(2)),
        maxQueueLen: this.streaming.maxQueueLen,
        heapStartMb: Number(this.heapStartMb.toFixed(1)),
        heapEndMb: Number(heapEndMb.toFixed(1)),
      };
    }
  }
}
