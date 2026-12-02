/* global console, process, performance */
import fs from 'node:fs/promises';
import path from 'node:path';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const t0 = performance.now();
  const world = JSON.parse(await fs.readFile(path.resolve('public/data/world.json'), 'utf8'));
  const cell = 20;
  const grid = new Map();

  const boxes = [];
  for (const b of world.buildings) {
    if (!b.ring || b.ring.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of b.ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const h = b.height ?? (b.levels ? b.levels * 3.2 : 24);
    const box = { id: b.id, minX, maxX, minZ, maxZ, h, cx: (minX + maxX) * 0.5, cz: (minZ + maxZ) * 0.5 };
    boxes.push(box);
    const gx0 = Math.floor(minX / cell);
    const gx1 = Math.floor(maxX / cell);
    const gz0 = Math.floor(minZ / cell);
    const gz1 = Math.floor(maxZ / cell);
    for (let gx = gx0; gx <= gx1; gx += 1) {
      for (let gz = gz0; gz <= gz1; gz += 1) {
        const k = `${gx},${gz}`;
        let list = grid.get(k);
        if (!list) {
          list = [];
          grid.set(k, list);
        }
        list.push(box);
      }
    }
  }

  const rng = makeRng(12345);
  const rays = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.3;
    const elev = 0.25 + rng() * 0.9;
    rays.push([Math.cos(a) * Math.cos(elev), Math.sin(elev), Math.sin(a) * Math.cos(elev)]);
  }

  const chunkAo = new Map();
  const cs = 250;
  for (const box of boxes) {
    const key = `${Math.floor(box.cx / cs)},${Math.floor(box.cz / cs)}`;
    let hits = 0;
    const gx = Math.floor(box.cx / cell);
    const gz = Math.floor(box.cz / cell);
    const nearby = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const l = grid.get(`${gx + dx},${gz + dz}`);
        if (l) nearby.push(...l);
      }
    }
    for (const [rx, ry, rz] of rays) {
      for (let d = 4; d <= 24; d += 5) {
        const px = box.cx + rx * d;
        const py = 2.0 + ry * d;
        const pz = box.cz + rz * d;
        let hit = false;
        for (const o of nearby) {
          if (o.id === box.id) continue;
          if (px >= o.minX && px <= o.maxX && pz >= o.minZ && pz <= o.maxZ && py <= o.h) {
            hit = true;
            break;
          }
        }
        if (hit) {
          hits += 1;
          break;
        }
      }
    }
    const ao = Math.max(0.35, Math.min(1.0, 1 - hits / rays.length));
    let arr = chunkAo.get(key);
    if (!arr) {
      arr = [];
      chunkAo.set(key, arr);
    }
    arr.push(Math.round(ao * 255));
  }

  const index = {};
  const chunksOut = [];
  let offset = 0;
  for (const [key, arr] of chunkAo) {
    index[key] = { offset, count: arr.length };
    chunksOut.push(Uint8Array.from(arr));
    offset += arr.length;
  }

  const total = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunksOut) {
    total.set(c, pos);
    pos += c.length;
  }

  await fs.mkdir(path.resolve('public/data'), { recursive: true });
  await fs.writeFile(path.resolve('public/data/ao.bin'), total);
  await fs.writeFile(path.resolve('public/data/ao.json'), JSON.stringify({ chunks: index }));
  console.log(`[bakeAO] Baked ${offset} building AO entries across ${chunkAo.size} chunks in ${((performance.now() - t0) / 1000).toFixed(2)}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
