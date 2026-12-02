import '@fontsource/noto-sans-bengali/400.css';
import '@fontsource/noto-sans-bengali/700.css';
import RAPIER from '@dimforge/rapier3d-compat';
import { AudioSystem } from './audio';
import { config } from './core/config';
import { DynamicResolutionSystem } from './core/dynamicResolution';
import { Game } from './core/game';
import { parseUrlParams } from './core/params';
import {
  AudioTestSystem,
  AutodriveSystem,
  BookmarksSystem,
  DebugGuiSystem,
  FreeCameraSystem,
  HandlingTestSystem,
  registerBookmark,
  StatsOverlaySystem,
  StreamTestSystem,
  TestHookSystem,
} from './debug';
import { ChaseCameraSystem, EnvironmentSystem, PostSystem, WaterSystem } from './render';
import { HudSystem, MenusSystem, MinimapSystem } from './ui';
import { RespawnSystem, VehicleSystem } from './vehicle';
import {
  BuildingsSystem,
  FurnitureSystem,
  getFirstLoopBridgePose,
  getLoopPointAtFraction,
  getWorldBounds,
  GroundSystem,
  HazeSystem,
  LakeSystem,
  LandmarksSystem,
  LapTimerSystem,
  loadWorldData,
  PropsSystem,
  RoadsSystem,
  SignsSystem,
  StreamingSystem,
  TestSceneSystem,
  TestTrackSystem,
  TrafficSystem,
  TreesSystem,
  WiresSystem,
  type WorldBounds,
} from './world';

async function bootstrap(): Promise<void> {
  const loadingEl = document.getElementById('loading');
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game canvas element');
  }

  await RAPIER.init();
  const params = parseUrlParams();

  const freeCam = new FreeCameraSystem();
  const vehicle = new VehicleSystem();
  const chaseCam = new ChaseCameraSystem(
    () => vehicle.telemetry,
    () => freeCam.isEnabled(),
  );
  const hud = new HudSystem(() => vehicle.telemetry);
  const env = new EnvironmentSystem(() => vehicle.telemetry);
  const post = new PostSystem(() => vehicle.telemetry);

  const game = new Game();
  game.setCustomRender(() => post.render());
  game.register(new AutodriveSystem());
  game.register(vehicle);
  game.register(env);

  let worldData: Awaited<ReturnType<typeof loadWorldData>> | null = null;
  let bounds: WorldBounds | null = null;
  let lakeTestPos: readonly [number, number] | null = null;

  if (params.testtrack) {
    game.register(new TestSceneSystem());
    game.register(new TestTrackSystem());
  } else {
    worldData = await loadWorldData();
    config.car.spawnPos = [worldData.loop.spawn.x, 1, worldData.loop.spawn.z];
    config.car.spawnHeadingRad = worldData.loop.spawn.headingRad;
    bounds = getWorldBounds(worldData);
    lakeTestPos = [0, 0]; // Origin is main lake centroid

    const lakeSys = new LakeSystem(worldData);
    const propsSys = new PropsSystem(worldData);
    const landmarksSys = new LandmarksSystem(worldData);
    const streamingSys = new StreamingSystem(worldData);
    const lapTimerSys = new LapTimerSystem(worldData, () => vehicle.telemetry);
    const waterSys = new WaterSystem(
      worldData,
      () => [
        ...propsSys.getPlacedLamps(),
        ...landmarksSys.getBridgeLightPositions().map((p) => ({
          x: p[0],
          y: p[1],
          z: p[2],
          color: 0x66ccff,
          isLed: true,
        })),
      ],
      (mat) => lakeSys.setWaterMaterial(mat),
    );

    game.register(new GroundSystem(worldData));
    game.register(lakeSys);
    game.register(new RoadsSystem(worldData));
    game.register(new BuildingsSystem(worldData));
    game.register(new TreesSystem(worldData));
    game.register(new WiresSystem(worldData));
    game.register(new FurnitureSystem(worldData));
    game.register(new SignsSystem(worldData));
    game.register(new HazeSystem());
    game.register(new TrafficSystem(worldData, () => vehicle.telemetry));
    const audioSys = new AudioSystem(() => vehicle.telemetry, worldData);
    game.register(audioSys);
    game.register(new AudioTestSystem(audioSys));
    game.register(landmarksSys);
    game.register(streamingSys);
    game.register(new StreamTestSystem(streamingSys));
    game.register(lapTimerSys);
    game.register(new MenusSystem(() => lapTimerSys.restartLap()));
    game.register(propsSys);
    game.register(waterSys);

    registerBookmark('lake', () => {
      const p = getLoopPointAtFraction(0.25);
      return { position: [p.x, p.y + 12, p.z], target: [0, 0, 0] };
    });
    registerBookmark('bridge', () => {
      const p = getFirstLoopBridgePose() ?? getLoopPointAtFraction(0.4);
      const fx = -Math.sin(p.headingRad);
      const fz = -Math.cos(p.headingRad);
      return {
        position: [p.x - fx * 15, p.y + 8, p.z - fz * 15],
        target: [p.x + fx * 30, p.y, p.z + fz * 30],
      };
    });
    registerBookmark('street', () => {
      const p = getLoopPointAtFraction(0.75);
      const fx = -Math.sin(p.headingRad);
      const fz = -Math.cos(p.headingRad);
      return {
        position: [p.x, p.y + 1.4, p.z],
        target: [p.x + fx * 40, p.y + 1.4, p.z + fz * 40],
      };
    });
  }

  game.register(new RespawnSystem(vehicle, bounds, lakeTestPos));
  game.register(new HandlingTestSystem(vehicle));
  game.register(chaseCam);
  game.register(post);
  game.register(hud);
  if (worldData) {
    game.register(new MinimapSystem(worldData, () => vehicle.telemetry));
  }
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
