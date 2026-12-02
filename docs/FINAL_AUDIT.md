# Final License & Brand Audit — Hatirjheel Drive v1.0

## Asset & License Check
- `npm run assets:check`: **PASS** (46 CSV rows, 44 asset files verified).
- **No NC, ND, or SA licenses** are present in `assets.csv` or `public/assets/`.
  - Poly Haven HDRI & PBR textures: **CC0**
  - Bangla Signboards Atlas (`Noto Sans Bengali`): **OFL-1.1**
  - Bangla Signboards UV JSON: **MIT**
  - Map data (`public/data/world.json`, `ao.bin`, `ao.json`, `probes.json`): **ODbL-1.0** (`© OpenStreetMap contributors`)
- `CREDITS.md` lists all textures, HDRIs, fonts, map data, code libraries, and AI tools used with terms URLs.

## Brand Name & Logo Check
- Grepped `src/` and `public/` for `Ferrari|Lamborghini|Toyota|BMW|Mercedes|Porsche|Pepsi|Coca|Grameenphone|Robi|Banglalink`: **0 matches**.

## Open Fallbacks (`docs/ASSETS_TODO.md`)
- `3.4`: Procedural street lamp active (optional CC0/CC-BY GLB replacement).
- `3.6`: Procedural extruded-Shape supercar active (optional CC0/CC-BY GLB replacement).
- `4.2`: Procedural broadleaf/palm/bush trees active (optional CC0/CC-BY GLB replacement).
- `4.4`: Procedural Web Audio API synth active (optional CC0 audio pack replacement).

> This is not legal advice; read each license text before commercial release.
