# Hatirjheel Drive — মাস্টার প্রম্পট বুক

**স্ট্যাক:** Vite + TypeScript + Three.js (WebGPURenderer, WebGL2 fallback) + Rapier
**কাজের ভাগ:** Claude Code (Pro) প্ল্যান আর রিভিউ করবে। Antigravity + Gemini 4 Hydrogen কোড লিখবে।
**নিয়ম:** সব অ্যাসেট ফ্রি এবং কমার্শিয়াল-সেফ (CC0 / CC-BY / OFL / ODbL)। কোনো ব্র্যান্ডের লোগো বা নাম থাকবে না।

> এই ফাইলটা রিপোর `docs/PROMPTS.md` এ রেখে দিন। দুটো টুলই এখান থেকে পড়তে পারবে।

---

## ০. কীভাবে ব্যবহার করবেন (প্রতিটা স্টেপের জন্য একই লুপ)

```
[1] Claude Code  →  PLAN প্রম্পট (স্টেপ আইডি দিয়ে) → docs/specs/<ID>.md তৈরি হবে
[2] Antigravity  →  EXECUTE প্রম্পট (Hydrogen) → কোড লেখা হবে
[3] আপনি         →  npm run dev, ব্রাউজারে টেস্ট করুন (স্পেকের "Test steps" অনুযায়ী)
[4] ভুল হলে      →  FIX প্রম্পট (Antigravity), ভিজ্যুয়াল সমস্যা হলে VISUAL QA প্রম্পট
[5] Claude Code  →  REVIEW প্রম্পট → সব ঠিক থাকলে commit
```

- প্রতিটা স্টেপ শুরুর আগে নতুন branch খুলুন: `git checkout -b step/<ID>`। কাজ শেষে main-এ merge করুন।
- একই সময়ে দুটো টুল চালাবেন না।
- Claude Pro-র লিমিট কম। তাই Claude Code দিয়ে শুধু প্ল্যান আর রিভিউ করাবেন, এগুলোতে টোকেন কম লাগে। ভারী কোড লেখার কাজ Hydrogen করবে।
- প্রতিটা স্টেপে নিচে একটা **STEP BRIEF** আছে। PLAN প্রম্পট সেটা `docs/PROMPTS.md` থেকে নিজেই পড়ে নেবে, শুধু স্টেপ আইডি দিলেই হবে।

---

## ১. রিইউজেবল প্রম্পট টেমপ্লেট

### T1 — PLAN (Claude Code)
```
Read docs/PROMPTS.md section "STEP <ID>" and AGENTS.md. Use grep/targeted reads only; do not read whole large files.
Inspect only the source files relevant to this step.
Write docs/specs/<ID>.md containing:
1. Goal (2-3 lines)
2. Files to create/modify (exact paths) and why
3. Public interfaces: TypeScript types, function/class signatures, config keys
4. Implementation notes: algorithms, library APIs to use (name the exact package + version from package.json; flag any API you are not sure exists so the executor verifies it in node_modules typings)
5. Performance budget impact (draw calls, triangles, texture MB)
6. License impact (any new asset/lib → what goes into CREDITS.md and assets.csv)
7. Acceptance criteria (checkbox list, observable in browser)
8. Manual test steps for a beginner (numbered)
9. Out of scope (what NOT to do in this step)
Keep it under 150 lines. Do not write implementation code beyond signatures. Do not modify any other file.
```

### T2 — EXECUTE (Antigravity, model: Gemini 4 Hydrogen)
```
Implement docs/specs/<ID>.md exactly. Follow AGENTS.md rules.
- Before using any three / @dimforge/rapier3d-compat API, verify it exists in node_modules typings for the installed version. If it doesn't, pick the documented equivalent and note it in the spec under "Deviations".
- Touch only files listed in the spec. If you must touch another, explain why under "Deviations".
- After coding: run `npm run typecheck` and `npm run build` and fix all errors.
- Start `npm run dev`, open it in the Antigravity browser, perform the spec's "Manual test steps", take a screenshot, and check every acceptance criterion.
- Finish with a short report: what was done, criteria pass/fail, deviations, anything I must do manually (e.g. download an asset).
```

### T3 — REVIEW (Claude Code)
```
Review the current branch against docs/specs/<ID>.md. Run `git diff main --stat`, then read only the changed hunks (`git diff main -- <file>`), not whole files.
Check: spec compliance, TypeScript correctness, memory leaks (dispose of geometries/materials/textures, removed listeners), per-frame allocations in update loops, physics/render sync, performance budget, license entries in CREDITS.md + assets.csv.
Output: (a) BLOCKERS with file:line and an exact fix instruction I can paste to the executor, (b) NICE-TO-HAVE, (c) verdict MERGE / FIX FIRST.
Do not edit code yourself.
```

### T4 — FIX (Antigravity / Hydrogen)
```
Bug in step <ID>. Expected: <what should happen>. Actual: <what happens>.
Console/terminal error (verbatim):
<paste error>
Reproduce it in the browser first, find the root cause (don't patch symptoms), fix it with the smallest change, re-run typecheck + build + the spec's test steps, and report the cause in 2 lines.
```

### T5 — VISUAL QA (Antigravity / Hydrogen, screenshot attached)
```
Attached: screenshot of the game at <location/time>. Target look: Hatirjheel, Dhaka, at dusk/night — warm sodium + white LED street lamps reflecting on the lake, humid haze, wet-looking asphalt, dense apartment skyline with lit windows.
List the top 5 visual problems in priority order (lighting, color/tonemapping, scale, materials, composition). For each, give the concrete parameter change (file, config key, old → new value). Apply only the top 3, take a new screenshot from the same camera position (use the debug camera bookmark), and compare before/after.
```

### T6 — PERF CHECK (Antigravity / Hydrogen)
```
Open the game with ?debug=1. Drive one full loop. Record from the stats panel: min/avg FPS, max draw calls, triangles, texture memory, JS heap. Compare to the budgets in AGENTS.md. For each budget exceeded, find the top offender (use renderer.info and a breakdown per scene group) and propose a fix. Don't change code yet; write the findings to docs/perf/<date>.md.
```

---

## ২. একবারের সেটআপ (আপনি নিজে করবেন)

```bash
node -v          # 20+ হলে ঠিক আছে
git --version
mkdir hatirjheel-drive && cd hatirjheel-drive
git init
mkdir docs
# এই ফাইলটা docs/PROMPTS.md নামে এখানে রাখুন
```
- GitHub-এ একটা খালি রিপো খুলুন (`hatirjheel-drive`), তারপর `git remote add origin <url>` চালান।
- Chrome-এ `chrome://gpu` খুলে দেখুন "WebGPU: Hardware accelerated" লেখা আছে কিনা। না থাকলেও সমস্যা নেই, গেম WebGL2-এ চলবে।
- Blender (4.x) আর VS Code ইনস্টল করুন। QGIS লাগবে না, ডেটা প্রসেস করা হবে স্ক্রিপ্ট দিয়ে।

---

## ৩. ফেজ ০ — ফাউন্ডেশন

### STEP 0.0 — নিয়মের ফাইল (Claude Code নিজেই লিখবে, এই ধাপে PLAN প্রম্পট লাগবে না)

**Claude Code-এ পেস্ট করুন:**
```
We are starting a new repo "hatirjheel-drive": a browser supercar driving game set on the Hatirjheel lake loop road in Dhaka, Bangladesh. Read docs/PROMPTS.md sections 0 and 1 only (grep for headings).
Create these files (no app code yet):

1. AGENTS.md — rules for ALL coding agents (Gemini in Antigravity reads this):
   - Stack: Vite + TypeScript (strict) + three (WebGPURenderer with automatic WebGL2 fallback, import from 'three/webgpu' and 'three/tsl') + @dimforge/rapier3d-compat. No React in the game runtime; plain TS + DOM for UI.
   - Target hardware: Ryzen 5 5600G iGPU (Vega 7), 16 GB RAM, ~4 GB shared VRAM. Budgets: 1080p, 30-60 FPS with dynamic resolution scaling; draw calls < 2000; VRAM < 3 GB; tab memory < 2.5 GB; max 2 shadow-casting/real spot lights besides the sun/moon; all textures KTX2; all meshes meshopt-compressed glTF.
   - Folder layout: src/core (loop, time, input, config), src/render (renderer, post, materials, env), src/physics, src/vehicle, src/world (roads, lake, buildings, props, streaming), src/ui, src/audio, src/debug, tools/ (node scripts), data/raw (gitignored), data/processed, public/assets, docs/specs.
   - Code rules: one responsibility per file, < 300 lines per file, no per-frame allocations in update loops (reuse Vector3 etc.), always dispose of GPU resources, fixed-step physics (60 Hz) with interpolated rendering, all tunables in src/core/config.ts, units = meters/seconds/kg, +Y up, world origin = lake centroid.
   - Verify every library API against the installed node_modules typings before use; never invent APIs.
   - License rules: only CC0, CC-BY (with credit), OFL, ODbL (map data), MIT/Apache/BSD code. Never NC, ND, SA-embedded assets, ripped game models, Google Maps/Earth data, brand logos or car brand names. Every file in public/assets must have a row in assets.csv and an entry in CREDITS.md.
   - Token efficiency: use grep/targeted reads, don't read whole large files.
   - Definition of done: typecheck + build pass, acceptance criteria verified in browser, no console errors.
2. CLAUDE.md — 5 lines: "Claude Code in this repo is the PLANNER and REVIEWER. Follow AGENTS.md. Write specs to docs/specs/. Don't implement features unless explicitly asked. Prefer grep and targeted reads."
3. CREDITS.md — sections: Map data (with "© OpenStreetMap contributors, ODbL" line), 3D models, Textures/HDRIs, Audio, Fonts, Code libraries, AI tools used (name + terms URL + date checked).
4. assets.csv — header: name,file_path,source_url,author,license,license_url,date_downloaded,where_used,modified(y/n),notes
5. docs/ROADMAP.md — list of the step IDs from docs/PROMPTS.md with checkboxes.
6. .gitignore — node_modules, dist, data/raw, *.blend1, .env
Then output the git commands for me to make the first commit.
```

### STEP 0.1 — প্রজেক্ট স্ক্যাফোল্ড
**STEP BRIEF:**
Scaffold the Vite + TypeScript (strict) app per AGENTS.md. Dependencies: three, @dimforge/rapier3d-compat, lil-gui; dev: typescript, vite, @types/three, eslint, prettier. Scripts: dev, build, preview, typecheck (`tsc --noEmit`), lint. Create the folder layout from AGENTS.md with index.ts stubs. src/main.ts: async init (await RAPIER.init()), create renderer (WebGPURenderer; log which backend is active: WebGPU or WebGL2), full-window canvas, resize handling, a game loop with fixed 60 Hz physics step + accumulator + render interpolation alpha, a test scene (ground plane 200x200 m, sky color, one directional light, a spinning cube). Loading screen div that hides after init. Vite base path configurable for GitHub Pages.
**আপনি যা দেখবেন:** ব্রাউজারে ঘুরতে থাকা একটা কিউব। কনসোলে লেখা থাকবে কোন backend চলছে (WebGPU না WebGL2)।

### STEP 0.2 — ডিবাগ টুলস
**STEP BRIEF:**
src/debug: (1) stats overlay when URL has ?debug=1: FPS (avg/min over 1 s), frame ms, draw calls, triangles, geometries, textures (from renderer.info), JS heap (performance.memory if available); (2) lil-gui panel bound to config.ts values (live tweaking, "copy config JSON" button); (3) free-fly debug camera toggled with F1 (WASD + mouse, shift fast); (4) camera bookmarks: F5-F8 save, 5-8 load, persisted to localStorage (try/catch); (5) quality presets LOW/MEDIUM/HIGH in config (render scale 0.6/0.8/1.0, shadows off/on, post on/off), plus dynamic resolution: if avg FPS < 40 for 2 s lower scale by 0.1 (min 0.5), if > 58 raise it.
**আপনি যা দেখবেন:** `?debug=1` দিলে স্ক্রিনে FPS আর draw call দেখাবে, পাশে লাইভ টুইক করার প্যানেল থাকবে।

---

## ৪. ফেজ ১ — গাড়ি চালানো (সমতল জায়গায়)

### STEP 1.1 — ফিজিক্স আর প্লেসহোল্ডার গাড়ি
**STEP BRIEF:**
src/physics/world.ts: Rapier world, gravity -9.81, fixed step. Ground: static cuboid collider. src/vehicle: placeholder supercar = box chassis (4.5 x 1.1 x 2.0 m, mass 1400 kg, low center of mass via collider offset or additional mass properties) + 4 cylinder wheel meshes. Use Rapier's raycast vehicle controller (world.createVehicleController / DynamicRayCastVehicleController — verify in typings): add 4 wheels with suspension rest length, stiffness, damping, friction slip, radius 0.35 m; front steering, rear-wheel drive. src/core/input.ts: keyboard (W/S or arrows throttle/brake-reverse, A/D steer, Space handbrake, R reset car upright at last checkpoint/spawn) with smoothed axes; keep input mapping abstract so gamepad can be added. All car tunables in config.ts (engineForce, brakeForce, maxSteer, steerSpeed reduced at high speed, suspension, friction, downforce = k * speed²). Sync wheel meshes (spin + steer + suspension travel) from the controller each frame. Static scattered boxes as obstacles to hit.
**আপনি যা দেখবেন:** একটা বক্স-গাড়ি চালাতে পারবেন, চাকা ঘুরবে আর সাসপেনশন উঠানামা করবে।

### STEP 1.2 — চেজ ক্যামেরা আর HUD
**STEP BRIEF:**
src/render/chaseCamera.ts: spring-damped follow behind/above the car using velocity direction (not just car heading) so drifts look good; look-ahead target; FOV 60 → 80 lerped by speed; subtle camera shake proportional to speed and on collisions; no clipping below ground; toggle C between chase / hood / far chase. src/ui/hud.ts (DOM overlay, CSS): digital speedometer (km/h), gear-like indicator (D/R/N), simple RPM bar (fake RPM from speed), a minimap placeholder box (filled in later). Font: a Google Fonts OFL font served locally from public/fonts (add credits). Bangla-friendly font choice for later signage: Noto Sans Bengali (OFL).
**আপনি যা দেখবেন:** স্পিড বাড়লে ক্যামেরার FOV চওড়া হবে আর গতির অনুভূতি আসবে। স্ক্রিনে স্পিডোমিটার দেখাবে।

### STEP 1.3 — হ্যান্ডলিং টিউনিং
**STEP BRIEF:**
Make handling fun (arcade, not sim): speed-sensitive steering, rear friction reduced with handbrake for controllable drift, stability assist (counter-yaw torque when not drifting), anti-roll (limit roll angular velocity), air control none, auto-flip if upside down > 2 s. Gamepad support via Gamepad API (triggers throttle/brake, left stick steer, A handbrake). Add config presets "grip" and "drift" switchable in debug GUI. Add a test track on the flat ground: a 1.5 km closed loop made of a simple flat ribbon road (procedural oval with two hairpins) for tuning.
**আপনি যা দেখবেন:** গাড়ি চালাতে মজা লাগবে। Space চেপে ড্রিফট করা যাবে।

> ✅ এখানে এসে প্রথমবার নিজে খেলে দেখার মতো একটা ভার্সন পাবেন। `v0.1` ট্যাগ দিয়ে রাখুন।

---

## ৫. ফেজ ২ — আসল হাতিরঝিল (OSM ডেটা)

### STEP 2.1 — OSM ডেটা ডাউনলোড
**STEP BRIEF:**
tools/osm/fetch.mjs (Node 20, native fetch): POST this Overpass query to https://overpass-api.de/api/interpreter, save to data/raw/hatirjheel.osm.json, print counts per feature type. Bounding box is configurable at the top of the script (south, west, north, east). Add npm script `data:fetch`. Add the ODbL notice to CREDITS.md.
```
[out:json][timeout:120];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|footway|pedestrian|path|cycleway)$"](23.738,90.395,23.772,90.428);
  way["natural"="water"](23.738,90.395,23.772,90.428);
  relation["natural"="water"](23.738,90.395,23.772,90.428);
  way["water"](23.738,90.395,23.772,90.428);
  way["building"](23.738,90.395,23.772,90.428);
  way["leisure"](23.738,90.395,23.772,90.428);
  way["landuse"="grass"](23.738,90.395,23.772,90.428);
  node["highway"="street_lamp"](23.738,90.395,23.772,90.428);
  node["natural"="tree"](23.738,90.395,23.772,90.428);
);
out body geom;
```
**আপনার কাজ:** openstreetmap.org-এ হাতিরঝিলটা দেখে নিন, আর bbox যেন পুরো লেক আর আশেপাশের প্রায় ২০০ মিটার জায়গা কভার করে সেটা মিলিয়ে নিন। প্রয়োজন হলে সংখ্যাগুলো বদলাবেন।

### STEP 2.2 — ডেটা প্রসেস (কোনো QGIS লাগবে না)
**STEP BRIEF:**
tools/osm/process.mjs: read raw JSON → output data/processed/world.json (compact, game-ready). Steps: (1) local projection: origin = centroid of the largest water polygon; x = (lon−lon0)·cos(lat0)·111320, z = −(lat−lat0)·110574 (meters). (2) Roads: keep car-drivable highway types as "drivable", footways/paths as "walkway"; merge ways sharing endpoints into continuous polylines; width from `lanes` tag (3.5 m per lane, default by highway type); carry `bridge`, `layer`, `oneway`, `name`. (3) Identify the main Hatirjheel loop: the drivable polylines bordering the lake within 120 m of the lake shore; tag them `loop: true`. (4) Simplify polylines (Douglas-Peucker 0.5 m) then resample at 2 m. (5) Lake: outer ring + holes. (6) Buildings: footprint rings + any `building:levels`/`height` tags. (7) Lamps, trees as points. Also write tools/osm/preview.mjs that renders world.json to data/processed/preview.svg (roads colored by type, loop in red, lake blue, buildings grey) so I can visually verify. npm scripts data:process, data:preview.
**আপনি যা দেখবেন:** `preview.svg` খুললে হাতিরঝিলের ম্যাপ দেখাবে, লুপ রোড থাকবে লাল রঙে।
**আপনার কাজ:** SVG-টা Antigravity-কে দিয়ে T5-এর মতো প্রম্পট করুন: "Compare with the real Hatirjheel layout: is the red loop complete and continuous? Which gaps exist?"

### STEP 2.3 — রোড মেশ আর কলিশন
**STEP BRIEF:**
src/world/roads.ts: load data/processed/world.json (copy to public/data at build or import as JSON). For each drivable polyline: Catmull-Rom (centripetal) smooth, build a ribbon mesh with width, 0.15 m camber falloff to edges, curbs (0.12 m raised strip) on loop roads, UVs in meters (u across, v along) for tiling textures later. Elevation: ground roads y=0; `bridge=yes` segments get a smooth ramp profile (smoothstep over 40 m) up to layer·6 m; ensure no sudden slope > 8%. Merge road meshes per 250 m chunk to limit draw calls. Physics: one trimesh collider per chunk from the same geometry (smooth, no seams; weld vertices at polyline joins). Intersections: simple filled disc patch at junction nodes. Spawn the car on the loop at a configurable point facing along the road. Add a minimap in the HUD (2D canvas, drawn once from world.json, car arrow updates).
**আপনি যা দেখবেন:** আসল হাতিরঝিল রোডের আকারে রাস্তায় গাড়ি চালাতে পারবেন, ব্রিজগুলোতে উঠানামা করা যাবে। মিনিম্যাপে গাড়ির অবস্থান দেখাবে।

### STEP 2.4 — লেক, মাটি আর সীমানা
**STEP BRIEF:**
src/world/lake.ts: triangulate the lake polygon with holes (use three's ShapeUtils / earcut via THREE.ShapeGeometry), placed at y = −1.2 m, simple dark-blue reflective placeholder material. Embankment: a sloped strip from road edge down to water level along the lake shore. Ground: large plane with a grass/dirt placeholder material, cut where the lake is. Walkways (footway polylines) as 3 m wide paved ribbons at +0.2 m. Invisible boundary walls (colliders) at the world bounds; out-of-bounds or in-water → auto respawn at nearest loop point after 1 s fade.
**আপনি যা দেখবেন:** লেক, পাড় আর হাঁটার রাস্তা দেখাবে। লেকে গাড়ি পড়ে গেলে নিজে থেকে রাস্তায় ফিরে আসবে।

> ✅ `v0.2` — পুরো আকারটা দেখতে হাতিরঝিলের মতো লাগবে, তবে সবকিছু ধূসর রঙের থাকবে।

---

## ৬. ফেজ ৩ — রাতের গ্রাফিক্স

### STEP 3.1 — অ্যাসেট পাইপলাইন আর লাইসেন্স চেকার
**STEP BRIEF:**
tools/assets/optimize.mjs using @gltf-transform/cli/core + functions: input assets-src/**/*.glb → public/assets/**/*.glb with dedup, prune, weld, simplify (optional ratio per asset), meshopt compression, textures to KTX2 (UASTC for normal maps, ETC1S for color/ORM) via the KTX-Software `toktx` binary (document the Windows install) and resize max 2048 (hero car) / 1024 (props). tools/assets/check-licenses.mjs: fail if any file under public/assets has no row in assets.csv or a license outside the allow-list (CC0, CC-BY-4.0, CC-BY-3.0, OFL-1.1, ODbL-1.0). Hook it into `npm run build` (prebuild). src/render/loaders.ts: GLTFLoader + KTX2Loader (transcoder files copied to public/basis) + MeshoptDecoder, with a cache and a progress callback for the loading screen.
**আপনি যা দেখবেন:** assets.csv-এ কোনো অ্যাসেটের লাইসেন্স লেখা না থাকলে build ফেইল করবে। এতে লাইসেন্স মেইনটেইন করা অটোমেটিক হয়ে যাবে।

### STEP 3.2 — আকাশ, টোনম্যাপিং, কুয়াশা, ব্লুম
**STEP BRIEF:**
Night/dusk environment: load a CC0 night or late-dusk city HDRI from Poly Haven (1k or 2k, convert to KTX2/HDR as appropriate) for scene.environment (reflections) with environmentIntensity tunable; background = gradient sky (TSL node) deep blue → warm orange city glow at horizon, not the HDRI itself. Moonlight directional light (weak, bluish) with one cascaded/simple shadow map limited to 150 m around the car (off on LOW). Tone mapping AgX (or ACES, togglable), exposure tunable. Height fog (exponential, color matching horizon glow) for humid haze. Post-processing with the WebGPU-compatible pipeline in the installed three version (verify class names): bloom (threshold high so only emissives glow), FXAA, slight vignette, subtle color grade (lift shadows blue, warm highlights). Speed-based subtle radial blur only above 150 km/h, off on LOW. Pre-compile shaders during loading (renderer.compileAsync on the full scene) to avoid hitches.
**আপনি যা দেখবেন:** ঢাকার রাতের পরিবেশ ফুটে উঠবে: দিগন্তে কমলা আভা আর হালকা কুয়াশা। এখানে T5 ভিজ্যুয়াল QA দিয়ে বারবার দেখে ঠিক করবেন।

### STEP 3.3 — রাস্তার ম্যাটেরিয়াল (ভেজা অ্যাসফল্ট)
**STEP BRIEF:**
Road material: Poly Haven CC0 asphalt PBR set (color, normal, ORM packed) at 1k, tiled in meters via road UVs. Wetness: TSL node that lowers roughness in puddle areas using a low-frequency noise texture + global `wetness` config (0-1), darkening albedo slightly where wet; this makes lamp reflections streak on the road. Lane markings: a second thin ribbon per lane edge/centre (white dashed, yellow solid near medians) with polygon offset, generated from lane count. Curbs: concrete material with alternating faded paint. Walkways: CC0 paving tiles. All textures logged in assets.csv/CREDITS.md.
**আপনি যা দেখবেন:** রাস্তা ভেজা দেখাবে, ল্যাম্পের আলো রাস্তায় লম্বা দাগের মতো প্রতিফলিত হবে।

### STEP 3.4 — ল্যাম্প, রেলিং, হেডলাইট (ইনস্ট্যান্সিং)
**STEP BRIEF:**
src/world/props.ts with an InstancedMesh-based placement system: place street lamps every 30 m along both sides of loop roads (use OSM lamp nodes where present), railings continuously along lake-side edges and bridges (instanced segments aligned to the road tangent), bollards at walkways. Lamp model: simple CC0 (Kenney/Quaternius/Poly Haven) or procedural (pole + arm + head) if none fits. Lamp heads are emissive (warm 2200 K sodium on main roads, cool 5000 K LED on walkways), contributing to bloom; NO real point lights per lamp. Fake light pools: a projected additive decal/quad on the road under each lamp (instanced, soft radial texture). Car: two real SpotLights as headlights (shadows off on LOW/MEDIUM), emissive tail lights that brighten on brake, reverse light. One instanced mesh per prop type; frustum culling per chunk.
**আপনি যা দেখবেন:** দুপাশে সারি সারি আলো জ্বলবে, ল্যাম্পের নিচে রাস্তায় আলোর বৃত্ত দেখাবে, আর গাড়ির হেডলাইট কাজ করবে। FPS-ও ঠিক থাকবে।

### STEP 3.5 — পানির শেডার
**STEP BRIEF:**
src/render/water.ts (TSL): two scrolling CC0 normal maps blended at different scales/directions, Fresnel blend between deep water color (near-black teal) and scene.environment reflection, plus a cheap screen-space-free trick for lamp reflections: vertically stretched specular from the dominant lights via the environment map + bloom. Optional planar reflection (Reflector-like, half resolution, only on HIGH) — verify a WebGPU-compatible option exists in the installed three version; otherwise skip. Depth-based shore fade using a baked distance-to-shore attribute computed when triangulating. Gentle vertex wave not needed (flat lake). Fountain areas: placeholder particle-free animated emissive columns (cheap) for later replacement.
**আপনি যা দেখবেন:** লেকের পানিতে শহরের আলো চিকচিক করবে। হাতিরঝিলের আসল সৌন্দর্যটা মূলত এই ধাপেই ফুটে উঠবে।

### STEP 3.6 — আসল সুপারকার (CC0)
**STEP BRIEF:**
Replace the box car with a CC0/CC-BY generic sports car glTF (no brand logos/names; if the model has badges, remove them in Blender first). Requirements: separate wheel meshes (or split them in Blender), ≤ 100k triangles, run through tools/assets/optimize.mjs. src/vehicle/carVisual.ts: auto-detect wheel nodes by name pattern from config, align visual to physics chassis with a configurable offset. Car paint material: MeshPhysicalMaterial-equivalent node material with clearcoat 1.0, clearcoat roughness 0.05, metallic flake via subtle noise normal, color selectable from a palette in the pause menu later. Glass: transmission off (too expensive) → dark tinted, low-roughness, env-reflective. Collider stays a simple compound of boxes.
**আপনার কাজ:** নিচের Appendix A-এর প্রম্পট দিয়ে Claude-কে গাড়ি খুঁজতে বলুন। ডাউনলোড করে `assets-src/car/`-এ রাখুন, আর লাইসেন্স পেজের স্ক্রিনশট নিয়ে রাখুন।

> ✅ `v0.3` — দেখতে ভালো লাগবে, ছোট ভিডিও বা স্ক্রিনশট পোস্ট করার মতো অবস্থায় পৌঁছাবে।

---

## ৭. ফেজ ৪ — ঢাকার অনুভূতি

### STEP 4.1 — বিল্ডিং স্কাইলাইন
**STEP BRIEF:**
src/world/buildings.ts: extrude OSM footprints. Height: use `height` or `building:levels`×3.2 m if tagged, else seeded random 6-12 floors (seed = hash of building id, so stable between loads); buildings within 60 m of the lake slightly taller variety. Roofs flat with instanced rooftop water tanks and AC units (simple procedural boxes/cylinders). Facade: one shared material with a 2048 texture atlas (CC0 concrete/plaster stains from ambientCG + procedural window grid in a TSL node): windows emissive at night with per-window random on/off and warm/cool tint (deterministic hash from world position), stained concrete tint variation per building via vertex color. Merge all buildings per 250 m chunk into one mesh (one draw call per chunk). Ground-floor shop strip: darker band with emissive sign-colored blocks (actual Bangla signs come in 4.2). Collision: simple box colliders only for buildings within 15 m of drivable roads.
**আপনি যা দেখবেন:** লেকের চারপাশে আলো জ্বলা জানালাসহ ঘন অ্যাপার্টমেন্টের সারি দেখাবে।

### STEP 4.2 — ঢাকার ছোটখাটো জিনিস (clutter kit)
**STEP BRIEF:**
Instanced clutter along roads/buildings: hanging electric wire bundles between poles (catenary curves, thin tube geometry merged per chunk), trees (CC0 tropical/palm + generic broadleaf from Quaternius/Poly Haven, 2-3 LODs or billboard impostor beyond 150 m) at OSM tree nodes and along walkways, bushes on embankments, benches, dustbins. Bangla signboards: generate a texture atlas at build time (tools/signs/make-atlas.mjs using node-canvas or render in browser to canvas) from a list of fictional shop names in Bangla (e.g. "নিউ মদিনা স্টোর", "ঢাকা ফার্মেসী") using Noto Sans Bengali / Hind Siliguri (OFL), colorful backgrounds; place as emissive quads on shop strips. No real brand names.
**আপনি যা দেখবেন:** বাংলা সাইনবোর্ড, ঝুলে থাকা তারের জট আর গাছপালা দেখে জায়গাটা ঢাকা বলে চেনা যাবে।

### STEP 4.3 — ট্রাফিক
**STEP BRIEF:**
src/world/traffic.ts: lane graph from drivable polylines (per direction, respecting oneway). Agents: rickshaw, CNG auto-rickshaw (green), bus, private car, motorbike — low-poly (CC0 or simple procedural/Blender, < 3k tris each) rendered with one InstancedMesh per type. Behavior: follow lane splines at type-specific speeds with random variance, keep distance from the agent ahead (simple IDM-like), occasional honk and lane-wobble for rickshaws, random turn at junctions. Only simulate within 400 m of the player; despawn/respawn beyond. Physics: kinematic box colliders for agents within 60 m of the player only; if hit hard, the agent stops for 3 s. Cap: 80 agents on MEDIUM. Headlights/taillights of agents emissive only.
**আপনি যা দেখবেন:** রিকশা, CNG আর বাস নিজের মতো চলাচল করবে, আর রাস্তা জীবন্ত মনে হবে।

### STEP 4.4 — অডিও
**STEP BRIEF:**
src/audio (Web Audio API): engine sound = 2-3 looping CC0 engine samples crossfaded and pitch-shifted by fake RPM with a simple gearbox (6 gears, shift points by speed) + turbo whoosh on throttle-off; tyre screech volume from lateral slip; collision thump; wind noise with speed. Ambient: Dhaka city night loop (traffic hum, distant horns, crickets near lake) — CC0 from Freesound (filter CC0) — plus positional horns from traffic agents (rate-limited). Master/music/sfx volume in config. Audio unlock on first user input. Log every sound in assets.csv.
**আপনি যা দেখবেন (শুনবেন):** স্পিড অনুযায়ী ইঞ্জিনের শব্দ বদলাবে, আর পেছনে ঢাকার হর্ন আর শহরের আওয়াজ থাকবে।

### STEP 4.5 — ল্যান্ডমার্ক (ব্রিজ, অ্যাম্ফিথিয়েটার)
**STEP BRIEF:**
Landmark slots: src/world/landmarks.ts loads optional glTF landmarks from public/assets/landmarks with a JSON placement file (position, rotation, scale in local meters, plus "hide procedural road between nodes X-Y" so a hand-modeled bridge can replace the generated ribbon). Ship with procedural fallbacks: curved bridge deck with arched side beams and lit underside (emissive strip lights, color-cycling slowly like Hatirjheel's bridges), amphitheatre as stepped semicircle near the water. Add a debug "landmark placer" in the GUI (move/rotate with gizmo, export JSON).
**আপনার কাজ:** Appendix B-এর Blender প্রম্পটটা ব্যবহার করে ধাপে ধাপে একটা ব্রিজ মডেল বানাবেন।

> ✅ `v0.4` — এখন গেমটাকে সত্যিকারের হাতিরঝিল মনে হবে।

---

## ৮. ফেজ ৫ — অপ্টিমাইজ আর পাবলিশ

### STEP 5.1 — স্ট্রিমিং আর LOD
**STEP BRIEF:**
src/world/streaming.ts: 250 m grid chunks. Each chunk owns its merged meshes, instanced ranges, colliders. Load radius 600 m (HIGH) / 450 m (MEDIUM) / 350 m (LOW); unload with dispose beyond radius + 100 m hysteresis; async build spread across frames (max 4 ms per frame budget). Distance LOD: buildings beyond 400 m use a cheaper material (no window noise detail), props beyond 150 m hidden, trees → impostors. Make the fog end distance match the load radius so pop-in is hidden.

### STEP 5.2 — বেকড লাইটিং (সহজ ভার্সন)
**STEP BRIEF:**
No full lightmapper. Bake ambient occlusion into vertex colors for procedural roads/buildings at generation time (cheap: per-vertex hemisphere ray count 8 against the chunk's own geometry, done in a Web Worker or the node tools step and cached in world.json). For hand-made landmarks, rely on AO baked in Blender (Appendix B). Add a light "probe" approach: a few precomputed environment intensity values per chunk area (brighter near the dense lamp zones). Keep it configurable and measurable via before/after screenshots (T5).

### STEP 5.3 — পারফরম্যান্স পাস
**STEP BRIEF:**
Run T6 first; then fix the top offenders from docs/perf. Common targets: merge more static meshes, reduce shadow map size/distance, lower bloom resolution, cap pixel ratio at 1, texture sizes, avoid material count growth (share materials), object pooling for traffic, remove per-frame allocations (profile with Chrome Performance tab). Target: LOW preset ≥ 50 FPS, MEDIUM ≥ 40 FPS on the 5600G at 1080p.

### STEP 5.4 — মেনু, সেটিংস, ক্রেডিট
**STEP BRIEF:**
DOM UI: title screen ("হাতিরঝিল ড্রাইভ / Hatirjheel Drive", Bangla + English), Play, Settings (quality preset, render scale, wetness, traffic density, volume sliders, keybind display, language toggle BN/EN), Pause (Esc: resume, reset car, car color, settings, quit), Credits screen auto-generated from CREDITS.md at build time (includes "© OpenStreetMap contributors, data available under ODbL"). Loading screen with progress from loaders + shader compile, tips in Bangla. Persist settings in localStorage (try/catch). Basic free-roam goal: lap timer around the loop with checkpoints and best-lap save.

### STEP 5.5 — বিল্ড আর পাবলিশ
**STEP BRIEF:**
Production build: code-splitting (three/rapier in vendor chunk), gzip/brotli-friendly assets, set Vite base for GitHub Pages, GitHub Actions workflow that runs typecheck + license check + build and deploys to GitHub Pages on push to main. Also an itch.io-ready zip script (dist zipped, index.html at root). README.md with screenshots, controls, credits link, license of code (MIT suggested) and a note that map data is ODbL. If derived map data (data/processed/world.json) is published, include it under ODbL in a separate data/ folder with its own LICENSE.

> ✅ `v1.0` — অনলাইনে লাইভ।

---

## Appendix A — অ্যাসেট খোঁজার প্রম্পট (Claude চ্যাট / Gemini চ্যাট, ওয়েব সার্চ চালু রেখে)

```
Find free 3D assets for a browser game, commercial use allowed. Requirement: <e.g. low-poly generic sports car, no brand logos, separate wheels, under 100k triangles, glTF/GLB or Blender>.
Search only: Poly Haven, Quaternius, Kenney, ambientCG, Sketchfab (downloadable + CC0 or CC-BY filter), OpenGameArt (CC0/CC-BY).
For each candidate (max 6) give: name, direct page URL, author, exact license as shown on the page, triangle count if shown, format, whether it shows a real brand/logo, and red flags. Exclude NC, ND, SA, "editorial", unclear license, and anything resembling a real trademarked car design.
Output as a table, then the assets.csv row for my top pick.
```
অন্যান্য জিনিস খুঁজতে শুধু Requirement অংশটা বদলাবেন। যেমন: "CC0 night city HDRI", "CC0 engine loop sound", "CC0 palm tree low poly", "CC0 asphalt PBR"।

## Appendix B — Blender গাইড প্রম্পট (Claude চ্যাটে, ধাপে ধাপে শেখার জন্য)

```
I'm a Blender beginner (Blender 4.x, Windows). Teach me step by step, one step per message, waiting for my "done" or screenshot before the next. Goal: <e.g. model a curved pedestrian/vehicle bridge for a Hatirjheel-style lake; deck 12 m wide, 90 m long curve, two arched steel side beams, LED strip channel under the deck>.
Constraints: real-world meters, +Y up on glTF export, < 15k triangles, 1 material + 1 emissive material, clean UVs (Smart UV Project is fine), bake ambient occlusion into a 1024 texture, apply all transforms, origin at the start of the deck centre line.
End with exact glTF export settings (GLB, +Y up, apply modifiers, no cameras/lights) and where to put the file in my repo (assets-src/landmarks/).
Give menu paths and shortcut keys exactly.
```
- গাড়ির লোগো সরানো, চাকা আলাদা করা বা মেশ ছোট করার জন্যও একই প্রম্পট ব্যবহার করবেন, শুধু Goal অংশটা বদলাবেন।
- AI দিয়ে 3D বানানোর টুল (Meshy, Tripo, Hunyuan3D) শুধু দূরের ব্যাকগ্রাউন্ড প্রপের জন্য ব্যবহার করবেন। ব্যবহারের আগে প্রতিটার terms পড়ে CREDITS.md-এর "AI tools used" অংশে লিখে রাখবেন।

## Appendix C — আটকে গেলে

| সমস্যা | কী করবেন |
|---|---|
| Hydrogen একই ভুল বারবার করছে | Claude Code-এ লিখুন: `Read docs/specs/<ID>.md and the failing hunk only. Explain the root cause and write a precise fix instruction for another agent.` তারপর সেই নির্দেশনাটা Antigravity-তে দিন |
| AI এমন API ব্যবহার করছে যা আসলে নেই | `Search node_modules/three/src and @types for <name>; use only what exists in this version.` |
| FPS কমে গেছে | T6 চালান, তারপর রিপোর্টটা T3 দিয়ে রিভিউ করান |
| দেখতে খারাপ লাগছে | স্ক্রিনশট দিয়ে T5 চালান। একবারে শুধু ৩টা জিনিস বদলাবেন |
| কিছু ভেঙে গেছে, কারণ বোঝা যাচ্ছে না | `git stash` বা `git checkout main` দিয়ে আগের অবস্থায় ফিরে যান, তারপর নতুন branch থেকে আবার শুরু করুন |
| স্পেক অনেক বড় হয়ে গেছে | Claude Code-এ লিখুন: `Split docs/specs/<ID>.md into <ID>a and <ID>b, each independently testable.` |

---
*লিগ্যাল নোট: এটা আইনি পরামর্শ নয়। কমার্শিয়াল রিলিজের আগে প্রতিটা লাইসেন্সের মূল টেক্সট পড়ে নেবেন।*
