# Hatirjheel Drive — সম্পূর্ণ বিল্ড গাইড (V3, এক AI মডেলের জন্য)

> **এই ফাইলটাই একমাত্র অনুসরণ করবেন।** আগের `HATIRJHEEL_MASTER_PROMPTS.md` আর `HATIRJHEEL_PROMPTS_V2.md` ফেলে দিন।
> কোনো প্রম্পটে কিছু বদলাতে বা পূরণ করতে হয় না। পেস্ট করলেই কাজ করে।

---

## ০. কীভাবে কাজ করে

- যেকোনো একটা AI কোডিং এজেন্ট ব্যবহার করুন (Claude Code, Antigravity ইত্যাদি)। মডেল বদলাতে হবে না।
- কোড-বেসের ভেতর কিছু **কনটেক্সট ফাইল** থাকবে (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/GAME_DESIGN.md`, `docs/ROADMAP.md`, `docs/STATE.md`)। এজেন্ট প্রতিটা ধাপের শুরুতে এগুলো পড়ে, আর শেষে `STATE.md` আর `ROADMAP.md` আপডেট করে। এতে নতুন সেশনেও এজেন্ট আগের কাজ মনে রাখতে পারে।
- আপনি শুধু ক্রমানুসারে প্রম্পটগুলো পেস্ট করবেন: **BOOTSTRAP** (একবার), তারপর **STEP 0.1 থেকে 5.5**।
- প্রতিটা ধাপের শেষে এজেন্ট নিজে `typecheck`, `build` আর স্ক্রিনশট-সহ স্মোক টেস্ট চালায়, ROADMAP-এ টিক দেয় এবং commit করে। আপনি `npm run dev` চালিয়ে নিজে খেলে দেখবেন।
- কিছু ভেঙে গেলে **Q3 FIX**, দেখতে খারাপ লাগলে **Q1 VISUAL**, ধীর লাগলে **Q2 PERF**, আটকে গেলে **Q4 UNSTUCK**।

### আপনার একবারের সেটআপ (টার্মিনালে)

```bash
node -v
git --version
mkdir hatirjheel-drive
cd hatirjheel-drive
git init
```

তারপর এই ফোল্ডারে আপনার AI এজেন্ট চালু করে **BOOTSTRAP** প্রম্পটটা পেস্ট করুন। আগে যদি রিপো বানিয়ে থাকেন, সেই ফোল্ডারেই চালান। BOOTSTRAP আগের কাজ দেখে নিজেই ROADMAP ঠিক করে নেয়।

---

# ১. BOOTSTRAP (একবার চালাবেন)

````
You are setting up the context files for a new game project. Read the whole prompt, then act.

Project: "Hatirjheel Drive", a browser-based supercar driving game on the Hatirjheel lake loop road in Dhaka, Bangladesh. The developer is new to game development and works entirely through you.

TASKS
1. Inspect the current folder. If a package.json, src/, docs/ or git history already exist, this is an existing project: do not delete or overwrite working code or files. Merge: where a file below already exists, keep its useful content and bring it in line with the content given here.
2. Create every file below with the exact content between the markers "=== FILE: path ===" and "=== END FILE ===". Create folders as needed. Create empty folders src/core, src/render, src/physics, src/vehicle, src/world, src/ui, src/audio, src/debug, tools, assets-src, public/assets, docs/specs, docs/shots, docs/perf, docs/licenses, data/raw, data/processed each with a .gitkeep file.
3. Detect real progress: run `git log --oneline -40`, list src/ recursively two levels deep, and if package.json exists run `npm run typecheck` and `npm run build` (skip if scripts are missing). In docs/ROADMAP.md mark a step [x] only if its code exists and typecheck and build pass; otherwise leave it [ ].
4. Create CLAUDE.md and GEMINI.md, each containing exactly one line: "Read AGENTS.md first and follow it."
5. Commit everything with the message "docs: add project context files". Do not push.
6. Print: the list of files created or merged, the detected progress, and the name of the next step I should run.

=== FILE: AGENTS.md ===
# AGENTS.md — Hatirjheel Drive

Browser supercar driving game on the Hatirjheel lake loop road, Dhaka, Bangladesh. Hobby project that may become commercial later, so everything must be license-clean from day one. The developer is a beginner and works only through the coding agent: you do the work, you test it, you report plainly.

## Read order (every session)
1. AGENTS.md (this file)
2. docs/STATE.md (what exists now, public APIs, gotchas)
3. docs/ROADMAP.md (what is done and what is next)
4. Then grep docs/ARCHITECTURE.md and docs/GAME_DESIGN.md for only the parts you need.
Use grep and targeted line-range reads. Never read whole large files. Never read node_modules except specific typings files when verifying an API.

## Stack (fixed, do not change)
- Vite + TypeScript (strict, noUncheckedIndexedAccess on). Plain TypeScript and DOM for UI. No React, no game engines other than three.
- three (use `import * as THREE from 'three/webgpu'` and `three/tsl`), WebGPURenderer with automatic WebGL2 fallback.
- @dimforge/rapier3d-compat for physics (raycast vehicle controller).
- lil-gui for debug tuning. @fontsource/noto-sans-bengali for Bangla text (OFL).
- Dev tools: typescript, vite, eslint, prettier, playwright (smoke tests), @gltf-transform/core + extensions + functions and meshoptimizer (asset pipeline).
- Do not add other dependencies without a strong reason; if you must, state the reason and the license in docs/STATE.md.

## Target hardware and budgets (hard limits)
Ryzen 5 5600G with Vega integrated graphics, 16 GB RAM, about 4 GB shared VRAM, Windows, Chrome.
- 1080p, 30 to 60 FPS with dynamic resolution scaling (render scale 0.5 to 1.0).
- Draw calls under 2000. GPU memory under 3 GB. Browser tab memory under 2.5 GB.
- At most 2 real shadow-casting or spot lights besides the moon light. Street lamps are emissive meshes plus fake light pools, never real lights.
- LOW preset must reach 50 FPS, MEDIUM 40 FPS.
- Textures KTX2 where possible, meshes meshopt-compressed glTF. Never suggest buying hardware.

## Folder layout
src/core (loop, time, input, config, params, events, game), src/render (renderer, post, materials, environment, camera, loaders, water), src/physics, src/vehicle, src/world (roads, lake, ground, buildings, props, traffic, landmarks, streaming), src/ui (hud, menus), src/audio, src/debug, tools (node scripts: osm, assets, signs, smoke), assets-src (raw downloaded assets, committed with licenses), public/assets (optimized assets used by the game), data/raw (gitignored), data/processed (world.json), docs/specs, docs/shots, docs/perf, docs/licenses.

## Code rules
- One responsibility per file, under 300 lines per file. Split when larger.
- All tunable numbers live in src/core/config.ts. No magic numbers in systems.
- Units: meters, seconds, kilograms, radians internally. +Y up. World origin is the lake centroid. +X east, +Z south (north is negative Z).
- No allocations inside per-frame update functions (reuse Vector3, Quaternion, Matrix4 instances).
- Physics runs at a fixed 60 Hz step with an accumulator. Rendering interpolates between the last two physics states.
- Dispose geometries, materials, textures, and event listeners when removing things.
- Every system implements the System interface from docs/ARCHITECTURE.md and is registered in src/core/game.ts.
- Verify every three and Rapier API against the installed typings (grep node_modules/three/src or node_modules/@dimforge/rapier3d-compat) before you use it. Never invent APIs. If a documented name differs in the installed version, use the installed version and note it in docs/STATE.md under "API notes".
- Comments only where the intent is not obvious. TypeScript strict must pass with no `any` unless justified in a comment.

## Data rules
- OpenStreetMap data only through tools/osm scripts. Generated game data is data/processed/world.json following the schema in docs/ARCHITECTURE.md. Raw data stays out of git.

## License rules (commercial-safe from day one)
- Allowed: CC0, CC-BY 3.0 or 4.0 (credit required), OFL-1.1 (fonts), ODbL-1.0 (OpenStreetMap data, credit "© OpenStreetMap contributors"), MIT/Apache-2.0/BSD code.
- Forbidden: NC, ND, SA assets embedded in the game, ripped game models, Google Maps/Earth/Street View data, brand logos, real car brand names or badges, real shop brand names, anything with no stated license.
- Every file in assets-src and public/assets needs a row in assets.csv (name, file_path, source_url, author, license, license_url, date_downloaded, where_used, modified, notes) and a line in CREDITS.md. Save the license page as a screenshot or text file in docs/licenses when you can.
- Record each AI tool used in CREDITS.md under "AI tools used" with the terms URL and the date checked.

## Asset fallback rule (never stop for assets)
If you cannot fetch an external asset automatically (login needed, network blocked, unclear license), build the procedural fallback described in the step, append a line to docs/ASSETS_TODO.md with the exact page URL and what to download, and continue. Never stop and ask the user to hunt for files.

## Step finish routine (do this at the end of every step)
1. `npm run typecheck` and `npm run build` pass with zero errors. Fix everything.
2. Run `npm run smoke` (exists from step 0.3 onward). Open the new screenshot at docs/shots/latest.png and look at it. Zero console errors allowed. Compare what you see with the step's acceptance criteria. If a browser tool is available, also use it.
3. List each acceptance criterion as PASS or FAIL. Fix every FAIL. If something cannot be verified headlessly (feel, sound), say so in the final report.
4. Update docs/STATE.md (files added, public APIs with signatures, config keys, gotchas, deviations from the step prompt) and tick the step in docs/ROADMAP.md.
5. Make sure every new asset has an assets.csv row and a CREDITS.md line.
6. `git add -A` then commit with the message "step X.Y: title" using the real step number and title. Create the tag if the step says so. Do not push.
7. Final report to the user: at most 10 lines. What works, what the user should check by eye with `npm run dev` (exact keys and what they should see), and any deviation.

## Never
- Never ask the user to fill in placeholders or to run code you can run yourself.
- Never claim something works without running it.
- Never rewrite unrelated files. Never change the stack.
=== END FILE ===

=== FILE: docs/ARCHITECTURE.md ===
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
debug=1 shows stats and GUI. renderer=webgl forces the WebGL2 backend, renderer=webgpu forces WebGPU, default auto. quality=low|medium|high. cam=NAME starts the game with a camera bookmark (names: spawn, free, lake, bridge, skyline, street). nopost=1 disables post-processing. notraffic=1 disables traffic. smoke=1 makes the game ready for headless testing (no pointer lock, fixed seed, no audio).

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
=== END FILE ===

=== FILE: docs/GAME_DESIGN.md ===
# Game design

## Vision
A short, beautiful, free-roam driving experience: a fast supercar on the Hatirjheel loop at night in Dhaka. The feeling matters more than the size: warm sodium and cool LED lamps reflecting on the lake and on wet asphalt, humid haze, a dense lit apartment skyline, hanging wires, Bangla shop signs, rickshaws and CNGs. Hobby project first, portfolio piece second, possible commercial later.

## Visual target (use this for all visual decisions)
Time is fixed: late dusk to night. Horizon glow warm orange fading to deep blue. Soft fog that turns distant buildings into silhouettes with lit windows. Wet road that mirrors lamps as long streaks. Lake near-black with sparkling lamp reflections. Bloom only on emissive lights. Slight vignette. Slightly desaturated concrete, saturated signs and tail lights. No harsh blown-out highlights.

## Controls
Keyboard: W/Up throttle, S/Down brake and reverse, A/D or Left/Right steer, Space handbrake, R reset car upright at the nearest road point, C cycle camera (chase, hood, far chase), Esc pause, F1 debug free camera (debug mode only). Gamepad: right trigger throttle, left trigger brake, left stick steer, A handbrake, Y reset.

## Handling targets (arcade, fun first)
0 to 100 km/h in about 3.5 s. Top speed about 280 km/h (soft limit by drag). Stable at speed with speed-sensitive steering. Handbrake starts a controllable drift. The car self-rights when flipped for more than 2 s. Collisions feel solid, not bouncy.

## Camera
Spring chase camera that follows the velocity direction, FOV 60 at rest to 80 at top speed, light shake with speed and impacts. Look-ahead target. Never goes below ground.

## HUD
Digital speed in km/h, D/R/N indicator, RPM bar, minimap (loop, lake, car arrow), lap timer and best lap, small FPS readout only in debug mode. Bangla and English text. Font: Noto Sans Bengali.

## Dhaka feel checklist
Hanging wire bundles, stained concrete, rooftop water tanks and AC units, shop band at street level with Bangla signboards (fictional shop names only, for example "নিউ মদিনা স্টোর", "ঢাকা ফার্মেসী", "সোনালী ইলেকট্রনিক্স"), green CNG auto-rickshaws, colorful rickshaws, buses, tropical trees, humid haze, distant horns and city ambience.

## Scope
First playable: the loop road, the lake, the edges, fixed night time. Later phases add buildings, traffic, audio, landmarks. No missions, no damage model, no day-night cycle in v1.0.
=== END FILE ===

=== FILE: docs/ROADMAP.md ===
# Roadmap
Mark [x] when done, [~] when in progress.

## Phase 0 Foundation
- [ ] 0.1 Scaffold
- [ ] 0.2 Debug tools and URL params
- [ ] 0.3 Headless smoke test tool

## Phase 1 Driving on flat ground
- [ ] 1.1 Physics world and placeholder car
- [ ] 1.2 Chase camera and HUD
- [ ] 1.3 Handling tuning and test track (tag v0.1)

## Phase 2 Real Hatirjheel layout
- [ ] 2.1 Fetch OpenStreetMap data
- [ ] 2.2 Process data into world.json
- [ ] 2.3 Road meshes, collision, minimap
- [ ] 2.4 Lake, ground, boundaries, camera bookmarks (tag v0.2)

## Phase 3 Night graphics
- [ ] 3.1 Asset pipeline and license checker
- [ ] 3.2 Sky, tone mapping, fog, bloom
- [ ] 3.3 Wet asphalt and lane markings
- [ ] 3.4 Lamps, railings, headlights
- [ ] 3.5 Water shader
- [ ] 3.6 Real supercar model (tag v0.3)

## Phase 4 Dhaka feel
- [ ] 4.1 Building skyline
- [ ] 4.2 Clutter, trees, Bangla signs
- [ ] 4.3 Traffic
- [ ] 4.4 Audio
- [ ] 4.5 Landmarks (tag v0.4)

## Phase 5 Optimize and publish
- [ ] 5.1 Streaming and LOD
- [ ] 5.2 Baked ambient occlusion
- [ ] 5.3 Performance pass
- [ ] 5.4 Menus, settings, credits, lap timer
- [ ] 5.5 Build and publish (tag v1.0)
=== END FILE ===

=== FILE: docs/STATE.md ===
# Project state
Updated by the agent at the end of every step. Keep it short and factual.

## Done so far
(nothing yet)

## File map
(filled in as files are created: path — one-line purpose)

## Public APIs
(signatures of classes and functions other steps depend on)

## Config keys
(list of config sections and the important keys)

## API notes (installed library versions and real names used)
(three version, rapier version, exact class and method names that differed from documentation)

## Gotchas and deviations
(anything a future step must know)
=== END FILE ===

=== FILE: docs/ASSETS_TODO.md ===
# Assets the agent could not fetch automatically
Format: step, asset, exact page URL, what to download, where to put it.
=== END FILE ===

=== FILE: CREDITS.md ===
# Credits

## Map data
© OpenStreetMap contributors. Data available under the Open Database License (ODbL) 1.0: https://www.openstreetmap.org/copyright

## 3D models

## Textures and HDRIs

## Audio

## Fonts
Noto Sans Bengali, SIL Open Font License 1.1.

## Code libraries
three.js (MIT), Rapier (Apache-2.0), lil-gui (MIT), Vite (MIT).

## AI tools used
(name, terms URL, date checked)
=== END FILE ===

=== FILE: assets.csv ===
name,file_path,source_url,author,license,license_url,date_downloaded,where_used,modified,notes
=== END FILE ===

=== FILE: .gitignore ===
node_modules
dist
data/raw
*.blend1
.env
.DS_Store
playwright-report
test-results
=== END FILE ===
````

---

# ২. ফেজ ০ — ফাউন্ডেশন

## STEP 0.1 — স্ক্যাফোল্ড

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Core types", "Game loop", "Config". Implement STEP 0.1: project scaffold. If working scaffold code already exists, reconcile it with this spec instead of rewriting it.

Create the Vite + TypeScript app.
package.json: name hatirjheel-drive, type module, private true. Dependencies: three, @dimforge/rapier3d-compat, lil-gui, @fontsource/noto-sans-bengali. Dev dependencies: typescript, vite, @types/three, eslint, @eslint/js, typescript-eslint, prettier. Scripts: dev (vite), build (tsc --noEmit && vite build), preview (vite preview), typecheck (tsc --noEmit), lint (eslint src tools). Install with npm install.
tsconfig.json: target ES2022, module ESNext, moduleResolution Bundler, strict true, noUncheckedIndexedAccess true, noImplicitOverride true, noUnusedLocals true, skipLibCheck true, lib ES2022 + DOM, types vite/client.
vite.config.ts: base from process.env.VITE_BASE with default "/", build target es2022, sourcemap false, server port 5173, and manualChunks that put three and rapier in a vendor chunk.
index.html: a full-window canvas with id "game", a div id "loading" (dark background, text "লোড হচ্ছে… / Loading…", a thin progress bar), and minimal CSS (margin 0, overflow hidden, black background).

Source files (each under 300 lines):
- src/core/types.ts: GameContext and System exactly as in docs/ARCHITECTURE.md (import the PhysicsWorld type from a stub src/physics/world.ts that exports a placeholder class PhysicsWorld with an init() method for now).
- src/core/events.ts: a tiny typed EventBus (on, off, emit).
- src/core/config.ts: the exported mutable `config` object with sections render (renderScale 1, maxPixelRatio 1, fov 60, near 0.1, far 3000), quality (preset "medium"), physics (fixedStep 1/60, gravity -9.81, maxSubSteps 5), lighting (exposure 1), debug (showStats false). Add `qualityPresets` with low, medium, high (renderScale 0.6/0.8/1.0, shadows false/true/true, post false/true/true) and a function applyQualityPreset(name).
- src/core/loop.ts: fixed-step accumulator loop exactly as in docs/ARCHITECTURE.md (clamp frame time to 0.1 s, max 5 substeps), calling fixedUpdate on systems then update(dt, alpha).
- src/core/game.ts: class Game that builds the GameContext, registers systems, runs init in order, hides the loading div when done, and starts the loop.
- src/render/renderer.ts: createRenderer(canvas) using THREE.WebGPURenderer from three/webgpu (antialias false), await renderer.init(), set pixel ratio to min(devicePixelRatio, config.render.maxPixelRatio) * renderScale handling via setSize, resize handling, and console.log which backend is active (WebGPU or WebGL2). Verify the way to detect the backend in the installed typings.
- src/main.ts: await RAPIER.init(), create the Game, add a TestSceneSystem (src/world/testScene.ts) with a 200 x 200 m ground plane, a gradient-colored background, one directional light, a slowly spinning cube at (0, 1, 0), and a perspective camera at (6, 4, 8) looking at the cube. Catch and display any startup error in the loading div in red.
- eslint.config.js and .prettierrc with sensible strict defaults.

Update docs/STATE.md with installed versions of three, rapier, vite, typescript and any API notes. Complete the Step finish routine in AGENTS.md (the smoke test does not exist yet; verify with a browser tool if you have one, otherwise verify build and typecheck and say so).

Acceptance criteria:
- npm run typecheck and npm run build pass.
- npm run dev serves the app; a spinning cube is visible on a ground plane; the loading screen disappears.
- The console prints the active backend and has no errors.
- The folder layout in AGENTS.md exists.
```

## STEP 0.2 — ডিবাগ টুলস, URL প্যারামিটার, টেস্ট হুক

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "URL parameters", "Test hook", "Config". Implement STEP 0.2: debug tools, URL parameters, test hook.

1. src/core/params.ts: parse window.location.search into a typed UrlParams object with exactly these keys: debug (boolean), renderer ("auto" | "webgl" | "webgpu"), quality ("low" | "medium" | "high" | null), cam (string | null), nopost (boolean), notraffic (boolean), smoke (boolean). Invalid values fall back to defaults. Make createRenderer honor renderer=webgl by forcing the WebGL2 backend (verify the exact option in the installed WebGPURenderer typings, probably forceWebGL). Apply quality param through applyQualityPreset.
2. src/debug/hook.ts: install window.__game as specified in docs/ARCHITECTURE.md "Test hook". Capture window.onerror, unhandledrejection, and console.error into __game.errors. Update __game.stats each frame from renderer.info (drawCalls, triangles, geometries, textures) and an FPS counter. __game.ready becomes true after init plus 30 rendered frames.
3. src/debug/stats.ts: DOM overlay shown only when params.debug is true: FPS average and minimum over the last second, frame ms, draw calls, triangles, geometries, textures, JS heap if performance.memory exists, active backend, quality preset, render scale. Monospace font, top-left, semi-transparent.
4. src/debug/gui.ts: lil-gui panel shown only in debug mode, bound to config sections, with a button "Copy config JSON" that copies JSON.stringify(config) to the clipboard, and a dropdown to change the quality preset live.
5. src/debug/freeCamera.ts: F1 toggles a free-fly camera (WASD move, mouse look with pointer lock on click, Shift = 5x speed, Q/E down/up). Only in debug mode.
6. src/debug/bookmarks.ts: a registry API registerBookmark(name, getPose) where getPose returns {position, target}; built-in bookmarks "spawn" (placeholder: camera at (6,4,8) looking at origin) and "free". Keys F5 to F8 store the current camera pose into localStorage slots 1 to 4 (try/catch around storage), keys 5 to 8 recall them. The cam URL parameter sets the starting bookmark by name. Later steps register bookmarks lake, bridge, skyline, street.
7. src/core/dynamicResolution.ts: a System that lowers config.render.renderScale by 0.1 (minimum 0.5) when the 2-second average FPS is below 40, and raises it by 0.1 (maximum of the preset value) when above 58, with a 2-second cooldown between changes; call renderer.setSize or the equivalent verified API. Disabled when smoke=1.

Wire everything as Systems in src/core/game.ts. Update docs/STATE.md (file map, UrlParams, window.__game shape, bookmark API). Complete the Step finish routine.

Acceptance criteria:
- /?debug=1 shows the stats overlay and GUI; without debug neither appears.
- /?renderer=webgl runs on WebGL2 and window.__game.backend says so.
- /?cam=free starts in the free camera; F1 toggles it in debug mode.
- window.__game.ready turns true and window.__game.errors is empty.
- Typecheck and build pass.
```

## STEP 0.3 — হেডলেস স্মোক টেস্ট

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Test hook" and "URL parameters". Implement STEP 0.3: a headless smoke test so that you can see the game yourself after every step.

Add dev dependency playwright and run `npx playwright install chromium` (on the user's Windows machine this is fine).
Create tools/smoke.mjs (Node ESM) with this behavior:
1. Parse CLI args: --cam=NAME (default spawn), --out=NAME (default same as cam), --quality=low|medium|high (default low), --wait=SECONDS extra settle time (default 3), --width and --height (default 1280 and 720), --port (default 4173), --extra=QUERY (extra query string, default empty).
2. Run `npm run build` once per invocation unless --nobuild is passed. Start `vite preview --port PORT --strictPort` as a child process, wait until http://localhost:PORT responds, and always kill it when done, including on errors.
3. Launch Chromium headless with args --use-angle=swiftshader, --enable-unsafe-swiftshader, --ignore-gpu-blocklist, --enable-webgl. Open http://localhost:PORT/?smoke=1&renderer=webgl&quality=QUALITY&cam=CAM plus the extra query, with the real values substituted.
4. Wait up to 120 s for window.__game.ready === true, then wait the settle time, then take a screenshot to docs/shots/OUT.png and copy it to docs/shots/latest.png.
5. Print one JSON line with backend, stats (drawCalls, triangles, geometries, textures), speedKmh, and errors. Also print page console errors. Exit code 1 if errors is non-empty or the page never became ready.
Note in the script header that FPS from software rendering is meaningless; only draw calls, triangles, errors, and the image matter.
Add npm scripts: smoke (node tools/smoke.mjs) and smoke:all (runs the cams spawn, lake, bridge, skyline, street one after another, skipping a cam that is not registered yet and printing a warning instead of failing).
In src/core/game.ts, when params.smoke is true: disable audio and pointer lock, disable dynamic resolution, and use a fixed random seed config.seed = 12345 (add seed to config; later random code must use a seeded RNG from src/core/rng.ts, so create that file now with a small mulberry32 implementation exporting makeRng(seed)).

Then run `npm run smoke`, open docs/shots/latest.png, and describe in two lines what you see. Update docs/STATE.md (how to run smoke, options) and AGENTS.md is unchanged. Complete the Step finish routine.

Acceptance criteria:
- npm run smoke exits 0, writes docs/shots/spawn.png and docs/shots/latest.png, and prints JSON with an empty errors array.
- The screenshot shows the cube and the ground.
- The dev server is not left running after the script ends.
```

---

# ৩. ফেজ ১ — গাড়ি চালানো (সমতল জায়গায়)

## STEP 1.1 — ফিজিক্স আর প্লেসহোল্ডার গাড়ি

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Physics layout", "Vehicle", "Game loop". Implement STEP 1.1: physics world and a drivable placeholder car.

1. src/physics/world.ts: class PhysicsWorld wrapping a RAPIER.World with gravity (0, config.physics.gravity, 0); methods step(dt), createStaticCuboid(halfExtents, position), createStaticTrimesh(vertices, indices), createDynamicBody(...), remove(...). Ground: a static cuboid of half extents (500, 0.5, 500) with its top at y = -0.05.
2. src/core/input.ts: class InputState with smoothed axes throttle (0..1), brake (0..1), steer (-1..1), handbrake (boolean), and one-shot flags reset, cycleCamera. Keyboard mapping per docs/GAME_DESIGN.md. Smoothing: steer approaches the target at config.input.steerRate = 4 per second and returns at 6; throttle and brake ramp at 6 per second. Keep the keyboard mapping in a table so a gamepad source can be added in step 1.3. Ignore keys when a text input is focused.
3. src/vehicle/carBody.ts and src/vehicle/vehicle.ts: placeholder supercar. Chassis: dynamic rigid body, mass 1400 kg, collider box 4.5 x 1.1 x 2.0 m (length x height x width) plus center of mass lowered by 0.35 m (use additional mass properties or a collider offset; verify the Rapier API). Use Rapier's raycast vehicle controller (verify exact names such as world.createVehicleController, addWheel, setWheelSteering, setWheelEngineForce, setWheelBrake, updateVehicle in the installed typings; record the real names in docs/STATE.md). Four wheels: connection points at x = ±0.85, y = -0.2, z = ±1.4 relative to the chassis, radius 0.35 m, suspension rest length 0.3 m, stiffness 35, max suspension travel 0.25 m, friction slip 3.0 front and 3.2 rear, damping compression 2.4, relaxation 3.0. Wheel raycasts must ignore the chassis collider. Rear-wheel drive: engine force 9000 N total at full throttle, brake force 60 per wheel unit as per the controller's units (tune so the car stops from 100 km/h in about 4 s), max steer angle 0.5 rad reduced linearly to 0.15 rad at 200 km/h. Downforce = config.car.downforce (0.5) * speed squared, applied at the chassis, capped at 6000 N.
4. Visual: THREE.Group with a box body mesh (dark red, placeholder material), a smaller cabin box, and four wheel cylinders. Each frame sync body transform from physics with interpolation using alpha (store previous and current physics transforms), wheel spin from forward speed and wheel radius, wheel steering angle on the front wheels, wheel vertical position from the suspension length reported by the controller.
5. Reset: R puts the car upright at the spawn point (0, 1, 0) facing -Z with zero velocity.
6. Obstacles: 30 static boxes (random sizes 0.5 to 2 m) scattered with the seeded RNG from src/core/rng.ts on the ground between 20 and 150 m from the origin, so collisions can be tested.
7. All car numbers go in config.car. Expose window.__game.car with speedKmh and position each frame.
8. Replace the spinning cube test scene: keep the ground, light, and sky; remove the cube; the camera for now is a simple fixed follow camera 8 m behind and 3 m above the car (the real chase camera comes in step 1.2).

Update docs/STATE.md (Vehicle API, config.car keys, real Rapier names). Complete the Step finish routine. For the smoke test add a debug-only URL parameter autodrive=1 that holds full throttle for 3 seconds so the screenshot shows a moving car and speedKmh above 20; implement it in src/debug/autodrive.ts and mention it in docs/ARCHITECTURE.md under URL parameters.

Acceptance criteria:
- The car is controllable with WASD/arrows; wheels spin and steer; suspension visibly compresses on landing.
- Handbrake locks the rear wheels; R resets.
- Hitting boxes does not tunnel through or explode.
- npm run smoke -- --extra=autodrive=1 shows the car in motion with speedKmh above 20 and no errors.
- Typecheck and build pass.
```

## STEP 1.2 — চেজ ক্যামেরা আর HUD

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/GAME_DESIGN.md for "Camera" and "HUD". Implement STEP 1.2: chase camera and HUD.

1. src/render/chaseCamera.ts: a System that replaces the fixed camera. Modes cycled by C: chase, hood, farChase. Chase mode: desired position = car position - smoothedDirection * 6.5 m + up * 2.2 m, where smoothedDirection is the car's velocity direction blended with its heading (blend weight rises from 0 at 5 km/h to 0.7 at 60 km/h, so drifts look natural and the camera does not spin at rest). Spring-damped position (stiffness 6, damping 2 in a critically-damped formulation), look target = car position + smoothedDirection * 6 + up * 1.0. FOV = lerp(60, 80, clamp(speedKmh / 250)) smoothed at 4 per second. Camera shake: noise-based offset with amplitude 0.01 + 0.0001 * speedKmh meters, plus an impulse of up to 0.15 m that decays in 0.3 s on collisions (collision events from the vehicle system; add an event "carImpact" with strength to the EventBus). Never go below y = 0.5 above the ground height at its position (for now ground is y = 0). Hood mode: camera at the driver's eye (0, 0.75, 0.2 relative to the chassis, forward 1.0 m). FarChase: distance 12 m, height 4.5 m. Camera modes and numbers go in config.camera. Register the camera bookmark "spawn" so it returns the current chase camera pose near the spawn.
2. src/ui/hud.ts: DOM overlay (HTML + CSS in src/ui/hud.css): bottom-right digital speed number in km/h with large font and a small "km/h" label, a D / R / N indicator (D when moving forward or throttling, R when reversing, N when stopped), an RPM bar (fake RPM: 900 + speed-based sawtooth over 6 gears with shift points at 60, 105, 150, 190, 230 km/h, redline 8000), bottom-left an empty minimap box 180 x 180 px with rounded corners (filled in step 2.3), top-right a small FPS readout only in debug mode. Use the Noto Sans Bengali font from @fontsource (import the 400 and 700 weights in src/main.ts). Style: dark translucent panels, warm orange accent #ff8a2a, white text.
3. Gear and RPM logic goes in src/vehicle/drivetrainDisplay.ts so audio can reuse it later (export getGear(speedKmh), getRpm(speedKmh, throttle)).
Update docs/STATE.md (camera modes, HUD API, drivetrainDisplay API, carImpact event). Complete the Step finish routine; in the smoke test use --extra=autodrive=1 and check that the screenshot shows the HUD speed.

Acceptance criteria:
- FOV widens visibly with speed; camera follows smoothly without jitter; C cycles three modes.
- HUD shows speed, gear, RPM; the Bangla font loads (check with a text sample "গতি" in the HUD tooltip or console).
- Typecheck and build pass; the smoke screenshot shows the HUD and the car.
```

## STEP 1.3 — হ্যান্ডলিং টিউনিং আর টেস্ট ট্র্যাক

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/GAME_DESIGN.md for "Handling targets". Implement STEP 1.3: arcade handling, gamepad, and a test track. Tag the commit v0.1 at the end.

1. Handling (src/vehicle/handling.ts, applied inside the vehicle fixedUpdate):
   - Speed-sensitive steering: max steer angle lerps from 0.5 rad at 0 km/h to 0.12 rad at 250 km/h, plus a steering speed that is slower at high speed.
   - Handbrake drift: while the handbrake is held, multiply rear friction slip by 0.45 and apply the rear brake at 40% so the rear steps out; release restores grip over 0.4 s.
   - Stability assist: when not drifting and the absolute yaw rate exceeds the steering-implied yaw rate by more than 0.6 rad/s, apply a counter-yaw torque proportional to the excess (gain config.car.stabilityGain = 2500) so the car does not spin out unexpectedly.
   - Anti-roll: if the roll angular velocity exceeds 2.5 rad/s apply a restoring torque implemented as simple angular damping on the roll axis.
   - Auto-flip: if the car's up vector has dot(up, worldUp) below 0.2 for more than 2 seconds, upright it at its position lifted by 1 m.
   - Soft top speed: drag force = 0.5 * 1.2 * 0.68 * 2.1 * v^2 plus rolling resistance 130 N, tuned so the car tops out near 280 km/h and does 0 to 100 km/h in about 3.5 s (engine force may be a speed-dependent curve stored in config.car.engineCurve as 6 points; tune the numbers by running the car in a headless script src/debug/handlingTest.ts available through /?handlingtest=1 that prints 0-100 time and top speed to the console and to window.__game.handling).
2. Config presets in config.car.presets: "grip" and "drift" (friction and stability numbers); switch via the debug GUI and via URL parameter carpreset=grip|drift (add to params.ts and docs/ARCHITECTURE.md).
3. Gamepad: src/core/gamepad.ts reading navigator.getGamepads each frame: right trigger throttle, left trigger brake, left stick X steer with deadzone 0.12 and a response curve (sign(x) * |x|^1.4), button A (0) handbrake, button Y (3) reset, button RB (5) cycle camera. Merge into InputState (keyboard and gamepad both work).
4. Test track: src/world/testTrack.ts builds a closed loop about 1.5 km long on the flat ground: an oval of radius 150 m by 90 m with two hairpins, as a ribbon road 12 m wide (dark asphalt-colored material), with curbs every 2 m alternating red and white boxes (instanced), cone obstacles (instanced) at 10 positions. Spawn the car on the track. Provide the checkpoint list for a lap timer later (export from the file).
5. Use /?handlingtest=1 to confirm numbers, then adjust config until 0-100 is between 3.2 and 3.9 s and top speed between 260 and 300 km/h.
Update docs/STATE.md (handling API, presets, measured numbers). Complete the Step finish routine, then create the git tag v0.1.

Acceptance criteria:
- Driving feels stable at 200 km/h and the handbrake produces a controllable drift.
- Gamepad works if connected (code path verified by typecheck and a unit-style console check).
- handlingtest prints 0-100 and top speed within the target ranges.
- Typecheck and build pass; smoke screenshot shows the track.
```

---

# ৪. ফেজ ২ — আসল হাতিরঝিল (OSM ডেটা)

## STEP 2.1 — OSM ডেটা ডাউনলোড

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "World data schema". Implement STEP 2.1: fetch OpenStreetMap data for Hatirjheel.

Create tools/osm/fetch.mjs (Node 20, ESM, native fetch, no dependencies) and the npm script "data:fetch".
Stage 1 (find the lake): POST to https://overpass-api.de/api/interpreter with the form field data set to this query:
[out:json][timeout:60];
(
  way["name"~"Hatirjheel|হাতিরঝিল"]["natural"="water"];
  relation["name"~"Hatirjheel|হাতিরঝিল"]["natural"="water"];
  way["name"~"Hatirjheel|হাতিরঝিল"]["water"];
  relation["name"~"Hatirjheel|হাতিরঝিল"]["water"];
);
out bb;
Combine the returned bounds into one box and add a 250 m margin (convert meters to degrees with 1 degree latitude = 110574 m and 1 degree longitude = 111320 * cos(latitude) m). If nothing is found, fall back to south 23.738, west 90.395, north 23.772, east 90.428 and print a warning. Print the final box.
Stage 2 (fetch features): with the box (south, west, north, east as numbers s, w, n, e) send this query built with a JavaScript template literal and bbox `${s},${w},${n},${e}`:
[out:json][timeout:180];
(
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|service|footway|pedestrian|path|cycleway|steps)$"](BBOX);
  way["natural"="water"](BBOX);
  relation["natural"="water"](BBOX);
  way["water"](BBOX);
  way["building"](BBOX);
  way["leisure"~"park|garden|pitch|playground"](BBOX);
  way["landuse"="grass"](BBOX);
  node["highway"="street_lamp"](BBOX);
  node["natural"="tree"](BBOX);
);
out body geom;
(where BBOX is replaced in the code by the actual box string). Use the same endpoint with retries: up to 4 attempts with exponential backoff (5 s, 10 s, 20 s) on HTTP 429, 504, or network errors; also try the mirror https://overpass.kumi.systems/api/interpreter as the last attempt. Send a User-Agent header "hatirjheel-drive/0.1 (hobby game)".
Save the JSON to data/raw/hatirjheel.osm.json (the folder is gitignored) and also save data/raw/bbox.json with the final box and the date. Print counts per feature type: roads (by highway value), water ways, water relations, buildings, lamps, trees, leisure, grass.
Verify that CREDITS.md contains the ODbL notice under "Map data" (add it if missing).
Update docs/STATE.md (how to run data:fetch, the box used). Run the script for real, then complete the Step finish routine (the commit must not include data/raw).

Acceptance criteria:
- npm run data:fetch succeeds and prints non-zero counts for roads, buildings, and water.
- data/raw/hatirjheel.osm.json exists and is not tracked by git.
- Typecheck and build pass.
```

## STEP 2.2 — ডেটা প্রসেস

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "World data schema" and "Coordinate system". Implement STEP 2.2: process the raw OSM data into data/processed/world.json following the schema exactly.

Create tools/osm/process.mjs and npm script "data:process". Pipeline:
1. Read data/raw/hatirjheel.osm.json. Elements with geometry come with a `geometry` array of {lat, lon}; relations have `members` with geometry; assemble multipolygon rings (outer and inner) by joining member ways end to end.
2. Lake selection: collect water polygons (natural=water or water=*). Pick the polygon (outer ring with holes) with the largest area as the main lake; include other water polygons whose area is above 2000 square meters and which lie within 400 m of the main lake. The projection origin (lat0, lon0) is the centroid of the main lake's outer ring. Project every coordinate with x = (lon - lon0) * cos(lat0 in radians) * 111320 and z = -(lat - lat0) * 110574.
3. Roads: drivable highway values (motorway, trunk, primary, secondary, tertiary, unclassified, residential, service and their _link variants) become kind "drivable"; footway, pedestrian, path, cycleway, steps become "walkway". Width: if the lanes tag exists, lanes * 3.5 m; otherwise motorway/trunk 14 m, primary 12 m, secondary 10 m, tertiary 8 m, residential/unclassified 6 m, service 4 m, walkway 3 m. bridge is true when the bridge tag is present and not "no"; layer from the layer tag (default 0, 1 for bridges without a layer). Merge ways that share endpoints and have the same highway, name, oneway, bridge, and layer into continuous polylines (keep topology simple: only merge when exactly two ways meet at a node). Simplify with Douglas-Peucker at 0.5 m tolerance, then resample at 2 m spacing (keep the original endpoints).
4. Loop detection: compute the shore ring of the main lake. A drivable polyline gets loop true if at least 60% of its resampled points are within 120 m of the shore. Collect these into loop.roadIds, sum their lengths into loop.lengthMeters. Choose loop.spawn as the first point of the longest loop polyline with headingRad equal to the direction to the next point, and make sure the spawn is at least 20 m from any building ring by sliding along the polyline if needed.
5. Buildings: footprints as rings with levels from building:levels and height from the height tag (parse "12", "12 m"); both null when absent. Skip buildings smaller than 15 square meters. Remove duplicate points.
6. Lamps and trees as [x,z] points.
7. Write data/processed/world.json (compact) and print a summary: counts, loop length, number of loop polylines, bounding box in meters, and warnings (for example if loop length is under 3000 m or if loop polylines are not connected within 15 m of each other).
8. Write tools/osm/preview.mjs and npm script "data:preview": it renders world.json to data/processed/preview.svg (water blue, buildings grey, drivable roads orange, walkways thin white, loop roads red and thick, spawn as a green dot with an arrow) and then uses Playwright to convert it to docs/shots/preview.png at 1600x1600.
9. Copy world.json to public/data/world.json in the build via a small script step `data:publish` so the game can fetch it at runtime; add public/data/world.json to git (it is derived ODbL data, mention it in CREDITS.md under Map data).
Run data:process, data:preview, data:publish. Open docs/shots/preview.png and judge by eye: Is the red loop continuous around the lake? List any gaps in docs/STATE.md under "Gotchas" and, if gaps are smaller than 40 m, bridge them in process.mjs by joining the two nearest loop endpoints with a straight polyline of the same width. Report the loop length.
Complete the Step finish routine.

Acceptance criteria:
- world.json validates against the schema (write tools/osm/validate.mjs that checks it and run it as part of data:process).
- preview.png shows a recognizable Hatirjheel with a continuous red loop; loop length is printed.
- Typecheck and build pass.
```

## STEP 2.3 — রোড মেশ, কলিশন, মিনিম্যাপ

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "World data schema", "Chunks", "Physics layout". Implement STEP 2.3: road meshes, collision, spawn, minimap.

1. src/world/worldData.ts: load /data/world.json with fetch (respect Vite's BASE_URL), validate the essential fields, and export types matching the schema.
2. src/world/roadGeometry.ts (pure functions, unit-style testable): buildRibbon(points, width, options) returning positions, normals, uvs, indices for a ribbon along a polyline. Smooth the polyline with a centripetal Catmull-Rom at 1 m spacing. At each point compute the left normal in the XZ plane; use a miter join with a limit of 2.0 times the half width to avoid spikes at tight corners. UVs: u across (0 to 1), v along the road in meters divided by 4 (so a texture tiles every 4 m). Camber: the outer 15% of width on each side lowers by 0.06 m. Elevation: ground roads at y = 0.02. For polylines with bridge true: along the bridge run of length L, height(s) = layer * 6 * smoothstep(0, 40, s) * smoothstep(0, 40, L - s); if L is under 80 m scale the height by L / 80. Keep the slope under 8%: if layer*6 would exceed 0.08 * (L/2), clamp the height to 0.08 * (L/2).
3. Curbs: for loop roads add a raised strip (0.12 m high, 0.25 m wide) along both edges as separate geometry merged into the same chunk mesh with its own material group.
4. src/world/roads.ts: a System that builds all drivable and walkway road meshes, grouped by 250 m chunk (see docs/ARCHITECTURE.md), merged into one mesh per chunk per material (road, curb, walkway). Use simple placeholder materials for now (dark grey road, light grey curb, mid grey walkway; walkways at y = 0.2 with width from the data). Intersections: for every node where 3 or more drivable polylines meet, add a filled disc of radius equal to the largest incident half-width + 1 m at y = 0.02.
5. Physics: for each chunk one fixed trimesh collider built from the same positions and indices (weld duplicate vertices within 1 cm). Walkways and curbs also collide. Verify the Rapier trimesh creation call and the flags in typings.
6. Spawn: place the car at loop.spawn (x, 1, z) facing headingRad, using the vehicle reset code; the reset key R uses the nearest loop road point to the car instead of the fixed spawn: export nearestLoopPoint(x, z) returning {x, y, z, headingRad}.
7. Remove the test track from the default scene (keep it behind /?testtrack=1 added to params.ts). Ground: a large plane at y = -0.05 sized to the world bounds from world.json plus 300 m margin, placeholder green-grey color. The ground collider matches.
8. Minimap in src/ui/minimap.ts: a 2D canvas inside the HUD minimap box (180 x 180), drawing once into an offscreen canvas at 1024 x 1024 the lakes (dark blue), roads (grey, loop in orange), then each frame drawing a window of 450 m around the car rotated so the car heading points up, with a small white triangle for the car. Redraw cost must stay low (drawImage from the offscreen canvas with a transform).
9. Register camera bookmarks (src/debug/bookmarks.ts API): "lake" at a loop point 25% along the loop, 12 m above the road, looking across the lake; "bridge" at the first bridge on the loop (or the loop point at 40% if none), 8 m above, looking along the road; "street" at the loop point 75% along, 1.4 m high, looking along the road. (Bookmark "skyline" is added in step 4.1.)
Update docs/STATE.md (road APIs, chunk keys, nearestLoopPoint). Complete the Step finish routine and run `npm run smoke:all`, viewing each screenshot.

Acceptance criteria:
- The car spawns on the real Hatirjheel loop road facing along it; driving on the road is smooth with no jolts at chunk borders.
- Bridges ramp up and down; no slope above 8%.
- The minimap shows the lake, loop, and the car arrow.
- Smoke screenshots for spawn, lake, bridge, street show roads (grey meshes) with no errors.
- Typecheck and build pass.
```

## STEP 2.4 — লেক, মাটি, সীমানা (tag v0.2)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Chunks", "Physics layout". Implement STEP 2.4: lake, ground, walkways, boundaries, respawn. Tag the commit v0.2 at the end.

1. src/world/lake.ts: triangulate each lake polygon with its holes using THREE.ShapeUtils.triangulateShape (or earcut that three bundles; verify) at y = -1.2. Use a placeholder dark teal MeshStandardMaterial for now (the real water shader is step 3.5). Compute and store for each lake vertex a distance-to-shore attribute "shoreDist" (meters to the nearest ring edge, capped at 30) for the future shader; subdivide the lake mesh with a coarse grid inside if triangles are huge (max triangle edge 40 m) so the attribute is smooth.
2. Embankment: along each lake outer ring, build a sloped strip from the shore at y = 0 going down to y = -1.2 over a horizontal distance of 4 m, using a grass-brown placeholder material. If a road is within 3 m of the shore skip the strip there. Add a trimesh collider so the car can drive down into the lake if it wants.
3. Ground: replace the flat plane by a ground mesh that is cut where lakes are (use a big rectangle shape with the lake outers as holes, triangulated) so that the lake is not hidden below. Ground y = -0.05. Collider: keep the large cuboid but also add a trimesh for the area around lakes so the car does not drive on an invisible floor over water: instead of the big cuboid use trimesh colliders from the same ground geometry, split by chunk.
4. Boundaries: invisible thick wall colliders around the world bounds (bounds from world.json plus 150 m margin), 20 m high.
5. Respawn: src/vehicle/respawn.ts: if the car's y is below -1.0 (in water) or outside the bounds, start a 1 s fade-out (a black overlay div in the HUD with a CSS transition), place the car at the nearest loop point with zero velocity (use nearestLoopPoint from step 2.3), then fade in. Also respawn when the car is flipped and stopped for more than 5 s.
6. Walkways already exist from 2.3; make sure they have colliders and sit at y = 0.2 and ramp down 0.2 m at their ends (small 1 m slopes).
7. Make sure `npm run smoke:all` now has all of spawn, lake, bridge, street (skyline is added later). View the screenshots and fix anything obviously wrong (gaps, floating geometry, z-fighting: use a polygonOffset on road materials if needed).
Update docs/STATE.md. Complete the Step finish routine, then create the git tag v0.2.

Acceptance criteria:
- The lake and banks are visible; the lake is not covered by the ground.
- Driving into the lake triggers fade-out and respawn on the road within 2 seconds (write a debug hook /?lakeTest=1 that teleports the car into the lake to verify in the smoke test and check window.__game.car.position afterwards).
- No console errors; typecheck and build pass.
```

---

# ৫. ফেজ ৩ — রাতের গ্রাফিক্স

## STEP 3.1 — অ্যাসেট পাইপলাইন আর লাইসেন্স চেকার

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Asset pipeline". Implement STEP 3.1: asset pipeline and license checker.

1. Add dev dependencies @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer, sharp (for texture resizing), and (as a normal dependency, loaded lazily) nothing else.
2. tools/assets/optimize.mjs, npm script "assets:optimize": for every .glb in assets-src (recursively) except those whose folder contains a file named .skip, write an optimized .glb at the same relative path under public/assets. Pipeline: dedup, prune, weld, optional simplify when a sidecar JSON next to the model (same name plus .opt.json) contains {"simplifyRatio": 0.5}, resample, meshopt compression (EXT_meshopt_compression using MeshoptEncoder), and texture resize with a maximum edge of 2048 for any file under a folder named hero or car and 1024 otherwise. KTX2 conversion: detect the `toktx` binary with `toktx --version`; if present, convert color textures with ETC1S and normal maps with UASTC; if absent, print a clear warning "toktx not found: keeping resized WebP/PNG textures" and keep resized textures (convert to WebP via sharp). Document in docs/STATE.md how the user can install KTX-Software on Windows later, but do not block on it.
3. tools/assets/check-licenses.mjs, npm script "assets:check": read assets.csv (handle quoted commas), then walk assets-src and public/assets (ignore .gitkeep and .opt.json). Fail with exit code 1 if any asset file has no matching row (match by file_path suffix), or if the license column is not one of CC0, CC-BY-4.0, CC-BY-3.0, OFL-1.1, ODbL-1.0, MIT, Apache-2.0. Print a readable table of problems. Wire it as "prebuild": "npm run assets:check".
4. src/render/loaders.ts: export loadGLTF(url) using GLTFLoader with MeshoptDecoder and KTX2Loader (set the transcoder path to /basis/ and copy the basis transcoder files from node_modules/three/examples/jsm/libs/basis into public/basis with a small script "assets:basis" run in postinstall), a Map cache, a progress callback API onProgress(loaded, total) shared with the loading screen (update the loading bar width in index.html's #loading), and disposeCached(). Also export loadTexture(url) for KTX2 or standard images with the right color space argument.
5. Add public/data/world.json to assets.csv with license ODbL-1.0 (derived from OpenStreetMap) so the checker passes, and add the Noto Sans Bengali font entry (OFL-1.1) with the source URL https://fonts.google.com/noto/specimen/Noto+Sans+Bengali.
Test: temporarily create a dummy file public/assets/test.txt without an assets.csv row, confirm `npm run build` fails with a clear message, then remove the file and confirm the build passes.
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- npm run build fails when an asset has no license row and passes after removal.
- loadGLTF compiles and is typed; basis files are in public/basis.
- Typecheck and build pass.
```

## STEP 3.2 — আকাশ, টোনম্যাপিং, কুয়াশা, ব্লুম

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/GAME_DESIGN.md for "Visual target" and docs/ARCHITECTURE.md for "Rendering pipeline". Implement STEP 3.2: the night mood.

1. Environment asset: using the Poly Haven API (https://api.polyhaven.com/assets?t=hdris&c=night and https://api.polyhaven.com/assets?t=hdris&c=urban to list candidates, and https://api.polyhaven.com/files/ASSET_ID for download links where ASSET_ID is the id of the HDRI you choose) pick one CC0 night or late-dusk urban HDRI with warm city lights, download its 1k .hdr file with a terminal download into assets-src/env/, add rows to assets.csv and lines to CREDITS.md (author from the API's authors field, license CC0, license URL https://polyhaven.com/license), and save the asset page text into docs/licenses/. HDR files are not processed by the glTF pipeline; copy it to public/assets/env/ and make sure check-licenses covers it. If the download fails: fallback to a procedural environment (a PMREM from the gradient sky below), append to docs/ASSETS_TODO.md, and continue.
2. src/render/environment.ts: load the HDR with RGBELoader (equirectangular mapping), set scene.environment from it with config.lighting.environmentIntensity (default 0.6; verify the property name in the installed three version, e.g. scene.environmentIntensity). The visible background is NOT the HDRI: it is a sky dome with a TSL gradient (zenith #05070f, mid #0b1630, horizon #ff8a3d at elevation 0 to 8 degrees, with a smooth falloff) plus faint procedural stars above 25 degrees elevation (hash noise, intensity 0.4). Put numbers in config.lighting.
3. Moonlight: one DirectionalLight, color #8fb2ff, intensity 0.35, from azimuth 215 degrees elevation 35 degrees; shadows only when config.quality allows: shadow map 1024, covering a 150 m box around the car (move the light target with the car, snap to texel grid to avoid shimmer), bias tuned to avoid acne.
4. Tone mapping: AgX with config.lighting.exposure 0.9 (toggle ACES with config.lighting.toneMapping). Color space output sRGB.
5. Fog: exponential height fog in the horizon glow color #3b2a38 at base density 0.0016, falling off with height (scale height 60 m). Verify the TSL fog API in the installed typings (fog nodes) and use it; if height fog is not feasible, use exponential squared fog and note that in docs/STATE.md.
6. Post-processing with the node pipeline of the installed three version (verify class names such as PostProcessing or RenderPipeline, pass, bloom from three/addons/tsl/display, fxaa): scene pass, bloom (threshold 0.9, strength 0.9, radius 0.6; only strong emissives cross the threshold), FXAA, vignette (strength 0.35), subtle color grade (lift shadows toward blue by 4%, warm highlights by 3%). On quality LOW use no post-processing at all (render directly) and no shadows. nopost=1 URL param also disables it.
7. Radial speed blur above 150 km/h (strength rising to 0.3 at 280 km/h) as an extra node, MEDIUM and HIGH only; if it is too complex in the installed version skip it and note it in docs/STATE.md.
8. Pre-compile: call renderer.compileAsync(scene, camera) during loading before setting window.__game.ready.
Run `npm run smoke:all` and view all screenshots. Then run the Visual review routine: list the 3 biggest visual problems against docs/GAME_DESIGN.md "Visual target", fix them by changing config numbers, re-shoot the lake and spawn views, and note the final numbers in docs/STATE.md.
Complete the Step finish routine.

Acceptance criteria:
- The scene reads as night with a warm orange horizon glow and light haze; no pure-black or blown-out areas.
- Bloom is visible only on bright emissives (none exist yet, so verify the code path with a test emissive sphere you remove afterwards).
- LOW disables post and shadows; typecheck and build pass; no console errors.
```

## STEP 3.3 — ভেজা অ্যাসফল্ট আর লেন মার্কিং

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Implement STEP 3.3: road materials.

1. Textures: download a CC0 asphalt PBR set at 1k (color, normal GL, roughness, ambient occlusion) and a CC0 paving-tile set and a CC0 concrete set for curbs. Preferred source: Poly Haven (API https://api.polyhaven.com/files/ASSET_ID with ASSET_ID chosen by listing https://api.polyhaven.com/assets?t=textures&c=floor , search for names containing asphalt, road, pavement, or concrete); alternative: ambientCG (https://ambientcg.com, CC0, search terms Asphalt, PavingStones, Concrete). Save to assets-src/textures/asphalt, paving, concrete; pack roughness into the green channel and AO into the red channel (ORM style, blue = 0) using sharp into one *_orm.png per set; convert to KTX2 if toktx exists, else keep WebP; log every file in assets.csv and CREDITS.md with the source URL, author, license CC0, and date. If downloads fail, fallback: procedural noise textures generated at startup with a canvas (dark grey noise for asphalt) and a line in docs/ASSETS_TODO.md.
2. src/render/materials/roadMaterial.ts: a TSL node material (MeshStandardNodeMaterial or the installed equivalent): base color from the asphalt texture tiled in meters (the road UV v is meters / 4 from step 2.3; repeat u by width / 4), normal map, roughness from ORM. Wetness: a global config.lighting.wetness (default 0.7, range 0 to 1) and puddle mask from low-frequency noise (use world XZ position scaled by 0.05 and a TSL noise function or a small noise texture); final roughness = mix(texRoughness, 0.08, wetness * puddleMask * 0.8 + wetness * 0.2), albedo darkened by up to 25% where wet, add clearcoat-like boost if supported. Expose wetness in the debug GUI.
3. Lane markings: src/world/laneMarkings.ts generates thin ribbons (0.15 m wide, y = road + 0.005, with polygonOffset to avoid z-fighting) from the lane count: for roads with 2 or more lanes per direction draw white dashed lines (3 m dash, 6 m gap) between lanes; centre line yellow solid for two-way roads that are 10 m or wider and have a median marker; edge lines white solid 0.4 m inside both edges. For roads with an unknown lane count use width / 3.5 rounded. Markings use an emissive-free material with slightly reflective roughness 0.4 and are merged per chunk.
4. Curbs: concrete material with alternating faded red-and-white paint in 1.5 m segments (use UV v along the curb and a TSL step function); darker where wet.
5. Walkways: paving tiles tiled by 0.6 m, slightly lighter, wet roughness reduced by half.
6. Replace the placeholder materials in roads.ts with these and keep the chunk merge.
Run `npm run smoke:all`, view the screenshots, and tune wetness so lamp reflections (arriving in 3.4) will read well: roads should be dark with clear sky-colored reflections on puddles.
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Roads show texture, lane markings, and visibly varying wet patches; markings do not flicker (check two screenshots from different cameras).
- Wetness slider changes the look live in debug mode.
- Typecheck and build pass; every texture file has an assets.csv row (assets:check passes).
```

## STEP 3.4 — ল্যাম্প, রেলিং, হেডলাইট

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Chunks". Implement STEP 3.4: lamps, railings, bollards, headlights, tail lights.

1. Lamp model: try to download a CC0 or CC-BY street lamp model (sources: Poly Pizza https://poly.pizza search "street lamp", Kenney https://kenney.nl, Quaternius https://quaternius.com, Poly Haven models). If one is found and under 3000 triangles, put it in assets-src/props/lamp.glb and run assets:optimize; log license data. Otherwise (or on failure) build a procedural lamp: pole (cylinder 0.08 m radius, 8 m tall), curved arm (6 segments), lamp head (box 0.9 x 0.12 x 0.35 m) with an emissive underside plane; note ASSETS_TODO if you fell back.
2. src/world/props.ts: instanced placement with InstancedMesh per prop type, per chunk (so culling works): 
   - Street lamps: use OSM lamp nodes within 200 m of the loop; additionally place one lamp every 30 m on both sides of loop roads at a lateral offset of (width / 2 + 0.8 m), skipping spots within 12 m of an existing lamp. Orient the arm toward the road. Lamp head emissive color: warm sodium #ffb347 with intensity 6 on drivable roads, cool LED #cfe6ff intensity 5 on walkway lamps (spacing 25 m, offset 1.5 m). The emissive strength must exceed the bloom threshold from step 3.2.
   - Railings: continuous instanced segments (2 m long, 1 m high; a simple bar-and-post geometry of about 60 triangles) along lake-side edges of loop roads and on both sides of bridges, aligned to the road tangent at a lateral offset of width / 2 + 0.3 m; stop within 8 m of road junctions. Add box colliders only for bridge railings.
   - Bollards: every 8 m on walkway edges, simple cylinders.
3. Fake light pools: one instanced quad per drivable lamp, 14 m wide, laid on the road at y = road + 0.01, additive blending, a soft radial falloff texture generated procedurally in a canvas (exp(-r^2 * 4)), color matching the lamp, opacity 0.35, depthWrite false, polygonOffset so they sit above lane markings; modulated lightly by wetness (brighter when wet).
4. Headlights: two THREE.SpotLight on the car (angle 0.5 rad, penumbra 0.6, distance 70 m, intensity 60, warm white #fff1d6), with targets 20 m ahead; shadows off for LOW and MEDIUM, on for HIGH with a 512 map. Emissive headlight lenses on the car body (placeholder mesh until 3.6). Tail lights: two small emissive red boxes at the rear, intensity 1.5 normally and 4 when braking (input.brake above 0.1), plus a white reverse light when moving backwards. Toggle headlights with H (default on).
5. Performance: log the instance counts and draw calls in docs/STATE.md after the step; draw calls must stay under 400 at the spawn view.
6. Clean up: dispose logic for chunk props; assets.csv entries for any downloaded model.
Run `npm run smoke:all` and view the screenshots. Fix issues you see (lamps floating, rotated wrong, pools too bright).
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Rows of glowing lamps on both sides of the loop; light pools on the road; headlights light the road ahead; tail lights brighten when braking.
- Railings along the lake edge and bridges.
- Draw calls under 400 at spawn; no console errors; typecheck and build pass.
```

## STEP 3.5 — পানির শেডার

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/GAME_DESIGN.md for "Visual target". Implement STEP 3.5: the lake water shader.

1. src/render/water.ts: a TSL node material for the lake mesh from step 2.4:
   - Normals: two procedural scrolling normal fields generated in the shader from layered noise (or from a small tileable noise normal texture generated at startup in a canvas), scales 0.08 and 0.21 per meter, scroll directions (1, 0.3) and (-0.6, 1), speeds 0.03 and 0.05, strength 0.25 and 0.15, summed. Water is mostly flat (no vertex waves).
   - Color: deep color #04121a blended with a shallow tint #0a2a33 by shoreDist (shoreDist attribute from step 2.4, fading over the first 6 m).
   - Fresnel: F = 0.02 + 0.98 * (1 - dot(N, V))^5, reflection color from the environment map sampled along the reflected vector (use the scene.environment through the material's standard environment lighting by setting roughness 0.05 and metalness 0 and letting PBR handle it; if explicit sampling is simpler in the installed API, do that), plus a sky-gradient fallback for the upper hemisphere.
   - Lamp reflections: because lamps are emissive meshes (not lights), fake long vertical reflection streaks: for each lamp within 150 m of the camera that is near the lake (limit 64, taken from the lamp positions already loaded), add a stretched additive highlight in the water shader using world-position distance in a narrow strip perpendicular to the viewing direction, intensity modulated by the normal perturbation so it shimmers. Implement as an instanced additive quad layer just above the water (y = -1.19), one quad per near-lake lamp, 2 m wide and 12 m long oriented along the camera-to-lamp direction in the XZ plane, color matching the lamp, opacity 0.45 modulated by a shimmering noise in a TSL node. Update orientations per frame cheaply only for visible quads.
   - Optional planar reflection: only if the installed three version provides a WebGPU-compatible reflector node (verify the typings of ReflectorNode or similar); then enable it only for quality HIGH at half resolution. Otherwise skip it and write that in docs/STATE.md.
   - Shore foam: a thin bright line where shoreDist is under 0.4 m with a noise mask, opacity 0.25.
2. Fountains: two simple fountains at the closest points of the lake shore to the loop 10% and 60% marks: instanced thin cylinders (radius 0.06, height 6 m) in a ring of 12 with an animated emissive vertical gradient (TSL, scroll along y), plus a base ring. No particles. These are placeholders for later.
3. Water appears the same in LOW but without the lamp streaks beyond 24 lamps and without foam.
4. Add water parameters to config.water and the debug GUI.
Run `npm run smoke -- --cam=lake` and `--cam=bridge`; view the screenshots and fix the biggest problems (too bright, too flat, streaks misaligned).
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- The lake looks dark with glimmering lamp reflections and soft Fresnel reflections of the sky; no z-fighting with the embankment.
- Fountains visible; no console errors; typecheck and build pass; draw calls increase by less than 30.
```

## STEP 3.6 — আসল সুপারকার (tag v0.3)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Vehicle" and "Asset pipeline". Implement STEP 3.6: replace the placeholder with a real supercar. Tag the commit v0.3 at the end.

1. Find the car model: search for a free generic sports car or supercar model with a license of CC0 or CC-BY, with NO real brand logos or names visible, under 100,000 triangles, ideally with separate wheel meshes. Sources in order: Poly Pizza (https://poly.pizza), Quaternius (https://quaternius.com), Kenney (https://kenney.nl), Poly Haven models, then Sketchfab only if a direct download is possible without login (usually not). Download into assets-src/car/. Save the license page text to docs/licenses/car.txt. Add the assets.csv row (modified = y if you edit it) and the CREDITS.md line (title, author, source URL, license). If you cannot download any suitable model automatically, build the procedural fallback described below, add the exact search page URLs to docs/ASSETS_TODO.md, and continue.
2. Model preparation (tools/assets/inspectCar.mjs): use gltf-transform to print the node tree, triangle count, and find wheel nodes. If the wheels are not separate nodes or names do not match, write the exact steps needed in docs/ASSETS_TODO.md referring to the Blender prompt B1 in the guide (the user will run it), and meanwhile use the car with wheel fallback meshes: hide any wheel meshes inside the body is not possible, so in this case keep the model's body as it is and render four separate procedural wheels (cylinder with tire and rim materials) positioned at the physics wheel positions; set config.car.useModelWheels = false.
3. src/vehicle/carVisual.ts: load via loadGLTF, normalize scale so the car length is 4.5 m (compute the bounding box), center it so that the origin sits at the chassis center, rotate so that the front points to the car's forward axis, detect wheel nodes by name patterns from config.car.wheelNodePatterns (default ["wheel_fl","wheel_fr","wheel_rl","wheel_rr","Wheel.FL","wheel_front_left", ...]); expose offsets for manual alignment in config.car.visualOffset and the debug GUI. Replace the placeholder visual and keep the same sync code.
4. Car paint material: a MeshPhysicalNodeMaterial (or the installed equivalent) with color from a palette in config.car.palette (default deep red #8a0f1a), metalness 0.6, roughness 0.28, clearcoat 1.0, clearcoatRoughness 0.04, plus a subtle metallic-flake normal perturbation from high-frequency noise (strength 0.05); apply to materials in the model whose names contain "body" or "paint", or if names are unhelpful to the largest mesh. Glass: dark tint #0a1015, roughness 0.05, no transmission, environment reflections only. Tires: black rubber roughness 0.9. Rims: metal. Headlight lens meshes: emissive warm white; tail light meshes: emissive red, tied to the tail light states from step 3.4 (if the model has no separate lens meshes keep the small emissive boxes from 3.4).
5. Run the asset pipeline on the model; the optimized file goes to public/assets/car/car.glb. Keep the collider as a compound of 2 boxes (lower body and cabin).
6. Optional palette switching: keys 1 to 4 do not conflict with camera bookmarks, so use the debug GUI only for now (the pause menu comes in 5.4).
Run `npm run smoke:all`, add a smoke shot with the camera in far chase and view it. Fix alignment issues (wheels not matching physics wheel positions, car facing the wrong way, scale).
Update docs/STATE.md. Complete the Step finish routine, then create the git tag v0.3.

Procedural fallback (only if no model is available): body from an extruded side-profile Shape (length 4.5 m, height 1.1 m, width 1.95 m with beveled edges), a cabin from a tapered box with glass material, front splitter and rear wing boxes, wheels as cylinders with rim details, headlight and tail light emissive meshes.

Acceptance criteria:
- A real-looking car body with glossy paint and reflections drives on the loop with wheels aligned to the physics.
- Triangles under 100,000; no brand logos; license recorded; assets:check passes.
- Typecheck and build pass; no console errors.
```

---

# ৬. ফেজ ৪ — ঢাকার অনুভূতি

## STEP 4.1 — বিল্ডিং স্কাইলাইন

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "World data schema", "Chunks". Implement STEP 4.1: the building skyline.

1. Textures: download two CC0 textures (1k) for facade concrete and plaster with stains (Poly Haven or ambientCG search terms: ConcreteStained, Plaster, Concrete, DirtyConcrete); pack roughness and AO into ORM; log in assets.csv and CREDITS.md. Fallback: procedural noise.
2. src/world/buildingGeometry.ts: extrude each footprint ring (from world.buildings) to a height in meters: height field if present; else levels * 3.2; else a seeded random number of floors between 6 and 12 using makeRng(config.seed + building.id) so the result is stable between loads; buildings within 150 m of the lake get +2 floors on average for a denser skyline; clamp heights between 6 m and 60 m. Build walls with UV u along the perimeter in meters / 3.2 (floor width) and v = height / 3.2 (floors), roof as a triangulated flat polygon with a 0.3 m parapet. Skip degenerate rings and remove collinear points. Footprints with more than 80 vertices are simplified.
3. Facade material (src/render/materials/facadeMaterial.ts, TSL): base color from the concrete texture tinted per building by a vertex color (hash of building id gives a slight hue and brightness variation, colors from a palette: off-white, faded yellow, pale green, grey-blue, ochre), a procedural window grid computed from the UVs (window opening 60% of the cell, frame darker), windows emissive at night: per-window deterministic hash from (building id, floor, column): 55% lit, warm #ffcf8a 60% / cool #cfe3ff 25% / orange #ff9a4a 15%, intensity 1.6 for bloom; unlit windows are dark glass with a slight reflective roughness 0.15. Ground-floor band (first 4 m): darker, no window grid, replaced by a shop-front pattern: emissive colored rectangles (chosen from a palette of 6 saturated colors, intensity 1.2) with 1.5 to 3 m widths separated by dark pillars. The Bangla signboards in step 4.2 attach to this band.
4. Rooftop details: instanced rooftop water tanks (cylinders 1.2 m radius, 1.6 m high with a lid, colors black or grey-blue) and AC boxes (0.8 x 0.6 x 0.6 m) placed with the seeded RNG, 1 to 3 per building, only on roofs larger than 60 square meters.
5. Chunking: merge all buildings of a 250 m chunk into one mesh (one draw call per chunk, one for rooftop instances). Register geometry in the chunk system from 2.3 so disposal works.
6. Collision: box colliders (oriented bounding box of the footprint, from the minimum-area rectangle) only for buildings with any vertex within 15 m of a drivable road.
7. Register the camera bookmark "skyline": a low camera at the loop point 50% along, 3 m high, looking across the lake toward the densest cluster of buildings.
8. Performance: report triangles and draw calls in docs/STATE.md; draw calls under 800 and triangles under 1.5 million at the worst camera. If over, simplify rings more or cull tiny buildings.
Run `npm run smoke:all`; view the screenshots; fix the top visual problems (window glow too strong or too weak, walls too bright, buildings too uniform).
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- A dense lit skyline around the lake with varied building colors and heights; windows glow without overexposing.
- Collisions with nearby buildings work; no console errors; typecheck and build pass; budgets respected.
```

## STEP 4.2 — ঢাকার ছোটখাটো জিনিস, গাছ, বাংলা সাইন

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Implement STEP 4.2: Dhaka clutter, trees, Bangla signs.

1. Tree models: download 2 or 3 CC0 or CC-BY low-poly tree and palm models (Quaternius nature packs, Kenney nature kit, Poly Pizza search "palm tree", "tree"), under 2500 triangles each, into assets-src/props/trees; optimize; log license data. Fallback: procedural trees (trunk cylinder plus 3 stacked icospheres for crown, palm: curved trunk and 8 fronds), noting ASSETS_TODO.
2. src/world/trees.ts: instanced trees per chunk at the OSM tree nodes (world.trees) plus generated trees along walkways every 10 m with the seeded RNG (random scale 0.8 to 1.4, rotation, slight tint) and bushes on embankments; skip positions on roads, within 3 m of road edges, or inside lakes. Use a billboard impostor (a pre-rendered quad generated at startup by rendering the tree to a small render target, or a simple cross-quad) for distance over 150 m, and hide beyond 450 m. Wind sway: small vertex displacement in a TSL node (amplitude 0.05 m, frequency 0.8).
3. Wires: src/world/wires.ts: place utility poles (instanced boxes 0.25 x 7 x 0.25 m) every 40 m along roads outside the loop's immediate shoreline (on the building side), connect adjacent poles with 3 to 5 sagging catenary curves (sag 0.4 m per 40 m span, small random vertical offsets of 0.15 m between wires), as thin tube geometry (radius 0.015 m, 4 radial segments), merged per chunk into one dark mesh with slight roughness. Add random thicker "bundle" tubes (radius 0.04 m) crossing streets at 10 randomly chosen intersections.
4. Street furniture: benches (instanced boxes, 1.6 m) and dustbins on walkways every 40 m, bus-stop shelters at four locations along the loop.
5. Bangla signboards: tools/signs/make-atlas.mjs (using Playwright to render an HTML page with a canvas, so that Bengali text shaping is handled by the browser with the font from @fontsource/noto-sans-bengali) creates a 2048 x 2048 atlas PNG at public/assets/signs/atlas.png with 32 signs (each 512 x 128), plus a JSON file with UV rectangles. Use 32 fictional shop names mixing Bangla and English, for example: "নিউ মদিনা স্টোর", "ঢাকা ফার্মেসী", "সোনালী ইলেকট্রনিক্স", "আল-আমিন হোটেল", "রহমান টেইলার্স", "মা ডেন্টাল কেয়ার", "তাজ মোবাইল সেন্টার", "বিসমিল্লাহ বেকারী", "Star Cafe", "City Opticals", "Green Book Corner", "Nova Tailors" and 20 more of your own invention. Backgrounds are saturated colors with white or yellow text and a thin border. No real brand names or logos. Place the signs as emissive quads (instanced, intensity 1.2) on the shop band of buildings from step 4.1 facing the street, 2 to 4 per building facade that is within 60 m of a drivable road, at heights 3 to 4 m. Record the font license (OFL-1.1) in CREDITS.md; the atlas itself is original content.
6. Humid haze particles: a cheap layer of floating soft dust sprites near the lake (instanced additive quads, 300 total within 60 m of the camera, slow drift) on MEDIUM and HIGH only.
Run `npm run smoke:all`, view screenshots, tune the density to hit the performance budget (draw calls under 1000 at the worst view).
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Trees line the walkways; wires hang between poles; Bangla signs are readable up close (check the street camera screenshot and zoom with a closer test cam via --extra=cam override if needed).
- No console errors; typecheck and build pass; assets:check passes.
```

## STEP 4.3 — ট্রাফিক

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "World data schema" and "Physics layout". Implement STEP 4.3: ambient traffic.

1. src/world/laneGraph.ts: from the drivable roads in world.json (all drivable polylines, not just the loop) build a lane graph: for each polyline create one lane for each direction (two-way roads get two lanes offset by +- width / 4; oneway roads one lane following the polyline direction; wide roads with 4 or more lanes get two lanes per direction). Lane points are the resampled polyline points offset laterally; include elevation from the bridge profile of step 2.3. Connect lane ends to the lanes starting within 8 m at the same node (successor list); lanes with no successors loop back by teleporting to a lane start within 40 m or reversing direction is not allowed: instead mark them as dead ends and agents despawn there.
2. Vehicle types (src/world/trafficTypes.ts): rickshaw (speed 8 to 14 km/h, 0.9 x 1.6 m, colorful), CNG auto-rickshaw (speed 20 to 35 km/h, green #1f7a3a with black top, 1.4 x 2.6 m), bus (speed 25 to 45 km/h, 2.5 x 10 m, colors red/blue/yellow bands), private car (speed 30 to 60 km/h, 1.8 x 4.3 m, random solid colors), motorbike (speed 30 to 60 km/h, 0.7 x 2 m). Models: procedural low-poly meshes under 1500 triangles each (box-based bodies with emissive headlights and tail lights), one InstancedMesh per type with 40 instances max (cap config.traffic.maxPerType, total cap config.traffic.maxAgents: LOW 25, MEDIUM 60, HIGH 100). notraffic=1 disables everything.
3. src/world/traffic.ts (System): agents hold laneId, distance along lane, speed, targetSpeed, lateral wobble phase. Update only agents within 400 m of the player; spawn new agents on random lanes 150 to 400 m from the player and not in the player's field of view cone when possible; despawn beyond 450 m. Following behavior (IDM-like): acceleration = a * (1 - (v/v0)^4 - (s*/gap)^2) with a = 1.5 m/s2, desired time headway 1.4 s, minimum gap 2.5 m, where gap is the distance to the next agent on the same lane or to the player's car when it is within 4 m laterally ahead on the same lane. At lane ends choose the successor randomly. Rickshaws get lateral wobble +-0.35 m with a 4 s period. The speed of every type is multiplied by a seeded random factor 0.85 to 1.15.
4. Physics: agents within 60 m of the player get a kinematic body with a box collider moved each fixed step; the player's car can bump them. If hit with relative speed above 10 km/h the agent stops for 3 seconds and is pushed slightly (apply the car's impulse by treating the kinematic body as position-driven; keep it simple: stop and ignore pushing). Emit the event "carImpact" from step 1.2 for camera shake.
5. Honks: when the player's car comes within 8 m behind an agent or at 12 m closing speed above 40 km/h, the agent emits a honk event "honk" with its position (audio in step 4.4), rate limited to one per agent per 6 seconds and 3 global per second.
6. Lights: instanced emissive headlights and tail lights only; no real lights.
7. Draw calls: one per type plus lights; confirm in docs/STATE.md.
Run `npm run smoke:all` with the street and spawn cams, view screenshots (agents should be visible), and run the smoke test with --extra=notraffic=1 to compare draw calls.
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Rickshaws, CNGs, buses, cars, and motorbikes drive along the roads at varied speeds, keep distance from each other, and despawn/respawn around the player.
- Bumping into one does not break physics; no console errors; typecheck and build pass; frame cost small (report agent update ms in docs/STATE.md).
```

## STEP 4.4 — অডিও

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "System". Implement STEP 4.4: audio.

1. Sound assets: try to fetch CC0 sounds (engine loops at idle, mid and high RPM; tire screech; collision thump; wind; city night ambience; crickets; horns). Preferred sources: OpenGameArt (https://opengameart.org with the CC0 filter), Kenney audio packs (https://kenney.nl/assets, CC0). Freesound needs a login, so skip it unless a direct preview download works. Download into assets-src/audio, convert to OGG or MP3 if needed using ffmpeg if available (else keep the format), log every file in assets.csv and CREDITS.md. FALLBACK (use it for anything not downloaded, and make the system work with zero files): synthesize all sounds with the Web Audio API in code: engine = two detuned sawtooth oscillators plus a filtered noise layer and a low-pass filter, pitch from RPM; screech = band-passed noise; thump = short noise burst with exponential decay; wind = filtered noise whose gain follows speed; city ambience = low-pass filtered noise at low gain plus occasional far horn tones (sine pair, 2 detuned notes, 0.4 s) and crickets (high-frequency amplitude-modulated sine bursts).
2. src/audio/audioSystem.ts (System): creates the AudioContext on the first user input (keydown, pointerdown, or gamepad button) and resumes it; disabled when params.smoke is true. Master, sfx, and ambience volumes in config.audio with defaults 0.8, 0.9, 0.5.
3. Engine: use getGear and getRpm from src/vehicle/drivetrainDisplay.ts. Crossfade the idle, mid, and high loops by RPM (if samples) or drive the synth oscillator frequency = 40 + rpm * 0.06 Hz, with filter cutoff rising with throttle. Throttle lift gives a short turbo whoosh/blow-off (noise burst 0.35 s) when throttle drops from above 0.8 to below 0.2 at speed above 60 km/h. Gear changes produce a brief RPM drop (smoothed) so shifts are audible.
4. Tire screech: gain proportional to the lateral slip amount of the rear wheels (derive from the lateral velocity relative to the car's heading; start above 3 m/s sideways), pitch rises slightly with speed.
5. Collisions: listen to the "carImpact" event; thump volume scales with strength.
6. Wind: gain = clamp((speedKmh - 40) / 200), low-pass cutoff rising with speed.
7. Ambient: city ambience loop always at low gain; crickets louder near the lake (distance to the shore under 40 m); distant horns triggered randomly every 8 to 20 s with panning left or right.
8. Traffic horns: on the "honk" event from step 4.3 play a short horn at the agent's position using a PannerNode (HRTF off for performance, distanceModel inverse, refDistance 10, maxDistance 150); update the listener from the camera each frame; limit to 3 simultaneous horns.
9. Mute with M; volumes appear in the debug GUI.
Since audio cannot be heard headlessly, add a unit-style check in src/debug/audioTest.ts reachable via /?audiotest=1 that logs created nodes count and sets window.__game.audio = { ready: true, engineFreq: number } so the smoke test can confirm the graph builds without errors (run it with --extra=audiotest=1; note that smoke=1 disables audio, so audiotest=1 must override that for this check).
Update docs/STATE.md. Complete the Step finish routine and in your final report say clearly that the sound quality must be checked by the user with headphones, and tell them to press any key to start audio.

Acceptance criteria:
- Engine pitch follows speed with audible gear shifts; screech on drifting; thump on collisions; ambience present; M mutes.
- Works with zero downloaded files (synth fallback).
- No console errors; typecheck and build pass; assets:check passes.
```

## STEP 4.5 — ল্যান্ডমার্ক (tag v0.4)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Chunks". Implement STEP 4.5: landmarks. Tag the commit v0.4 at the end.

1. src/world/landmarks.ts (System): loads a JSON placement file public/data/landmarks.json with entries { id, model (path under public/assets/landmarks or null for procedural), type ("bridge" | "amphitheatre" | "gate" | "other"), position [x,y,z], rotationY (radians), scale, hideRoadBetween (optional object with roadId and from/to distance in meters along the road to hide the procedural ribbon) }. If a model file exists it is loaded with loadGLTF and placed; otherwise the procedural fallback for the type is used.
2. Procedural bridge (default for each bridge=true loop segment from world.json, unless a custom model replaces it): deck is already the road ribbon; add two arched steel side beams (arch height 6 m at the middle, cross-section 0.5 x 0.5 m, tube geometry over a parabola along the bridge run, with vertical hangers every 6 m as thin cylinders), a concrete underside slab 0.8 m thick, and a recessed LED strip under the deck edges: emissive strip with a slowly color-cycling TSL hue (period 20 s, saturation 0.8, intensity 2.5), which also lights the water via the fake reflection quads of step 3.5 (register these LED positions as extra light sources for the water streaks). Add piers every 25 m going down to the lake bottom (cylinders, only where the bridge is over water).
3. Procedural amphitheatre: a stepped semicircle (8 steps, 0.4 m high, 0.8 m deep, radius 18 m) on land near the lake shore at the loop's 60% mark, concrete material, with warm emissive step-edge strips and a small stage platform; pick a spot with at least 25 m free of roads and buildings (search the shore ring), fall back to any free spot within 120 m. Add colliders (stairs as box steps).
4. Gate/entrance arch: two arch markers at the start/finish of the lap (used by the lap timer in 5.4): two pylons 3 m wide, 9 m high, 14 m apart spanning the road at loop.spawn, with an emissive top bar and a banner quad reading "হাতিরঝিল" (render with canvas texture and the Bangla font).
5. Debug "landmark placer": in debug mode, a GUI folder lists landmarks; selecting one lets the user move (x, y, z) and rotate (y) it by number inputs and arrows keys while in free camera, with a button that copies the updated JSON of all landmarks to the clipboard.
6. Make sure bridges' railings from 3.4 do not intersect the new arches (railings lower than 1 m, arches start outside the road edge).
7. Verify with `npm run smoke:all` (add the "bridge" cam looking at the arches). View screenshots and fix problems.
Update docs/STATE.md (landmarks.json schema, how to add a custom model after making one in Blender). Complete the Step finish routine, then create the git tag v0.4.

Acceptance criteria:
- Bridges have arches with color-cycling underlights; an amphitheatre sits near the shore; the start gate exists.
- Custom models can replace procedural ones by adding a file and a JSON line.
- No console errors; typecheck and build pass.
```

---

# ৭. ফেজ ৫ — অপ্টিমাইজ আর পাবলিশ

## STEP 5.1 — স্ট্রিমিং আর LOD

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/ARCHITECTURE.md for "Chunks". Implement STEP 5.1: chunk streaming and level of detail.

1. src/world/streaming.ts (System): refactor so that every world system (roads, lake embankment, buildings, props, trees, wires, signs, lane markings, landmarks) builds its content per chunk through a shared interface ChunkBuilder { name, build(chunkKey, worldData): ChunkContent | null } where ChunkContent holds meshes, instanced ranges, colliders, and a dispose(). The streaming system keeps a Map of loaded chunks. Load radius (distance from the player to the chunk center) config.world.loadRadius: LOW 350, MEDIUM 450, HIGH 600; unload at radius + 100 (hysteresis). Build at most one chunk-part per frame with a time budget of 4 ms (measure with performance.now; queue the rest). Always load the 9 chunks around the player synchronously during the loading screen.
2. Pre-bucket world data into chunk buckets at startup (roads, buildings, lamps, trees by chunk key) to avoid scanning everything.
3. Distance LOD: buildings beyond 400 m switch to a cheaper material (no per-window noise, flat emissive window texture lookup) via material swap on the chunk mesh; props (railings, bollards, benches) hidden beyond 150 m; trees become impostors beyond 150 m and hidden beyond 450 m; traffic simulation unchanged. Hide chunk lane markings beyond 250 m.
4. Fog end distance matches the load radius: ensure the fog density yields at least 95% fog at the load radius so that pop-in is invisible; adjust the height-fog density automatically from config.world.loadRadius.
5. Physics colliders per chunk are created/destroyed with the chunk and removed from the Rapier world properly (remove colliders and bodies, free trimesh memory).
6. Debug: stats overlay lists loaded chunk count and the number of queued chunk builds; add a debug test /?streamtest=1 that teleports the car along the loop at 300 km/h for 60 seconds and logs max build ms per frame and max queue length into window.__game.stream; the smoke tool prints it when present (update tools/smoke.mjs to read window.__game.stream if defined).
Run `npm run smoke:all` plus `npm run smoke -- --extra=streamtest=1 --wait=30`; confirm there are no holes in the world at the lake and bridge views.
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Chunks load and unload as the car drives; memory stays flat over a full loop (log JS heap start and end in streamtest).
- No visible gaps; per-frame build time stays under 4 ms (report max).
- No console errors; typecheck and build pass.
```

## STEP 5.2 — বেকড অ্যাম্বিয়েন্ট অক্লুশন

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Implement STEP 5.2: baked ambient occlusion as vertex colors, and light probes.

1. tools/world/bakeAO.mjs (Node, no GPU needed) and npm script "data:bakeao": for each chunk, take the building wall and roof triangles and road ribbon vertices; for every building vertex cast 8 hemisphere rays (cosine-weighted, seeded) against the chunk's own buildings plus the immediate neighbor chunks' buildings (bounding-volume grid acceleration with 10 m cells) up to 25 m distance, and store AO = 1 - (hits / rays) clamped to 0.35..1.0. For road ribbon vertices cast rays up to 20 m against buildings and railings. Write results into public/data/ao.bin (Float32 or Uint8 normalized, with an index JSON listing chunk key, kind, and vertex count) so the runtime does not recompute. Total runtime of the baking script should be under 3 minutes; if not, reduce rays or vertex sampling by sampling every second vertex and interpolating.
2. Runtime: the building and road builders read ao.bin when present and multiply the AO into vertex colors (buildings) or a vertex attribute used by the road material (aoVertex multiplies the base color by 0.6 + 0.4 * ao). If ao.bin is missing the builders use 1.0 (no crash).
3. Light probe zones: tools/world/bakeProbes.mjs computes, per 50 m cell, the lamp density (lamps within 40 m) and writes public/data/probes.json mapping cells to an environmentIntensity multiplier between 0.6 and 1.4; the runtime samples this at the camera position (bilinear) and multiplies config.lighting.environmentIntensity smoothly (lerp 2 per second), so dense lamp areas feel brighter and quiet areas darker.
4. Both bake outputs are tracked in git (they are derived data; add them to CREDITS.md under Map data as derived ODbL data, and to assets.csv with license ODbL-1.0).
5. Before and after: take smoke screenshots for the lake, skyline, and street cams with ao.bin temporarily moved away and with it present; view them and describe the difference in docs/STATE.md.
Complete the Step finish routine.

Acceptance criteria:
- Buildings darken in corners and at their bases; roads darken near walls; no banding or black artifacts.
- The game runs without ao.bin and probes.json (graceful fallback).
- npm run data:bakeao finishes; typecheck and build pass; assets:check passes.
```

## STEP 5.3 — পারফরম্যান্স পাস

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Implement STEP 5.3: performance pass for the Ryzen 5 5600G iGPU.

1. Measure: since headless software rendering FPS is meaningless, use these proxies: draw calls, triangles, texture memory, geometry memory, JS heap, and CPU frame time (JS update ms measured with performance.now around systems). Add per-system update timing to the stats overlay (a table of the 8 slowest systems, average ms) and to window.__game.stats.systems. Add a debug flag /?profile=1 that records 600 frames and prints average and p95 of CPU ms per system and per frame into window.__game.profile. Update tools/smoke.mjs to print profile when present.
2. Write docs/perf/baseline.md with measurements for quality LOW, MEDIUM, HIGH at the cams spawn, lake, skyline, street, bridge: draw calls, triangles, textures count, texture memory estimate (sum of width*height*4*1.33 bytes), geometry memory, JS heap, CPU ms.
3. Budgets from AGENTS.md: draw calls under 2000 (target under 900 on LOW), VRAM estimate under 3 GB (target under 1.5 GB on LOW), CPU frame under 6 ms on LOW at the worst camera in software mode as a relative indicator. Find the top 5 offenders from the data, and fix them in this order of preference: merge more static meshes per chunk; share and reduce the number of materials; cut shadow map sizes and distances; lower bloom resolution (half on MEDIUM, quarter on LOW or disabled); remove per-frame allocations (search with grep for "new THREE.Vector3(" inside update functions and fix each); pool traffic objects; texture downscaling (2048 to 1024 for non-hero textures on LOW via a quality switch); lower the pixel ratio cap to 1 on LOW; cull lamps' fake light pools beyond 120 m.
4. Quality presets finalization (config.qualityPresets): LOW = render scale 0.6 (dynamic down to 0.5), no post, no shadows, no planar reflection, traffic 25, load radius 350, lamp streak max 24, trees density 0.5; MEDIUM = scale 0.8, bloom half-res, moon shadow 1024, traffic 60, load radius 450; HIGH = scale 1.0, full bloom, shadows 2048 with headlight shadows, traffic 100, load radius 600. Choose the default preset automatically: if the renderer backend is WebGL2 or the GPU string includes "Vega" or "Intel" default to LOW, otherwise MEDIUM; the user can change it in settings.
5. Memory leak check: in streamtest mode (step 5.1) record JS heap and renderer.info.memory every 10 s; heap growth over 60 s must stay under 10%.
6. Write docs/perf/final.md with the same table after the fixes and the list of what changed.
7. At the end, tell the user exactly how to measure real FPS on their machine: open http://localhost:5173/?debug=1&quality=low in Chrome, drive for one minute, read the FPS panel; and what to report back to you if it is below 50 FPS on LOW (the number from the panel and the draw calls).
Complete the Step finish routine.

Acceptance criteria:
- docs/perf/baseline.md and docs/perf/final.md exist; draw calls and CPU ms improved or already within budget.
- Defaults pick LOW on integrated graphics.
- No console errors; typecheck and build pass.
```

## STEP 5.4 — মেনু, সেটিংস, ক্রেডিট, ল্যাপ টাইমার

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md, and grep docs/GAME_DESIGN.md for "HUD" and "Controls". Implement STEP 5.4: menus, settings, credits, lap timer.

1. src/ui/menus.ts and src/ui/menus.css: DOM screens:
   - Title screen over a slowly orbiting camera around the lake (cam from a bookmark path) with the title "হাতিরঝিল ড্রাইভ" large and "Hatirjheel Drive" below, buttons Play, Settings, Credits, plus the version string from package.json. Pressing Play hides the menu, locks nothing, and starts the car control. In smoke mode the title screen is skipped.
   - Settings: quality preset (Low, Medium, High), render scale slider 0.5 to 1.0, wetness slider, traffic density (0 to 100%), volume sliders (master, sfx, ambience), language toggle BN / EN, camera mode default, key bindings display (read-only table), and a button "Reset to defaults". Persist settings in localStorage with try/catch and load them at startup (the URL params still override).
   - Pause (Esc): Resume, Restart lap, Reset car, Car color (6 swatches from config.car.palette applying live to the paint material), Settings, Quit to title.
   - Credits screen: generated at build time from CREDITS.md and assets.csv: add a Vite plugin or a prebuild script tools/credits/build-credits.mjs that writes public/data/credits.json (sections and entries) and the menu renders it as a scrollable list; the first line is always "© OpenStreetMap contributors, data available under the ODbL". Include a line "Not affiliated with any real brand" and the project license.
   - Loading screen: progress bar bound to loaders and chunk builds; a rotating tip every 4 s in Bangla and English, for example "হ্যান্ডব্রেক চেপে ড্রিফট করুন" / "Hold Space to drift", "C চেপে ক্যামেরা বদলান" / "Press C to change camera", "R চেপে গাড়ি রিসেট করুন" / "Press R to reset the car".
2. Language: src/ui/i18n.ts with two dictionaries (bn, en) for all UI strings; default language bn when navigator.language starts with "bn", else en; all HUD and menu strings go through t("key").
3. Lap timer: src/world/lapTimer.ts: checkpoints every 150 m along the loop (derive from loop polylines in world.json order) plus the start/finish gate from step 4.5; the car must pass checkpoints in order (within 12 m laterally of the checkpoint line); crossing the gate completes a lap if all checkpoints were taken. HUD shows current lap time, last lap, best lap (localStorage per quality-independent key "best-lap-ms"), and a small checkpoint indicator; show a toast "নতুন সেরা সময়! / New best lap!" when beaten. Wrong-way detection: if the car moves against the loop direction for more than 3 s show "ভুল পথ / Wrong way" in red.
4. Gamepad navigation of menus (D-pad and A/B) is optional; keyboard (arrows, Enter, Esc) must work.
5. Accessibility: font sizes at least 16 px in menus; contrast ratio at least 4.5; focus outlines.
6. Smoke test additions: add /?menutest=1 which opens the pause menu and the credits screen programmatically, so screenshots can be taken: update tools/smoke.mjs to accept --extra=menutest=1.
Run the smoke tests for the menus (title, pause, settings, credits) and view the screenshots; fix layout problems at 1280x720 and at 1920x1080 (use --width and --height).
Update docs/STATE.md. Complete the Step finish routine.

Acceptance criteria:
- Title, settings, pause, credits, and loading screens work and look consistent with the game's style; Bangla text renders properly.
- Lap timer counts laps and saves the best time; wrong-way warning works.
- Settings persist; no console errors; typecheck and build pass.
```

## STEP 5.5 — বিল্ড আর পাবলিশ (tag v1.0)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Implement STEP 5.5: production build and publishing. Tag the commit v1.0 at the end.

1. Production build: confirm vite.config.ts uses VITE_BASE for GitHub Pages (base "/hatirjheel-drive/" in the workflow, "/" locally), vendor chunk for three and rapier, hashed assets, no sourcemaps, and `build.chunkSizeWarningLimit` 1500. Run `npm run build` and report the size of dist and the largest files. If dist exceeds 150 MB investigate (textures, audio, world data); aim for under 80 MB.
2. GitHub Actions: create .github/workflows/deploy.yml: on push to main and on manual dispatch; steps: checkout, setup-node 20 with npm cache, npm ci, npm run typecheck, npm run assets:check, npm run build with VITE_BASE=/hatirjheel-drive/, upload-pages-artifact from dist, deploy-pages; with the required permissions (pages write, id-token write) and a concurrency group. Playwright browsers are not needed in CI (do not run smoke there).
3. itch.io package: tools/package-itch.mjs and npm script "package:itch": runs a build with VITE_BASE=./, then zips dist into release/hatirjheel-drive-v1.0.zip with index.html at the zip root (use the `archiver` dev dependency or Node's built-in tools; add archiver if needed and record its license MIT in docs/STATE.md). Print the zip size.
4. README.md: title, one screenshot (copy docs/shots/lake.png to docs/readme/lake.png and use it), short description in English and Bangla, controls table, how to run (npm install, npm run dev), quality settings explanation and the recommended settings for integrated graphics, how data was made (OpenStreetMap, ODbL, scripts in tools/), how to rebuild the data (npm run data:fetch, data:process, data:publish, data:bakeao), credits link, code license MIT (create the LICENSE file with the MIT text and the year 2026), a note that map data is ODbL and that the game is not affiliated with any brand, and the browser requirements (current Chrome or Edge; WebGPU recommended, WebGL2 fallback).
5. Data licensing folder: create data-published/README.md and data-published/LICENSE-ODbL.txt explaining that public/data/world.json, ao.bin and probes.json are derived from OpenStreetMap and are under the ODbL 1.0 with the link https://opendatacommons.org/licenses/odbl/1-0/, and that the code license does not cover them.
6. Final audit (write docs/FINAL_AUDIT.md): run `npm run assets:check`; list every asset with its license from assets.csv; confirm no NC, ND, or SA licenses; confirm CREDITS.md lists all; confirm no brand logos or real brand names exist in the code or assets (grep for common brand names such as Ferrari, Lamborghini, Toyota, BMW, Mercedes, Porsche, Pepsi, Coca, Grameenphone, Robi, Banglalink in src and public and fix any hits); list items in docs/ASSETS_TODO.md still open; confirm AI tools used are recorded in CREDITS.md with terms URLs; add the line "This is not legal advice; read each license text before commercial release."
7. Run the final `npm run smoke:all`, view screenshots, and fix anything broken. Run the complete Step finish routine, create the git tag v1.0, and in the final report give the user the exact commands to create a GitHub repository named hatirjheel-drive and push (git remote add origin with their username left for them to type in the GitHub web instructions, git branch -M main, git push -u origin main --tags), and how to enable GitHub Pages with the Actions source in the repository settings.

Acceptance criteria:
- npm run build and npm run package:itch succeed; the zip plays when unzipped and served by any static server (verify with `npx serve` or vite preview from the unzipped folder through the smoke tool).
- The workflow file is valid YAML; README, LICENSE, and the audit exist; no brand names in the code.
- Tag v1.0 exists.
```

---

# ৮. সাহায্যকারী প্রম্পট (যখন দরকার)

## Q1 — VISUAL (দেখতে খারাপ লাগলে)

```
Read AGENTS.md, docs/STATE.md, and grep docs/GAME_DESIGN.md for "Visual target". Run `npm run smoke:all` and view every screenshot in docs/shots. Judge them against the Visual target: lighting and color balance, lamp glow and bloom, wet road reflections, water look, building window glow and variety, haze and depth, scale and composition, anything floating, flickering, or misaligned. List the top 5 problems in priority order, each with a concrete fix (file, config key, old value, new value). Apply only the top 3 fixes, re-shoot the same cameras, view the new screenshots, and tell me in 5 lines what changed and whether it improved. Record the new values in docs/STATE.md and commit with the message "visual: tune top 3 issues".
```

## Q2 — PERF (ধীর লাগলে)

```
Read AGENTS.md and docs/STATE.md. Run `npm run smoke -- --cam=skyline --extra=profile=1 --wait=12` and the same for the cams lake and street (profile output exists after step 5.3; before that use the stats in the JSON line). Compare draw calls, triangles, texture memory, and per-system CPU time with the budgets in AGENTS.md. Find the top 3 offenders, fix them with the smallest safe changes (merge meshes, share materials, cut resolution or distances, remove per-frame allocations), re-measure, and write docs/perf/latest.md with before and after numbers. Then tell me the exact real-FPS test I should do in Chrome on my machine with ?debug=1&quality=low and what numbers to send back. Commit with the message "perf: reduce top offenders".
```

## Q3 — FIX (কিছু ভেঙে গেলে)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Something is broken in the game. Diagnose it yourself without asking me anything: run `npm run typecheck`, `npm run build`, `npm run lint`, then `npm run smoke:all`; read all console errors and warnings, view the screenshots in docs/shots, and check git status and the latest commit for what changed. Find the root cause (not the symptom), explain it in two lines, fix it with the smallest change, rerun everything, and confirm that errors are gone and screenshots look right. If the root cause is a wrong library API name, grep node_modules typings and use the real one, and record it in docs/STATE.md under "API notes". Commit with the message "fix: " followed by a short description of the root cause.
```

## Q4 — UNSTUCK (একই সমস্যা বারবার হলে)

```
Read AGENTS.md, docs/STATE.md, docs/ROADMAP.md. Previous attempts to fix the current problem failed. Stop patching. Run `git log --oneline -15` and `git diff HEAD~3 --stat`, read only the hunks relevant to the failing area, run the typecheck, build, and smoke tests, and write down in docs/specs/unstuck.md: (1) what the code is supposed to do, (2) what it actually does with evidence from logs or screenshots, (3) three possible root causes ranked by likelihood with a quick test for each. Run the quick tests in order, stop at the first confirmed cause, fix it, rerun all checks, and report in 5 lines. Commit with the message "unstuck: " followed by the cause.
```

## Q5 — ASSETS (যে অ্যাসেট ডাউনলোড হয়নি)

```
Read AGENTS.md and docs/ASSETS_TODO.md. For every open item, try again to fetch the asset automatically (terminal download, official API, or a browser tool if you have one). Allowed licenses only: CC0, CC-BY 3.0 or 4.0, OFL-1.1. Reject anything with NC, ND, SA, unclear terms, or brand logos. For each fetched asset: put the raw file in assets-src, add the assets.csv row and CREDITS.md line, save the license page text to docs/licenses, run `npm run assets:optimize` and `npm run assets:check`, wire it into the game replacing the procedural fallback where the step documented one, run `npm run smoke:all`, and remove the item from docs/ASSETS_TODO.md. For items you still cannot fetch, rewrite the entry with the exact URL and the one action I need to do by hand. Commit with the message "assets: fetch pending assets". Finish with a table of what was fetched and what is still open.
```

## Q6 — RESUME (নতুন চ্যাট বা সেশনে ফিরে এলে)

```
Read AGENTS.md, docs/STATE.md, and docs/ROADMAP.md. Run `git status` and `git log --oneline -5`. If there are uncommitted changes, summarize them in 3 lines and tell me whether they look like finished work or half-done work (run typecheck and build to decide). Then tell me in 5 lines: what is done, what step is next and its title, any known problems from docs/STATE.md, and the exact prompt name from the guide I should paste next. Do not start coding.
```

---

# ৯. Blender প্রম্পট (আপনার নিজের মডেলের জন্য, ঐচ্ছিক)

## B1 — গাড়ির লোগো সরানো ও চাকা আলাদা করা

```
I am a Blender beginner (Blender 4.x, Windows). Teach me step by step, one step per message, and wait for my "done" or a screenshot before the next one. Goal: take the free sports car model that is in assets-src/car on my computer (a .glb or .blend file), remove any brand badges and logos from it, make sure the four wheels are separate objects named wheel_fl, wheel_fr, wheel_rl, wheel_rr with their origins at the wheel centers, apply all transforms, keep the car facing forward in the glTF convention, and export it as a .glb with +Y up and modifiers applied, no cameras and no lights, to assets-src/car/car_clean.glb. Give exact menu paths and shortcut keys. Start with step 1 only.
```
এই কাজের পরে কোড-এজেন্টকে Q5 চালান। অথবা বলুন: "assets-src/car/car_clean.glb তৈরি হয়েছে। STEP 3.6-এর নিয়মে এটাই ব্যবহার করো, assets:optimize আর smoke:all চালিয়ে দেখো।"

## B2 — হাতিরঝিল-ধাঁচের ব্রিজ মডেল

```
I am a Blender beginner (Blender 4.x, Windows). Teach me step by step, one step per message, and wait for my "done" or a screenshot before the next one. Goal: model a curved road bridge in the style of the bridges over Hatirjheel lake in Dhaka: a deck 12 m wide and 90 m long with a gentle curve, two arched steel side beams, railings, and a recessed LED strip channel under the deck. Constraints: real-world meters, fewer than 15,000 triangles, two materials (one named concrete, one named led_emissive), clean UVs using Smart UV Project, apply all transforms, origin at the start of the deck center line, ambient occlusion baked into one 1024 texture. Finish with the exact glTF export settings (GLB, +Y up, apply modifiers, no cameras or lights) and tell me to save it as assets-src/landmarks/bridge_01.glb. Start with step 1 only.
```
এর পরে কোড-এজেন্টকে বলুন: "assets-src/landmarks/bridge_01.glb তৈরি হয়েছে। এটা optimize করে public/data/landmarks.json-এ প্রথম লুপ ব্রিজের জায়গায় বসাও, এর license assets.csv আর CREDITS.md-এ লেখো (author: আমি, license: CC0, modified: n), আর smoke:all চালিয়ে দেখো।"

---

# ১০. ক্রম এক নজরে

```
BOOTSTRAP → 0.1 → 0.2 → 0.3 → 1.1 → 1.2 → 1.3 (v0.1)
→ 2.1 → 2.2 → 2.3 → 2.4 (v0.2)
→ 3.1 → 3.2 → 3.3 → 3.4 → 3.5 → 3.6 (v0.3)
→ 4.1 → 4.2 → 4.3 → 4.4 → 4.5 (v0.4)
→ 5.1 → 5.2 → 5.3 → 5.4 → 5.5 (v1.0)
```
প্রতিটা ধাপের শেষে এজেন্ট যা বলবে (কী দেখবেন, কোন কী চাপবেন) সেটা নিজে `npm run dev` চালিয়ে মিলিয়ে নিন। ঠিক মনে না হলে পরের ধাপে না গিয়ে Q1, Q2 বা Q3 চালান।

*এটা আইনি পরামর্শ নয়। কমার্শিয়াল রিলিজের আগে প্রতিটা লাইসেন্সের মূল টেক্সট পড়ে নেবেন।*
