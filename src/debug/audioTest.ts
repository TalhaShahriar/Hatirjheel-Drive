import type { AudioSystem } from '../audio/audioSystem';
import type { GameContext, System } from '../core/types';

/** Verifies Web Audio graph creation headlessly when /?audiotest=1 is passed. */
export class AudioTestSystem implements System {
  readonly name = 'audioTest';

  private ctx: GameContext | null = null;
  private readonly audio: AudioSystem;
  private logged = false;

  constructor(audio: AudioSystem) {
    this.audio = audio;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
  }

  update(): void {
    if (!this.ctx || !this.ctx.params.audiotest || this.logged) return;
    this.logged = true;
    const nodes = this.audio.getNodeCount();
    const engineFreq = this.audio.getEngineFreq();
    console.log(`[audioTest] nodes=${nodes} engineFreq=${engineFreq.toFixed(1)}`);
    if (window.__game) {
      (window.__game as unknown as Record<string, unknown>).audio = {
        ready: nodes > 0,
        engineFreq,
        nodes,
      };
    }
  }
}
