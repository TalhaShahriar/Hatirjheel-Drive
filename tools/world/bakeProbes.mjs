/* global console, process */
import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  const world = JSON.parse(await fs.readFile(path.resolve('public/data/world.json'), 'utf8'));
  const cell = 50;
  const lampCounts = new Map();

  const addLamp = (x, z) => {
    const k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    lampCounts.set(k, (lampCounts.get(k) ?? 0) + 1);
  };

  for (const [x, z] of world.lamps ?? []) addLamp(x, z);
  for (const r of world.roads) {
    if (!r.loop || r.points.length < 2) continue;
    let acc = 0;
    for (let i = 0; i < r.points.length - 1; i += 1) {
      const a = r.points[i];
      const b = r.points[i + 1];
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc >= 30) {
        acc = 0;
        addLamp(a[0], a[1]);
      }
    }
  }

  const probes = {};
  for (const [k, count] of lampCounts) {
    const mult = Math.max(0.6, Math.min(1.4, 0.6 + (count / 6) * 0.8));
    probes[k] = Number(mult.toFixed(3));
  }

  await fs.writeFile(path.resolve('public/data/probes.json'), JSON.stringify({ cellSize: cell, probes }));
  console.log(`[bakeProbes] Wrote ${Object.keys(probes).length} probe cells to public/data/probes.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
