import '@fontsource/noto-sans-bengali/400.css';
import RAPIER from '@dimforge/rapier3d-compat';
import { Game } from './core/game';
import { TestSceneSystem } from './world/testScene';

async function bootstrap(): Promise<void> {
  const loadingEl = document.getElementById('loading');
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game canvas element');
  }

  await RAPIER.init();

  const game = new Game();
  game.register(new TestSceneSystem());
  await game.start(canvas, loadingEl);
}

bootstrap().catch((err: unknown) => {
  console.error('Startup failed:', err);
  const loadingEl = document.getElementById('loading');
  if (loadingEl) {
    loadingEl.classList.remove('hidden');
    loadingEl.classList.add('error');
    const textEl = document.getElementById('loading-text');
    const message = err instanceof Error ? err.message : String(err);
    if (textEl) {
      textEl.textContent = `Startup error: ${message}`;
    } else {
      loadingEl.textContent = `Startup error: ${message}`;
    }
  }
});
