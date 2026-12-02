# হাতিরঝিল ড্রাইভ — Hatirjheel Drive

![Hatirjheel Drive](docs/readme/lake.png)

Browser supercar driving game on the Hatirjheel lake loop road, Dhaka, Bangladesh.
ঢাকার হাতিরঝিল লেকের লুপ রোডে ব্রাউজার সুপারকার ড্রাইভিং গেম।

## Controls
| Key | Action |
|---|---|
| `W` / `Up` | Throttle |
| `S` / `Down` | Brake / Reverse |
| `A` / `D` or `Left` / `Right` | Steer |
| `Space` | Handbrake / Drift |
| `R` | Reset to nearest loop point |
| `C` | Cycle camera (Chase / Hood / Far Chase) |
| `H` | Toggle headlights |
| `M` | Mute / unmute audio |
| `Esc` | Pause menu |

## Run Locally
```bash
npm install
npm run dev
```

## Quality & Integrated Graphics
- **LOW** (recommended for Ryzen 5 5600G / integrated graphics): 0.6 render scale, no post-processing, no shadows, 25 traffic agents, 350 m load radius.
- **MEDIUM**: 0.8 render scale, bloom, moon shadow, 60 traffic agents, 450 m load radius.
- **HIGH**: 1.0 render scale, full bloom, shadows, 100 traffic agents, 600 m load radius.

## Browser Requirements
- Current **Chrome** or **Edge** (WebGPU recommended, automatic WebGL2 fallback).

## Map Data & Rebuilding
Map geometry in `public/data/world.json`, `ao.bin`, and `probes.json` is derived from OpenStreetMap data under **ODbL 1.0** (see `data-published/`):
```bash
npm run data:fetch
npm run data:process
npm run data:publish
npm run data:bakeao
```

## License & Credits
- Code: **MIT** (`LICENSE`).
- Map data: **ODbL 1.0** (`© OpenStreetMap contributors`).
- Full asset and tool credits: [`CREDITS.md`](CREDITS.md).
- Not affiliated with any real car or shop brand.
