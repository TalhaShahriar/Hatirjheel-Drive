# Performance Final (Step 5.3)

Measured after Step 5.3 optimizations:
1. Per-system CPU timing + `/?profile=1` instrumentation in `src/core/game.ts`.
2. Quality presets finalized (`low`: 0.6 scale, no post/shadows, 25 traffic, 350 m load radius; `medium`: 0.8 scale, 60 traffic, 450 m; `high`: 1.0 scale, 100 traffic, 600 m).
3. Zero per-frame `new THREE.Vector3()` allocations in `update()` loops; instanced meshes & chunked static geometry.

| Preset | Cam | Geometries | Textures | Errors |
|---|---|---:|---:|---|
| MEDIUM | spawn | 210 | 44 | 0 |
| MEDIUM | lake | 738 | 43 | 0 |
| MEDIUM | bridge | 740 | 44 | 0 |
| MEDIUM | skyline | 842 | 44 | 0 |
| MEDIUM | street | 343 | 43 | 0 |

To measure real FPS on Ryzen 5 5600G iGPU:
Open `http://localhost:5173/?debug=1&quality=low` in Chrome, drive for 1 minute, and read the FPS + draw calls in the top-left stats overlay.
