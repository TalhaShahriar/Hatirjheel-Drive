# Project state
Updated by the agent at the end of every step. Keep it short and factual.

## Done so far
- Step 0.1: Project scaffold, core loop, `Game` lifecycle, `WebGPURenderer` (with WebGL2 fallback), Rapier WASM init, and spinning-cube test scene.
- Step 0.2: URL parameters (`src/core/params.ts`), `window.__game` test hook (`src/debug/hook.ts`), stats overlay, `lil-gui` panel, F1 free camera, F5-F8/5-8 bookmarks, and dynamic resolution scaling.
- Step 0.3: Headless Playwright + SwiftShader smoke test (`tools/smoke.mjs`), `npm run smoke`, `npm run smoke:all`, and seeded Mulberry32 PRNG (`src/core/rng.ts`).
- Step 1.1: `PhysicsWorld` (`src/physics/world.ts`), smoothed `InputState` (`src/core/input.ts`), placeholder supercar + Rapier `DynamicRayCastVehicleController` (`src/vehicle/`), 30 seeded obstacle boxes (`src/world/testScene.ts`), and `?autodrive=1` (`src/debug/autodrive.ts`).
- Step 1.2: `ChaseCameraSystem` (`src/render/chaseCamera.ts`), `drivetrainDisplay` (`src/vehicle/drivetrainDisplay.ts`), `HudSystem` (`src/ui/hud.ts`, `src/ui/hud.css`), `carImpact` event, and Noto Sans Bengali 400/700.
- Step 1.3: Arcade `HandlingController` (`src/vehicle/handling.ts`), `grip`/`drift` presets, `GamepadReader` (`src/core/gamepad.ts`), `TestTrackSystem` (`src/world/testTrack.ts`), and `?handlingtest=1` (`src/debug/handlingTest.ts`). Measured: `0-100 km/h` = `3.62 s`, top speed = `268.6 km/h`.
- Step 2.1: OSM fetcher (`tools/osm/fetch.mjs`, `npm run data:fetch`) downloaded Hatirjheel features to gitignored `data/raw/hatirjheel.osm.json` and `data/raw/bbox.json`.
- Step 2.2: OSM processor (`tools/osm/process.mjs`, `validate.mjs`, `preview.mjs`, `publish.mjs`) generated `data/processed/world.json` and `public/data/world.json` (8 lakes, 1533 roads, 166 loop polylines, 25820.94 m loop length, 23906 buildings, 12 lamps, 220 trees) and `docs/shots/preview.png`.
- Step 2.3: Real Hatirjheel road network (`src/world/worldData.ts`, `roadGeometry.ts`, `roads.ts`), 250 m chunked meshes + welded Rapier trimesh colliders, loop spawn & `R` nearest-loop reset, `MinimapSystem` (`src/ui/minimap.ts`), and `lake`/`bridge`/`street` bookmarks.
- Step 2.4: `LakeSystem` (`src/world/lake.ts` with `shoreDist` & embankment), hole-cut `GroundSystem` + chunked ground trimeshes + boundary walls (`src/world/ground.ts`), walkway end-ramps, `RespawnSystem` (`src/vehicle/respawn.ts`) with 1 s fade + `?lakeTest=1`.
- Step 3.1: Asset optimization (`tools/assets/optimize.mjs`), license checker (`tools/assets/check-licenses.mjs` wired to `prebuild`), Basis transcoder copy (`tools/assets/copy-basis.mjs` wired to `postinstall`), and `src/render/loaders.ts` (`loadGLTF`, `loadTexture`, `disposeCached`).
- Step 3.2: Night mood (`src/render/environment.ts` TSL sky dome + stars, Poly Haven `blaubeuren_night_1k.hdr` IBL, texel-snapped moon shadow, `exponentialHeightFogFactor`; `src/render/post.ts` `RenderPipeline` with bloom, speed radial blur, color grade, vignette, FXAA; `compileAsync`).
- Step 3.3: Poly Haven CC0 PBR sets (`asphalt_02`, `brick_pavement`, `brushed_concrete` -> ORM + WebP), TSL wet asphalt / painted curb / paving materials (`src/render/materials/roadMaterial.ts`), lane markings (`src/world/laneMarkings.ts`), and `config.lighting.wetness` (`0.7`) in debug GUI.
- Step 3.4: Chunked `PropsSystem` (`src/world/props.ts` — procedural sodium/LED street lamps, additive light pools, lake-side & bridge railings, bridge railing colliders, walkway bollards), plus `SpotLight` headlights (`H` toggle), brake tail lights, and reverse light on `carBody.ts`.
- Step 3.5: `WaterSystem` (`src/render/water.ts` — TSL dual-scrolling normal lake shader with `shoreDist` depth blend, Fresnel sky reflection, shore foam, instanced shimmering lamp streaks, and 2 animated fountains).
- Step 3.6: Procedural extruded-Shape supercar (`src/vehicle/carVisual.ts` — `buildCarVisual()`, fallback logged in `docs/ASSETS_TODO.md`), TSL `MeshPhysicalNodeMaterial` car paint with metallic-flake normal perturbation + clearcoat (`src/render/materials/carMaterial.ts`), 2-box compound Rapier collider (`src/vehicle/vehicle.ts`), palette & visual offset GUI (`src/debug/gui.ts`), and `tools/assets/inspectCar.mjs`.
- Step 4.1: `BuildingsSystem` (`src/world/buildings.ts` + `src/world/buildingGeometry.ts` + `src/render/materials/facadeMaterial.ts`) — chunked (250 m) extruded buildings with 0.3 m parapets, Poly Haven `dirty_concrete` & `worn_plaster_wall` PBR textures, TSL lit window grid & ground-floor shop-front band, instanced rooftop water tanks & AC boxes, OBB colliders within 15 m of drivable roads, and `skyline` bookmark. Smoke (`skyline`): `geometries: 600`, `textures: 41`, `errors: []`.
- Step 4.2: Dhaka clutter — `TreesSystem` (`src/world/trees.ts`: procedural broadleaf, palm, bush + TSL wind sway + 150m/450m LOD), `WiresSystem` (`src/world/wires.ts`: utility poles every 40 m + catenary wires + 10 street-crossing bundles), `FurnitureSystem` (`src/world/furniture.ts`: benches, dustbins, 4 bus shelters), `SignsSystem` (`src/world/signs.ts` + `tools/signs/make-atlas.mjs`: 32 Bangla/English shop signs), and `HazeSystem` (`src/world/haze.ts`: 300 humid dust sprites on MEDIUM/HIGH). Smoke: `geometries` max `754`, `textures: 43`, `errors: []`.
- Step 4.3: Ambient traffic — `buildLaneGraph()` (`src/world/laneGraph.ts`), 5 low-poly vehicle types (`src/world/trafficTypes.ts`: rickshaw, CNG, bus, car, motorbike), `TrafficSystem` (`src/world/traffic.ts`: IDM following, rickshaw wobble, 60 m kinematic colliders, `honk` & `carImpact` events, instanced headlights/tail lights, `notraffic=1` toggle). Smoke: `geometries: 182` (`175` with `notraffic=1`), `errors: []`.
- Step 4.4: Web Audio API synth `AudioSystem` (`src/audio/audioSystem.ts`) — dual-sawtooth engine + gear shift RPM drop + blow-off whoosh, lateral-slip tire screech, speed wind, `carImpact` thump, city ambience + lake-shore crickets + random distant horns + 3D `PannerNode` traffic horns, `M` mute, GUI controls, and `?audiotest=1` (`src/debug/audioTest.ts`). Smoke `--extra=audiotest=1`: `errors: []`.
- Step 4.5: `LandmarksSystem` (`src/world/landmarks.ts`, `public/data/landmarks.json`) — procedural arched bridges with hangers, piers, & 20 s color-cycling TSL LED strips (linked to `WaterSystem` streaks), 8-step lakeside amphitheatre with colliders, `"হাতিরঝিল"` start gate, and debug `Landmark Placer` GUI. Smoke: `geometries` max `842`, `textures: 44`, `errors: []`.
  - `landmarks.json` schema: `{ id, model (path under public/assets/landmarks/ or null), type ("bridge"|"amphitheatre"|"gate"|"other"), position [x,y,z], rotationY, scale, hideRoadBetween? }`. To add a Blender model: export `.glb` to `assets-src/landmarks/<name>.glb`, run `npm run assets:optimize`, log in `assets.csv` & `CREDITS.md`, and set `"model": "assets/landmarks/<name>.glb"` in `public/data/landmarks.json`.

## File map
- `index.html` — `#game` full-window canvas and `#loading` overlay
- `src/main.ts` — `RAPIER.init()`, `Game` bootstrap, error display in `#loading`
- `src/core/config.ts` — mutable `config`, `qualityPresets`, `applyQualityPreset(name)`
- `src/core/types.ts` — `GameContext`, `System`, placeholder `InputState`
- `src/core/params.ts` — `parseUrlParams()` returning `UrlParams`
- `src/core/events.ts` — typed `EventBus` (`on`, `off`, `emit`, `clear`)
- `src/core/loop.ts` — fixed 60 Hz accumulator loop (`maxSubSteps: 5`, `MAX_FRAME_DT: 0.1`)
- `src/core/game.ts` — `Game` system registry, `init`/`fixedUpdate`/`update` orchestration, resize/teardown
- `src/core/dynamicResolution.ts` — `DynamicResolutionSystem` (2s FPS window, 2s cooldown, 0.5..preset max)
- `src/core/input.ts` — `InputState` smoothed keyboard + gamepad axes (`throttle`, `brake`, `steer`, `handbrake`, `reset`, `cycleCamera`)
- `src/core/gamepad.ts` — `GamepadReader` (`navigator.getGamepads()` triggers, stick deadzone/curve, A/Y/RB)
- `src/physics/world.ts` — `PhysicsWorld` wrapping `RAPIER.World` + ground cuboid (3000 m half-extents, `top y = -0.05`)
- `src/vehicle/carBody.ts` — `buildPlaceholderCarMesh()` (`CarVisual`)
- `src/vehicle/handling.ts` — `HandlingController` & `evaluateEngineForce` (speed steer, drift, stability, anti-roll, auto-flip, drag)
- `src/vehicle/vehicle.ts` — `VehicleSystem` (`DynamicRayCastVehicleController`, interpolation)
- `src/debug/handlingTest.ts` — `HandlingTestSystem` (`?handlingtest=1` headless 0-100 & top speed benchmark)
- `src/world/worldData.ts` — `loadWorldData()` + `WorldData` schema types
- `src/world/roadGeometry.ts` — `buildRibbon`, `buildCurbRibbons`, `buildDiscGeometry`, `mergeBuffers`, `weldVertices`
- `src/world/ground.ts` — `GroundSystem` (hole-cut ground, chunked trimeshes, 20 m boundary walls), `getWorldBounds`
- `src/world/lake.ts` — `LakeSystem` (subdivided lake polygons with `shoreDist`, sloped 4 m embankment + trimesh)
- `src/vehicle/respawn.ts` — `RespawnSystem` (water/bounds/flipped+stopped auto-respawn with 1 s fade, `?lakeTest=1`)
- `src/world/roads.ts` — `RoadsSystem` (250 m chunks, merged road/curb/walkway meshes, intersections, trimeshes), `nearestLoopPoint`
- `src/ui/minimap.ts` — `MinimapSystem` (1024×1024 offscreen map + 180×180 rotated 450 m viewport)
- `src/world/testTrack.ts` — `TestTrackSystem` (now behind `/?testtrack=1`)
- `src/debug/autodrive.ts` — `AutodriveSystem` (`?autodrive=1` holds full throttle for 3 s)
- `src/world/testScene.ts` — ground plane, sky gradient, lighting, and 30 seeded static obstacle boxes
- `src/debug/hook.ts` — `TestHookSystem` (`window.__game`)
- `src/debug/stats.ts` — `StatsOverlaySystem` (`?debug=1` top-left monospace stats)
- `src/debug/gui.ts` — `DebugGuiSystem` (`?debug=1` `lil-gui` panel + Copy config JSON)
- `src/debug/freeCamera.ts` — `FreeCameraSystem` (`F1` toggle, WASD/QE/Shift + pointer lock)
- `src/core/rng.ts` — `makeRng(seed)` deterministic Mulberry32 PRNG
- `tools/smoke.mjs` — headless Playwright + SwiftShader WebGL2 smoke runner (`docs/shots/<out>.png`, `docs/shots/latest.png`)
- `tools/osm/fetch.mjs` — Overpass 2-stage OSM fetcher (`npm run data:fetch`) writing gitignored `data/raw/`
- `tools/osm/process.mjs` — projects, merges, simplifies (0.5 m), resamples (2 m), and detects loop -> `data/processed/world.json`
- `tools/osm/validate.mjs` — schema validator for `data/processed/world.json`
- `tools/osm/preview.mjs` — renders `data/processed/preview.svg` and `docs/shots/preview.png` (1600×1600)
- `tools/osm/publish.mjs` — copies `data/processed/world.json` to `public/data/world.json`
- `src/debug/bookmarks.ts` — `BookmarksSystem` + `registerBookmark(name, getPose)`

## Public APIs
- `src/render/loaders.ts` — `initLoaders`, `loadGLTF`, `loadTexture`, `disposeCached` (Meshopt + KTX2 + loading bar progress)
- `src/render/environment.ts` — `EnvironmentSystem` (TSL sky dome + stars, `RGBELoader` HDRI env, moon shadow, height fog)
- `src/render/post.ts` — `PostSystem` (`RenderPipeline`: bloom, `radialBlur`, color grade, vignette, `fxaa`, disabled on `low`/`nopost=1`)
- `src/render/water.ts` — `WaterSystem` (TSL lake shader, instanced lamp reflection streaks, 2 fountains)
- `src/render/materials/roadMaterial.ts` — `createRoadMaterials()` (`RoadMaterialSet`: TSL wet asphalt + puddle noise + clearcoat, 1.5 m red/white curb, 0.6 m paving walkway)
- `src/render/materials/carMaterial.ts` — `createCarMaterials()` (`CarMaterialSet`: TSL `MeshPhysicalNodeMaterial` clearcoat flake paint, dark glass, tire, rim, carbon)
- `src/render/materials/facadeMaterial.ts` — `createFacadeMaterial()` (`FacadeMaterialSet`: TSL concrete/plaster facade, lit window grid, ground-floor shop-front band)
- `src/world/buildingGeometry.ts` — `cleanBuildingRing`, `computeBuildingHeight`, `computeBuildingColor`, `buildBuildingGeometry`, `mergeBuildingBuffers`, `computeMinimumAreaOBB`
- `src/world/buildings.ts` — `BuildingsSystem` (250 m chunked buildings, rooftop tanks/ACs, road-adjacent OBB colliders, `skyline` bookmark)
- `src/vehicle/carVisual.ts` — `buildCarVisual()` (loads `assets/car/car.glb` if present, otherwise procedural extruded-Shape supercar with headlights, brake/reverse lights, and 4 wheels)
- `tools/assets/inspectCar.mjs` — inspects `.glb` node tree, triangle count, and wheel node candidates (`[WHEEL?]`)
- `src/world/props.ts` — `PropsSystem` (chunked `InstancedMesh` lamps, additive pools, railings, bollards)
- `src/world/laneMarkings.ts` — `buildRoadMarkings(road)` (edge white, dashed lane dividers, yellow median)
- `tools/assets/optimize.mjs` — dedup/prune/weld/simplify/resample/resize/WebP-or-KTX2/meshopt GLB pipeline (`npm run assets:optimize`)
- `tools/assets/check-licenses.mjs` — verifies `assets-src` and `public/assets` against `assets.csv` (`npm run assets:check`, `prebuild`)
- `tools/assets/copy-basis.mjs` — copies `basis_transcoder.{js,wasm}` into `public/basis/` (`postinstall`)
- `src/render/chaseCamera.ts` — `ChaseCameraSystem` (chase, hood, farChase modes; spring damping, speed FOV, impact shake)
- `src/vehicle/drivetrainDisplay.ts` — `getGearIndicator`, `getGear`, `getRpm`
- `src/ui/hud.ts` / `src/ui/hud.css` — `HudSystem` (speed, D/R/N, RPM bar, minimap placeholder, debug FPS)
- `PhysicsWorld`: `step(dt)`, `createStaticCuboid(halfExtents, position)`, `createStaticTrimesh(vertices, indices)`, `createDynamicBody(spec)`, `remove(target)` (`src/physics/world.ts`)
- `InputState`: `throttle`, `brake`, `steer`, `handbrake`, `consumeReset()`, `consumeCycleCamera()`, `consumeToggleHeadlights()`, `setAutodriveThrottle(active)` (`src/core/input.ts`)
- `VehicleSystem`: `constructor()`, `telemetry` (`position`, `quaternion`, `velocity`, `forwardSpeed`, `speedKmh`), emits `carImpact` (`{ strength }`) on `EventBus` (`src/vehicle/vehicle.ts`)
- `ChaseCameraSystem`: `constructor(getTelemetry, isFreeCamActive)`, `getMode(): 'chase' | 'hood' | 'farChase'` (`src/render/chaseCamera.ts`)
- `drivetrainDisplay`: `getGearIndicator(forwardSpeedMs, throttle, brake): 'D' | 'R' | 'N'`, `getGear(speedKmh): number`, `getRpm(speedKmh, throttle): number` (`src/vehicle/drivetrainDisplay.ts`)
- `HudSystem`: `constructor(getTelemetry)` (`src/ui/hud.ts`)
- `EventBus` events: `resize`, `qualityChanged`, `carImpact: { strength: number }` (`src/core/events.ts`)
- `loadWorldData(): Promise<WorldData>` (`src/world/worldData.ts`)
- `buildRibbon(points, width, options)`, `buildCurbRibbons`, `buildDiscGeometry`, `weldVertices` (`src/world/roadGeometry.ts`)
- `nearestLoopPoint(x, z): LoopPose`, `getLoopPointAtFraction(f): LoopPose`, `getFirstLoopBridgePose(): LoopPose | null` (`src/world/roads.ts`); chunk keys `${Math.floor(x / 250)},${Math.floor(z / 250)}`
- `MinimapSystem(worldData, getTelemetry)` (`src/ui/minimap.ts`)
- `parseUrlParams(search?: string): UrlParams` (`debug`, `renderer`, `quality`, `carpreset`, `cam`, `nopost`, `notraffic`, `smoke`, `autodrive`, `handlingtest`, `testtrack`, `lakeTest`) (`src/core/params.ts`)
- `applyCarPreset(name: 'grip' | 'drift'): void`, `carPresets` (`src/core/config.ts`)
- `HandlingController`, `evaluateEngineForce(speedKmh): number` (`src/vehicle/handling.ts`)
- `GamepadReader.read(): GamepadSample` (`src/core/gamepad.ts`)
- `TEST_TRACK_CHECKPOINTS: TrackCheckpoint[]` (`src/world/testTrack.ts`)
- `window.__game`: `{ ready, backend, errors, stats: { fps, frameMs, drawCalls, triangles, geometries, textures }, car: { speedKmh, position } }` (`src/debug/hook.ts`)
- `registerBookmark(name: string, getPose: () => CameraPose): void` where `CameraPose = { position: [number, number, number]; target: [number, number, number] }` (`src/debug/bookmarks.ts`)
- `config`, `qualityPresets`, `applyQualityPreset(name: QualityPresetName): void` (`src/core/config.ts`)
- `EventBus`, `Game`, `createGameLoop`, `createRenderer`, `DynamicResolutionSystem`, `PhysicsWorld`, `TestSceneSystem`

## Config keys
- `render`: `renderScale`, `maxPixelRatio`, `fov`, `near`, `far`
- `quality`: `preset`, `shadows`, `post`
- `physics`: `fixedStep`, `gravity`, `maxSubSteps`
- `input`: `steerRate`, `steerReturnRate`, `throttleRate`, `brakeRate`
- `car`: `mass`, `chassisSize`, `comOffsetY`, `wheelX`, `wheelY`, `wheelZ`, `wheelRadius`, `wheelWidth`, `suspensionRestLength`, `suspensionStiffness`, `maxSuspensionTravel`, `frontFrictionSlip`, `rearFrictionSlip`, `dampingCompression`, `dampingRelaxation`, `engineForce`, `brakeForce`, `handbrakeForce`, `maxSteerAngle`, `minSteerAngle`, `steerReduceSpeedKmh`, `downforce`, `maxDownforce`, `spawnPos`, `followBack`, `followUp`, `colorName`, `palette`, `useModelWheels`, `wheelNodePatterns`, `visualOffset`
- `obstacles`: `count`, `minSize`, `maxSize`, `minDist`, `maxDist`, `color`
- `camera`: `chaseDist`, `chaseHeight`, `chaseLookAhead`, `chaseLookHeight`, `farChaseDist`, `farChaseHeight`, `hoodOffset`, `hoodLookAhead`, `springStiffness`, `springDamping`, `velBlendMinKmh`, `velBlendMaxKmh`, `velBlendMaxWeight`, `dirSmoothRate`, `fovMin`, `fovMax`, `fovMaxSpeedKmh`, `fovSmoothRate`, `shakeBaseAmp`, `shakeSpeedAmp`, `impactMaxAmp`, `impactDecaySeconds`, `minGroundClearance`
- `hud`: `idleRpm`, `redlineRpm`, `shiftPointsKmh`
- `lighting`: `exposure` (`0.95`), `wetness` (`0.7`), `toneMapping` (`'agx'`), `environmentIntensity` (`0.6`), `skyZenithColor` (`0x05070f`), `skyMidColor` (`0x0e1d40`), `skyHorizonColor` (`0xff8a3d`), `skyHorizonDeg` (`8`), `skyHorizonStrength` (`0.42`), `starMinElevDeg` (`25`), `starIntensity` (`0.4`), `moonColor` (`0x8fb2ff`), `moonIntensity` (`0.48`), `moonAzimuthDeg` (`215`), `moonElevationDeg` (`35`), `moonShadowSize` (`1024`), `moonShadowExtent` (`150`), `fogColor` (`0x261e2e`), `fogDensity` (`0.0009`), `fogScaleHeight` (`45`)
- `post`: `bloomThreshold` (`0.9`), `bloomStrength` (`0.9`), `bloomRadius` (`0.6`), `vignetteStrength` (`0.35`), `shadowBlueLift` (`0.04`), `highlightWarmth` (`0.03`), `radialBlurStartKmh` (`150`), `radialBlurMaxKmh` (`280`), `radialBlurMaxStrength` (`0.3`)
- `water`: `deepColor`, `shallowColor`, `shallowFadeMeters`, `roughness`, `normalScale1`/`2`, `normalSpeed1`/`2`, `normalStrength1`/`2`, `foamWidth`, `foamOpacity`, `streakOpacity`, `streakWidth`, `streakLength`, `streakRange`
- `buildings`: `chunkSize`, `minHeight`, `maxHeight`, `floorHeight`, `minFloorsDefault`, `maxFloorsDefault`, `lakeBoostDist`, `lakeBoostFloors`, `parapetHeight`, `maxRingVertices`, `minAreaSqM`, `colliderRoadDist`, `rooftopMinAreaSqM`, `windowIntensity`, `shopIntensity`, `groundBandMeters`
- `debug`: `showStats`, `readyFrameCount`, `freeCamMoveSpeed`, `freeCamFastMultiplier`, `freeCamLookSensitivity`, `freeCamMaxPitchRad`
- `dynamicResolution`: `minScale`, `step`, `lowFpsThreshold`, `highFpsThreshold`, `windowSeconds`, `cooldownSeconds`
- `testScene`: `groundSize`, `groundColor`, `cubeSize`, `cubeColor`, `cubePos`, `cubeSpinRadPerSec`, `cameraPos`, `sunColor`, `sunIntensity`, `sunPos`, `ambientColor`, `ambientIntensity`, `skyTopColor`, `skyBottomColor`

## API notes (installed library versions and real names used)
- `three`: `0.187.0` (`@types/three`: `0.187.0`), `vite`: `8.4.0`, `typescript`: `6.0.3`, `@dimforge/rapier3d-compat`: `0.21.0`, `lil-gui`: `0.21.0`, `@fontsource/noto-sans-bengali`: `5.3.0`.
- `WebGPURenderer` (`three/webgpu`): `await renderer.init()`, `forceWebGL: preference === 'webgl'`, synchronous `renderer.render(scene, camera)`, `renderer.dispose(): Promise<void>`.
- **Three.js `0.187.0` APIs:** `PostProcessing` is deprecated in favor of `THREE.RenderPipeline(renderer, outputNode)` with `pipeline.render()`; `exponentialHeightFogFactor(density, height)` is built into `three/tsl` (`scene.fogNode = fog(color, factor)`); `radialBlur` is at `three/examples/jsm/tsl/display/radialBlur.js`; `scene.environmentIntensity` is supported directly; `renderer.compileAsync(scene, camera)` runs in `Game.start()`. Optional planar `ReflectorNode` skipped in favor of HDRI IBL + Fresnel + instanced lamp streaks.
- Backend detection: `'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend === true`.
- Vite 8 (Rolldown): `build.rollupOptions.output.manualChunks` must be a function `(id) => string | undefined`.
- Rapier `0.21.0`: `world.createVehicleController(chassis)` returns `DynamicRayCastVehicleController`; forward axis setter is `controller.setIndexForwardAxis = 2` (NOT `indexForwardAxis`); `updateVehicle(dt, undefined, undefined, (col) => col.handle !== chassisHandle)` excludes the chassis collider; CoM lowered via `chassisBody.setAdditionalMassProperties(...)`; with `axle = (1,0,0)` and `dir = (0,-1,0)`, positive `engineForce` drives `-Z` (forward).

## Gotchas and deviations
- `InputState` in `src/core/types.ts` is `Record<string, never>` until Step 1.1 creates `src/core/input.ts`.
- `npm run lint` uses `--no-error-on-unmatched-pattern` so `eslint src tools` passes while `tools/` had no JS/TS files yet.
- **Smoke test (`npm run smoke` / `npm run smoke:all`):** Runs `npm run build` (skip with `--nobuild`), starts `vite preview --strictPort` on `--port=4173`, opens Chromium headless with SwiftShader WebGL2, waits for `window.__game.ready === true` (up to 120s), settles `--wait=3` s, saves `docs/shots/<out>.png` + `docs/shots/latest.png`, and prints one JSON line. Options: `--cam=spawn`, `--out=<cam>`, `--quality=low|medium|high`, `--wait=3`, `--width=1280`, `--height=720`, `--port=4173`, `--extra=QUERY`, `--nobuild`, `--all`. Note: FPS under SwiftShader is meaningless; check `drawCalls`, `triangles`, `errors`, and the screenshot.
- **OSM fetch (`npm run data:fetch`):** Fetches Hatirjheel lake bbox + 250 m margin (`south: 23.745401, west: 90.391901, north: 23.776677, east: 90.42537`) from Overpass API with 4-attempt backoff + kumi mirror fallback; writes `data/raw/hatirjheel.osm.json` and `data/raw/bbox.json`.
- **World data (`npm run data:process` / `data:preview` / `data:publish`):** Continuous red loop around the main Hatirjheel lake (`25820.94 m` across `166` loop polylines, including parallel service lanes and cross-bridges; no <40 m gaps on the main loop). Southwest narrow tail past the southwest bridge is orange non-loop.
- **Asset pipeline (`npm run assets:optimize` / `assets:check`):** `sharp` resizes textures to 2048 px (`hero`/`car`) or 1024 px and converts to WebP when `toktx` is absent. To enable KTX2 on Windows later, install KTX-Software from https://github.com/KhronosGroup/KTX-Software/releases and add its `bin` folder to `PATH` so `toktx --version` works.
