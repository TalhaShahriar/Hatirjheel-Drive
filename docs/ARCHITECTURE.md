# Architecture

## Coordinate system and units
Meters. +Y up, +X east, +Z south (so north is -Z). Origin = centroid of the largest Hatirjheel water polygon. Projection from lon/lat: x = (lon - lon0) * cos(lat0 in radians) * 111320; z = -(lat - lat0) * 110574. Car forward axis is +Z in the car's local frame in glTF terms; the physics chassis uses forward = -Z local for Rapier vehicle axes unless STATE.md says otherwise (record the final decision there).

## Core types (src/core/types.ts)
```
export interface GameContext {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  physics: PhysicsWorld;          // src/physics/world.ts
  input: InputState;              // src/core/input.ts
  config: typeof config;          // src/core/config.ts
  bus: EventBus;                  // src/core/events.ts
  params: UrlParams;              // src/core/params.ts
}
export interface System {
  readonly name: string;
  init?(ctx: GameContext): Promise<void> | void;
  fixedUpdate?(dt: number): void;            // 1/60 s, physics rate
  update?(dt: number, alpha: number): void;  // every rendered frame; alpha = interpolation 0..1
  dispose?(): void;
}
```
src/core/game.ts owns the list of systems, runs init in registration order, and runs fixedUpdate and update in registration order. Order of registration: input, physics, vehicle, world, traffic, camera, audio, ui, debug.

## Game loop
requestAnimationFrame; accumulator with fixed dt = 1/60; max 5 substeps per frame; clamp frame time to 0.1 s. After the fixed steps call update(dt, alpha). Render after update. Rendering uses renderer.renderAsync only if the installed three version requires it; otherwise renderer.render.

## Config (src/core/config.ts)
A single exported mutable object `config`, nested by section: render, quality, physics, car, camera, hud, world, roads, lake, lighting, water, buildings, props, traffic, audio, debug. Quality presets in `qualityPresets` (low, medium, high) overwrite parts of config when selected. lil-gui binds directly to these objects.

## URL parameters (src/core/params.ts)
debug=1 shows stats and GUI. renderer=webgl forces the WebGL2 backend, renderer=webgpu forces WebGPU, default auto. quality=low|medium|high. carpreset=grip|drift selects the car handling preset. cam=NAME starts the game with a camera bookmark (names: spawn, free, lake, bridge, skyline, street). nopost=1 disables post-processing. notraffic=1 disables traffic. smoke=1 makes the game ready for headless testing (no pointer lock, fixed seed, no audio). autodrive=1 holds full throttle for 3 seconds for automated driving checks. handlingtest=1 measures 0-100 km/h and top speed.

## Test hook (window.__game)
Set in src/debug/hook.ts: { ready: boolean, backend: string, errors: string[], stats: { fps, frameMs, drawCalls, triangles, geometries, textures }, car: { speedKmh, position: [x,y,z] } }. `ready` becomes true only after init, shader compile, and the first rendered frames. window.onerror and unhandledrejection push messages into errors. Console errors are also captured into errors.

## World data schema (data/processed/world.json)
```
{
  "meta": { "origin": {"lat": number, "lon": number}, "bbox": {"south": number, "west": number, "north": number, "east": number}, "generatedAt": string },
  "lakes": [ { "outer": [[x,z],...], "holes": [ [[x,z],...] ] } ],
  "roads": [ { "id": number, "kind": "drivable" | "walkway", "highway": string, "name": string | null,
               "width": number, "oneway": boolean, "bridge": boolean, "layer": number, "loop": boolean,
               "points": [[x,z],...] } ],
  "buildings": [ { "id": number, "ring": [[x,z],...], "levels": number | null, "height": number | null } ],
  "lamps": [[x,z],...],
  "trees": [[x,z],...],
  "loop": { "roadIds": number[], "lengthMeters": number, "spawn": {"x": number, "z": number, "headingRad": number} }
}
```
All coordinates are meters in the world frame. Rings are closed implicitly (last point not repeated). `loop.spawn.headingRad` is the yaw of the car forward vector measured counter-clockwise looking down from +Y.

## Chunks
Grid of 250 m. Chunk key = `${Math.floor(x / 250)},${Math.floor(z / 250)}`. Each chunk owns merged road, building, and prop meshes plus its physics colliders, and can be disposed as a unit. Before step 5.1 all chunks are created at load; from 5.1 they stream by distance.

## Rendering pipeline
WebGPURenderer, linear sRGB output, AgX tone mapping, post-processing through the node-based pipeline of the installed three version (bloom, FXAA, vignette, grade). Environment lighting from an HDRI or procedural environment. One moon directional light with a limited shadow. Lamps are emissive. Water is a TSL node material. Roads use a TSL wetness node. Quality presets toggle post, shadows, render scale, traffic count, and load radius.

## Physics layout
Rapier world, gravity -9.81, fixed dt 1/60. Collision groups: static world (ground, road trimeshes, building boxes, boundary walls), car chassis, traffic kinematic bodies. Wheel raycasts ignore the chassis collider. The ground has a large cuboid collider with its top at y = -0.05. Roads sit at y = 0.02 and above.

## Vehicle
Raycast vehicle controller from Rapier on a dynamic rigid body (mass 1400 kg, compound collider of boxes). Rear-wheel drive, front steering. The visual car is a separate THREE.Group synced with interpolation. Wheel nodes are found by name pattern from config (wheel_fl, wheel_fr, wheel_rl, wheel_rr).

## Asset pipeline
assets-src (raw glb, textures, audio) → tools/assets/optimize.mjs → public/assets (meshopt glb, KTX2 textures). tools/assets/check-licenses.mjs runs in prebuild and fails the build if any asset lacks an assets.csv row or has a disallowed license.

## Naming
Files camelCase.ts, classes PascalCase, config keys camelCase, step specs docs/specs/X.Y.md, screenshots docs/shots/NAME.png.
