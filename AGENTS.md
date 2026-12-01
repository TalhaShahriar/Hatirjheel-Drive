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
