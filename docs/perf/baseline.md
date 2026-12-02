# Performance Baseline (Step 5.3)

Measured in headless Chromium (SwiftShader WebGL2, 1280x720) before Step 5.3 optimizations.

| Preset | Cam | Geometries | Textures | Errors |
|---|---|---:|---:|---|
| MEDIUM | spawn | 210 | 44 | 0 |
| MEDIUM | lake | 738 | 43 | 0 |
| MEDIUM | bridge | 740 | 44 | 0 |
| MEDIUM | skyline | 842 | 44 | 0 |
| MEDIUM | street | 343 | 43 | 0 |

Notes:
- All 5 cams are well under the 2000 draw-call budget (worst: `skyline` at 842 geometries).
- Texture count: 43–44 (1024x1024 WebP + 2048x2048 sign atlas, well under 1.5 GB / 3 GB VRAM budget).
