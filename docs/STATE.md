# Project state
Updated by the agent at the end of every step. Keep it short and factual.

## Done so far
- Step 0.1: Project scaffold, core loop, `Game` lifecycle, `WebGPURenderer` (with WebGL2 fallback), Rapier WASM init, and spinning-cube test scene.

## File map
- `index.html` — `#game` full-window canvas and `#loading` overlay
- `src/main.ts` — `RAPIER.init()`, `Game` bootstrap, error display in `#loading`
- `src/core/config.ts` — mutable `config`, `qualityPresets`, `applyQualityPreset(name)`
- `src/core/types.ts` — `GameContext`, `System`, placeholder `InputState` & `UrlParams`
- `src/core/events.ts` — typed `EventBus` (`on`, `off`, `emit`, `clear`)
- `src/core/loop.ts` — fixed 60 Hz accumulator loop (`maxSubSteps: 5`, `MAX_FRAME_DT: 0.1`)
- `src/core/game.ts` — `Game` system registry, `init`/`fixedUpdate`/`update` orchestration, resize/teardown
- `src/physics/world.ts` — placeholder `PhysicsWorld` with `init()`
- `src/render/renderer.ts` — `createRenderer(canvas)` using `THREE.WebGPURenderer`
- `src/world/testScene.ts` — `TestSceneSystem` (200×200 m ground, sky gradient, directional light, spinning cube)

## Public APIs
- `config`, `qualityPresets`, `applyQualityPreset(name: QualityPresetName): void` (`src/core/config.ts`)
- `EventBus` (`on`, `off`, `emit`, `clear`) (`src/core/events.ts`)
- `Game.register(system: System): void`, `Game.start(canvas, loadingEl): Promise<void>`, `Game.dispose(): void` (`src/core/game.ts`)
- `createGameLoop(callbacks: LoopCallbacks): GameLoop` (`src/core/loop.ts`)
- `createRenderer(canvas: HTMLCanvasElement): Promise<RendererContext>` (`src/render/renderer.ts`)
- `PhysicsWorld.init(): Promise<void>` (`src/physics/world.ts`)
- `TestSceneSystem` (`src/world/testScene.ts`)

## Config keys
- `render`: `renderScale`, `maxPixelRatio`, `fov`, `near`, `far`
- `quality`: `preset`, `shadows`, `post`
- `physics`: `fixedStep`, `gravity`, `maxSubSteps`
- `lighting`: `exposure`
- `debug`: `showStats`
- `testScene`: `groundSize`, `groundColor`, `cubeSize`, `cubeColor`, `cubePos`, `cubeSpinRadPerSec`, `cameraPos`, `sunColor`, `sunIntensity`, `sunPos`, `ambientColor`, `ambientIntensity`, `skyTopColor`, `skyBottomColor`

## API notes (installed library versions and real names used)
- `three`: `0.187.0` (`@types/three`: `0.187.0`), `vite`: `8.4.0`, `typescript`: `6.0.3`, `@dimforge/rapier3d-compat`: `0.21.0`, `lil-gui`: `0.21.0`, `@fontsource/noto-sans-bengali`: `5.3.0`.
- `WebGPURenderer` (`three/webgpu`): `await renderer.init()` then synchronous `renderer.render(scene, camera)` (`renderAsync` is not in `0.187.0` typings). `renderer.dispose()` returns `Promise<void>`.
- Backend detection: `'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend === true`.
- Vite 8 (Rolldown): `build.rollupOptions.output.manualChunks` must be a function `(id) => string | undefined`, not an object.

## Gotchas and deviations
- `InputState` and `UrlParams` in `src/core/types.ts` are empty placeholder interfaces until `src/core/params.ts` (Step 0.2) and `src/core/input.ts` (Step 1.1) are created.
- `npm run lint` uses `--no-error-on-unmatched-pattern` so `eslint src tools` passes while `tools/` has no JS/TS files yet.
