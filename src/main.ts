import '@fontsource/noto-sans-bengali/400.css';
import '@fontsource/noto-sans-bengali/700.css';
import RAPIER from '@dimforge/rapier3d-compat';
import { DynamicResolutionSystem } from './core/dynamicResolution';
import { Game } from './core/game';
import {
  AutodriveSystem,
  BookmarksSystem,
  DebugGuiSystem,
  FreeCameraSystem,
  HandlingTestSystem,
  StatsOverlaySystem,
  TestHookSystem,
} from './debug';
import { ChaseCameraSystem } from './render/chaseCamera';
import { HudSystem } from './ui/hud';
import { VehicleSystem } from './vehicle';
import { TestSceneSystem } from './world/testScene';
import { TestTrackSystem } from './world/testTrack';

async function bootstrap(): Promise<void> {
  const loadingEl = document.getElementById('loading');
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game canvas element');
  }

  await RAPIER.init();

  const freeCam = new FreeCameraSystem();
  const vehicle = new VehicleSystem();
  const chaseCam = new ChaseCameraSystem(
    () => vehicle.telemetry,
    () => freeCam.isEnabled(),
  );
  const hud = new HudSystem(() => vehicle.telemetry);

  const game = new Game();
  game.register(new AutodriveSystem());
  game.register(vehicle);
  game.register(new TestSceneSystem());
  game.register(new TestTrackSystem());
  game.register(new HandlingTestSystem(vehicle));
  game.register(chaseCam);
  game.register(hud);
  game.register(new DynamicResolutionSystem());
  game.register(new BookmarksSystem());
  game.register(freeCam);
  game.register(new StatsOverlaySystem());
  game.register(new DebugGuiSystem());
  game.register(new TestHookSystem());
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
