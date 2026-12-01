# AGENTS.md — rules for ALL coding agents

Project: **hatirjheel-drive** — a browser supercar driving game set on the Hatirjheel lake loop road in Dhaka, Bangladesh, at dusk/night.
Workflow: Claude Code writes specs (`docs/specs/<ID>.md`) and reviews. The executor (Antigravity / Gemini) implements them. Step briefs live in `docs/PROMPTS.md`.

## 1. Stack
- Vite + TypeScript (`strict: true`).
- `three` with **WebGPURenderer** and automatic WebGL2 fallback. Import from `'three/webgpu'` and `'three/tsl'`. Do not mix in the classic `'three'` WebGLRenderer entry point.
- Physics: `@dimforge/rapier3d-compat` (call `await RAPIER.init()` before use).
- No React (or other UI framework) in the game runtime. Write UI in plain TS + DOM.
- Debug UI: `lil-gui`.

## 2. Target hardware and budgets
Target machine: Ryzen 5 5600G iGPU (Vega 7), 16 GB RAM, ~4 GB shared VRAM.

| Budget | Limit |
|---|---|
| Resolution / FPS | 1080p, 30–60 FPS, with dynamic resolution scaling |
| Draw calls | < 2000 |
| VRAM | < 3 GB |
| Tab memory | < 2.5 GB |
| Shadow-casting / real spot lights | max 2, besides the sun/moon |
| Textures | KTX2 only |
| Meshes | meshopt-compressed glTF only |

Every spec must state its impact on these budgets.

## 3. Folder layout
```
src/core      loop, time, input, config
src/render    renderer, post, materials, env
src/physics
src/vehicle
src/world     roads, lake, buildings, props, streaming
src/ui
src/audio
src/debug
tools/            node scripts (data processing, asset checks)
data/raw          gitignored source data (OSM downloads etc.)
data/processed    generated data committed to the repo
public/assets     runtime assets (each one listed in assets.csv)
docs/specs        one spec per step
```

## 4. Code rules
- One responsibility per file. Keep each file **under 300 lines**.
- **No per-frame allocations** in update loops. Reuse `Vector3`, `Quaternion`, `Matrix4` and arrays as module-level or member scratch objects.
- Always dispose of GPU resources (geometries, materials, textures, render targets) and remove event listeners when an object is torn down.
- Physics runs at a **fixed 60 Hz step** with an accumulator. Rendering interpolates between the previous and current physics states using alpha.
- Put **all tunables** in `src/core/config.ts`. No magic numbers scattered through the code.
- Units: meters, seconds, kilograms. **+Y is up.** World origin = the lake centroid.
- Wrap all `localStorage` access in try/catch.

## 5. API honesty
- Verify every library API against the installed `node_modules` typings **before** using it. Never invent APIs.
- If a spec names an API that doesn't exist in the installed version, use the documented equivalent and record it in the spec under **"Deviations"**.
- Touch only the files the spec lists. Any extra file goes under "Deviations", with the reason.

## 6. License rules
- Allowed: **CC0**, **CC-BY** (with credit), **OFL** (fonts), **ODbL** (map data), **MIT / Apache-2.0 / BSD** (code).
- Never allowed: NC or ND licenses, share-alike assets embedded in the game, ripped game models, Google Maps / Google Earth data, brand logos, or real car brand/model names.
- Every file in `public/assets` must have a row in `assets.csv` **and** an entry in `CREDITS.md`.
- Map data must carry the credit line "© OpenStreetMap contributors, ODbL".

## 7. Token efficiency
- Use grep and targeted reads (line ranges). Don't read whole large files, generated data, or lockfiles.

## 8. Definition of done
- `npm run typecheck` and `npm run build` pass.
- The spec's acceptance criteria are checked in the browser.
- No errors in the browser console.
- License entries are complete for every new asset or library.
