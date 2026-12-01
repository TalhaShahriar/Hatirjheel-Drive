/* global console */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateWorldJson } from './validate.mjs';

const DRIVABLE_SET = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'service',
]);

const WALKWAY_SET = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'steps']);

const round2 = (n) => Math.round(n * 100) / 100;
const ptKey = (p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;

function ringAreaLatLon(ring) {
  if (ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const ax = a.lon * 111320 * Math.cos((a.lat * Math.PI) / 180);
    const az = -a.lat * 110574;
    const bx = b.lon * 111320 * Math.cos((b.lat * Math.PI) / 180);
    const bz = -b.lat * 110574;
    sum += ax * bz - bx * az;
  }
  return Math.abs(sum) * 0.5;
}

function ringCentroidLatLon(ring) {
  let lat = 0;
  let lon = 0;
  for (const p of ring) {
    lat += p.lat;
    lon += p.lon;
  }
  return { lat: lat / ring.length, lon: lon / ring.length };
}

function stitchSegments(segments) {
  const unused = segments.map((s) => s.slice()).filter((s) => s.length >= 2);
  const rings = [];

  while (unused.length > 0) {
    const current = unused.pop();
    let changed = true;
    while (changed) {
      changed = false;
      const head = ptKey(current[0]);
      const tail = ptKey(current[current.length - 1]);
      if (head === tail && current.length >= 4) break;

      for (let i = 0; i < unused.length; i += 1) {
        const seg = unused[i];
        const sHead = ptKey(seg[0]);
        const sTail = ptKey(seg[seg.length - 1]);
        if (sHead === tail) {
          current.push(...seg.slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        }
        if (sTail === tail) {
          seg.reverse();
          current.push(...seg.slice(1));
          unused.splice(i, 1);
          changed = true;
          break;
        }
        if (sTail === head) {
          current.unshift(...seg.slice(0, -1));
          unused.splice(i, 1);
          changed = true;
          break;
        }
        if (sHead === head) {
          seg.reverse();
          current.unshift(...seg.slice(0, -1));
          unused.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (current.length >= 3) {
      if (ptKey(current[0]) === ptKey(current[current.length - 1])) {
        current.pop();
      }
      if (current.length >= 3) rings.push(current);
    }
  }
  return rings;
}

function projectRing(ring, lat0, lon0, cosLat0) {
  const out = [];
  for (const p of ring) {
    const x = round2((p.lon - lon0) * cosLat0 * 111320);
    const z = round2(-(p.lat - lat0) * 110574);
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== x || prev[1] !== z) {
      out.push([x, z]);
    }
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) out.pop();
  }
  return out;
}

function areaMeters(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function pointSegDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-9) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToRing(px, pz, ring) {
  let minD = Infinity;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const d = pointSegDist(px, pz, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function douglasPeucker(pts, tol) {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDist = -1;
  let index = 0;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = pointSegDist(pts[i][0], pts[i][1], first[0], first[1], last[0], last[1]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > tol) {
    const left = douglasPeucker(pts.slice(0, index + 1), tol);
    const right = douglasPeucker(pts.slice(index), tol);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function resamplePolyline(pts, spacing) {
  if (pts.length < 2) return pts;
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i += 1) {
    let ax = pts[i - 1][0];
    let az = pts[i - 1][1];
    const bx = pts[i][0];
    const bz = pts[i][1];
    let segLen = Math.hypot(bx - ax, bz - az);
    while (carry + segLen >= spacing && segLen > 1e-6) {
      const need = spacing - carry;
      const t = need / segLen;
      ax += (bx - ax) * t;
      az += (bz - az) * t;
      out.push([round2(ax), round2(az)]);
      segLen -= need;
      carry = 0;
    }
    carry += segLen;
  }
  const end = pts[pts.length - 1];
  const last = out[out.length - 1];
  if (last[0] !== end[0] || last[1] !== end[1]) {
    out.push(end);
  }
  return out;
}

function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
}

function roadWidth(highway, tags) {
  if (tags.lanes) {
    const lanes = Number(tags.lanes);
    if (Number.isFinite(lanes) && lanes > 0) return lanes * 3.5;
  }
  if (highway.startsWith('motorway') || highway.startsWith('trunk')) return 14;
  if (highway.startsWith('primary')) return 12;
  if (highway.startsWith('secondary')) return 10;
  if (highway.startsWith('tertiary')) return 8;
  if (highway === 'residential' || highway === 'unclassified') return 6;
  if (highway === 'service') return 4;
  return 3;
}

function mergeRoads(roadWays) {
  const groups = new Map();
  for (const w of roadWays) {
    const key = `${w.highway}|${w.name ?? ''}|${w.oneway}|${w.bridge}|${w.layer}`;
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
    }
    list.push(w);
  }

  const merged = [];
  for (const list of groups.values()) {
    const endpointCounts = new Map();
    for (const w of list) {
      const a = ptKey(w.geom[0]);
      const b = ptKey(w.geom[w.geom.length - 1]);
      endpointCounts.set(a, (endpointCounts.get(a) ?? 0) + 1);
      endpointCounts.set(b, (endpointCounts.get(b) ?? 0) + 1);
    }

    const active = list.map((w) => ({ ...w, geom: w.geom.slice(), dead: false }));
    for (let i = 0; i < active.length; i += 1) {
      const cur = active[i];
      if (cur.dead) continue;
      let extended = true;
      while (extended) {
        extended = false;
        const head = ptKey(cur.geom[0]);
        const tail = ptKey(cur.geom[cur.geom.length - 1]);
        if (head === tail) break;

        for (let j = 0; j < active.length; j += 1) {
          if (i === j || active[j].dead) continue;
          const other = active[j];
          const oHead = ptKey(other.geom[0]);
          const oTail = ptKey(other.geom[other.geom.length - 1]);

          if (tail === oHead && endpointCounts.get(tail) === 2) {
            cur.geom.push(...other.geom.slice(1));
            other.dead = true;
            extended = true;
            break;
          }
          if (tail === oTail && endpointCounts.get(tail) === 2 && !cur.oneway) {
            cur.geom.push(...other.geom.slice(0, -1).reverse());
            other.dead = true;
            extended = true;
            break;
          }
          if (head === oTail && endpointCounts.get(head) === 2) {
            cur.geom.unshift(...other.geom.slice(0, -1));
            other.dead = true;
            extended = true;
            break;
          }
          if (head === oHead && endpointCounts.get(head) === 2 && !cur.oneway) {
            cur.geom.unshift(...other.geom.slice(1).reverse());
            other.dead = true;
            extended = true;
            break;
          }
        }
      }
      merged.push(cur);
    }
  }
  return merged;
}

function main() {
  const raw = JSON.parse(readFileSync(resolve('data/raw/hatirjheel.osm.json'), 'utf8'));
  const bbox = JSON.parse(readFileSync(resolve('data/raw/bbox.json'), 'utf8'));
  const elements = Array.isArray(raw.elements) ? raw.elements : [];

  // 1. Collect water polygons
  const waterPolys = [];
  for (const el of elements) {
    const tags = el?.tags;
    if (!tags) continue;
    const isWater = tags.natural === 'water' || Boolean(tags.water);
    if (!isWater) continue;

    if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
      waterPolys.push({ outer: el.geometry, holes: [], area: ringAreaLatLon(el.geometry) });
    } else if (el.type === 'relation' && Array.isArray(el.members)) {
      const outerSegs = [];
      const innerSegs = [];
      for (const m of el.members) {
        if (m.type === 'way' && Array.isArray(m.geometry) && m.geometry.length >= 2) {
          if (m.role === 'inner') innerSegs.push(m.geometry);
          else outerSegs.push(m.geometry);
        }
      }
      const outers = stitchSegments(outerSegs);
      const inners = stitchSegments(innerSegs);
      if (outers.length > 0) {
        outers.sort((a, b) => ringAreaLatLon(b) - ringAreaLatLon(a));
        waterPolys.push({
          outer: outers[0],
          holes: [...outers.slice(1), ...inners],
          area: ringAreaLatLon(outers[0]),
        });
      }
    }
  }

  waterPolys.sort((a, b) => b.area - a.area);
  const mainLakeRaw = waterPolys[0];
  if (!mainLakeRaw) throw new Error('No water polygons found in OSM data');

  const origin = ringCentroidLatLon(mainLakeRaw.outer);
  const cosLat0 = Math.cos((origin.lat * Math.PI) / 180);

  const mainLake = {
    outer: projectRing(mainLakeRaw.outer, origin.lat, origin.lon, cosLat0),
    holes: mainLakeRaw.holes
      .map((h) => projectRing(h, origin.lat, origin.lon, cosLat0))
      .filter((h) => h.length >= 3),
  };

  const lakes = [mainLake];
  for (let i = 1; i < waterPolys.length; i += 1) {
    const wp = waterPolys[i];
    if (wp.area <= 2000) continue;
    const outer = projectRing(wp.outer, origin.lat, origin.lon, cosLat0);
    if (outer.length < 3) continue;
    let minDist = Infinity;
    for (const p of outer) {
      const d = distToRing(p[0], p[1], mainLake.outer);
      if (d < minDist) minDist = d;
    }
    if (minDist <= 400) {
      lakes.push({
        outer,
        holes: wp.holes
          .map((h) => projectRing(h, origin.lat, origin.lon, cosLat0))
          .filter((h) => h.length >= 3),
      });
    }
  }

  // 2. Roads
  const rawRoads = [];
  for (const el of elements) {
    if (el.type !== 'way' || !el.tags?.highway || !Array.isArray(el.geometry)) continue;
    const hw = el.tags.highway;
    const kind = DRIVABLE_SET.has(hw) ? 'drivable' : WALKWAY_SET.has(hw) ? 'walkway' : null;
    if (!kind || el.geometry.length < 2) continue;
    const bridge = Boolean(el.tags.bridge && el.tags.bridge !== 'no');
    const parsedLayer = el.tags.layer !== undefined ? Number(el.tags.layer) : NaN;
    const layer = Number.isFinite(parsedLayer) ? parsedLayer : bridge ? 1 : 0;
    const oneway = el.tags.oneway === 'yes' || el.tags.oneway === '1' || el.tags.oneway === 'true';
    rawRoads.push({
      id: el.id,
      kind,
      highway: hw,
      name: el.tags.name ?? null,
      width: roadWidth(hw, el.tags),
      oneway,
      bridge,
      layer,
      geom: el.geometry,
    });
  }

  const mergedRoads = mergeRoads(rawRoads);
  const roads = [];
  for (const r of mergedRoads) {
    const projected = r.geom.map((p) => [
      round2((p.lon - origin.lon) * cosLat0 * 111320),
      round2(-(p.lat - origin.lat) * 110574),
    ]);
    const simplified = douglasPeucker(projected, 0.5);
    const resampled = resamplePolyline(simplified, 2);
    if (resampled.length < 2) continue;

    let loop = false;
    if (r.kind === 'drivable') {
      let nearCount = 0;
      for (const p of resampled) {
        if (distToRing(p[0], p[1], mainLake.outer) <= 120) nearCount += 1;
      }
      loop = nearCount / resampled.length >= 0.6;
    }

    roads.push({
      id: r.id,
      kind: r.kind,
      highway: r.highway,
      name: r.name,
      width: r.width,
      oneway: r.oneway,
      bridge: r.bridge,
      layer: r.layer,
      loop,
      points: resampled,
    });
  }

  // 3. Buildings
  const buildings = [];
  for (const el of elements) {
    if (el.type !== 'way' || !el.tags?.building || !Array.isArray(el.geometry)) continue;
    const ring = projectRing(el.geometry, origin.lat, origin.lon, cosLat0);
    if (ring.length < 3 || areaMeters(ring) < 15) continue;
    const lvl = el.tags['building:levels'] ? Number(el.tags['building:levels']) : NaN;
    const hRaw = el.tags.height ? parseFloat(String(el.tags.height)) : NaN;
    buildings.push({
      id: el.id,
      ring,
      levels: Number.isFinite(lvl) ? lvl : null,
      height: Number.isFinite(hRaw) ? hRaw : null,
    });
  }

  // 4. Lamps & trees
  const lamps = [];
  const trees = [];
  for (const el of elements) {
    if (el.type !== 'node' || el.lat === undefined || el.lon === undefined) continue;
    const x = round2((el.lon - origin.lon) * cosLat0 * 111320);
    const z = round2(-(el.lat - origin.lat) * 110574);
    if (el.tags?.highway === 'street_lamp') lamps.push([x, z]);
    else if (el.tags?.natural === 'tree') trees.push([x, z]);
  }

  // 5. Loop metadata & spawn
  const loopRoads = roads.filter((r) => r.loop);
  const loopRoadIds = loopRoads.map((r) => r.id);
  const loopLengthMeters = round2(loopRoads.reduce((sum, r) => sum + polylineLength(r.points), 0));

  let longest = loopRoads[0];
  for (const lr of loopRoads) {
    if (!longest || polylineLength(lr.points) > polylineLength(longest.points)) {
      longest = lr;
    }
  }

  let spawn = { x: 0, z: 0, headingRad: 0 };
  if (longest && longest.points.length >= 2) {
    let chosenIdx = 0;
    for (let i = 0; i < longest.points.length - 1; i += 1) {
      const p = longest.points[i];
      let clear = true;
      for (const b of buildings) {
        if (distToRing(p[0], p[1], b.ring) < 20) {
          clear = false;
          break;
        }
      }
      if (clear) {
        chosenIdx = i;
        break;
      }
    }
    const a = longest.points[chosenIdx];
    const b = longest.points[Math.min(chosenIdx + 1, longest.points.length - 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    spawn = { x: a[0], z: a[1], headingRad: round2(Math.atan2(-dx, -dz)) };
  }

  const world = {
    meta: {
      origin: { lat: Number(origin.lat.toFixed(6)), lon: Number(origin.lon.toFixed(6)) },
      bbox: { south: bbox.south, west: bbox.west, north: bbox.north, east: bbox.east },
      generatedAt: new Date().toISOString(),
    },
    lakes,
    roads,
    buildings,
    lamps,
    trees,
    loop: {
      roadIds: loopRoadIds,
      lengthMeters: loopLengthMeters,
      spawn,
    },
  };

  mkdirSync(resolve('data/processed'), { recursive: true });
  const outPath = resolve('data/processed/world.json');
  writeFileSync(outPath, JSON.stringify(world));

  // Bounds & connectivity warnings
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const r of roads) {
    for (const p of r.points) {
      minX = Math.min(minX, p[0]);
      minZ = Math.min(minZ, p[1]);
      maxX = Math.max(maxX, p[0]);
      maxZ = Math.max(maxZ, p[1]);
    }
  }

  console.log('[osm:process] Summary:');
  console.log(`  lakes: ${lakes.length}, roads: ${roads.length} (loop: ${loopRoads.length}), buildings: ${buildings.length}, lamps: ${lamps.length}, trees: ${trees.length}`);
  console.log(`  loop length: ${loopLengthMeters} m`);
  console.log(`  bounds (m): [${round2(minX)}, ${round2(minZ)}] .. [${round2(maxX)}, ${round2(maxZ)}]`);
  if (loopLengthMeters < 3000) {
    console.warn(`[osm:process] WARNING: loop length (${loopLengthMeters} m) is under 3000 m.`);
  }

  validateWorldJson(outPath);
}

main();
