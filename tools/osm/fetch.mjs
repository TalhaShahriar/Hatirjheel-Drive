/* global console, fetch, setTimeout, URLSearchParams */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const PRIMARY_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const MIRROR_ENDPOINT = 'https://overpass.kumi.systems/api/interpreter';
const USER_AGENT = 'hatirjheel-drive/0.1 (hobby game)';
const FALLBACK_BBOX = { south: 23.738, west: 90.395, north: 23.772, east: 90.428 };
const BACKOFF_MS = [5000, 10000, 20000];

const STAGE1_QUERY = `[out:json][timeout:60];
(
  way["name"~"Hatirjheel|হাতিরঝিল"]["natural"="water"];
  relation["name"~"Hatirjheel|হাতিরঝিল"]["natural"="water"];
  way["name"~"Hatirjheel|হাতিরঝিল"]["water"];
  relation["name"~"Hatirjheel|হাতিরঝিল"]["water"];
);
out bb;`;

function buildStage2Query(bbox) {
  return `[out:json][timeout:180];
(
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|service|footway|pedestrian|path|cycleway|steps)$"](${bbox});
  way["natural"="water"](${bbox});
  relation["natural"="water"](${bbox});
  way["water"](${bbox});
  way["building"](${bbox});
  way["leisure"~"park|garden|pitch|playground"](${bbox});
  way["landuse"="grass"](${bbox});
  node["highway"="street_lamp"](${bbox});
  node["natural"="tree"](${bbox});
);
out body geom;`;
}

async function postOverpass(endpoint, query) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'User-Agent': USER_AGENT,
    },
    body: new URLSearchParams({ data: query }).toString(),
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} from ${endpoint}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function fetchWithRetries(query) {
  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const endpoint = attempt === maxAttempts ? MIRROR_ENDPOINT : PRIMARY_ENDPOINT;
    try {
      return await postOverpass(endpoint, query);
    } catch (err) {
      const status = err && typeof err === 'object' && 'status' in err ? err.status : 0;
      const retryable = status === 429 || status === 504 || status === 0;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = BACKOFF_MS[attempt - 1] ?? 20000;
      console.warn(
        `[osm:fetch] Attempt ${attempt}/${maxAttempts} failed (${err instanceof Error ? err.message : err}); retrying in ${delayMs / 1000}s...`,
      );
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error('Exhausted Overpass attempts');
}

async function resolveBoundingBox() {
  try {
    const data = await postOverpass(PRIMARY_ENDPOINT, STAGE1_QUERY);
    const elements = Array.isArray(data?.elements) ? data.elements : [];
    let south = Infinity;
    let west = Infinity;
    let north = -Infinity;
    let east = -Infinity;

    for (const el of elements) {
      if (!el?.bounds) continue;
      south = Math.min(south, el.bounds.minlat);
      west = Math.min(west, el.bounds.minlon);
      north = Math.max(north, el.bounds.maxlat);
      east = Math.max(east, el.bounds.maxlon);
    }

    if (Number.isFinite(south) && Number.isFinite(west)) {
      const centerLat = (south + north) * 0.5;
      const dLat = 250 / 110574;
      const dLon = 250 / (111320 * Math.cos((centerLat * Math.PI) / 180));
      return {
        south: Number((south - dLat).toFixed(6)),
        west: Number((west - dLon).toFixed(6)),
        north: Number((north + dLat).toFixed(6)),
        east: Number((east + dLon).toFixed(6)),
      };
    }
    console.warn('[osm:fetch] Stage 1 returned no bounds; using fallback bbox.');
  } catch (err) {
    console.warn(
      `[osm:fetch] Stage 1 failed (${err instanceof Error ? err.message : err}); using fallback bbox.`,
    );
  }
  return { ...FALLBACK_BBOX };
}

function summarize(elements) {
  const roadsByHighway = {};
  let waterWays = 0;
  let waterRelations = 0;
  let buildings = 0;
  let lamps = 0;
  let trees = 0;
  let leisure = 0;
  let grass = 0;

  for (const el of elements) {
    const tags = el?.tags;
    if (!tags) continue;
    if (el.type === 'way' && tags.highway) {
      roadsByHighway[tags.highway] = (roadsByHighway[tags.highway] ?? 0) + 1;
    }
    if (el.type === 'way' && (tags.natural === 'water' || tags.water)) waterWays += 1;
    if (el.type === 'relation' && tags.natural === 'water') waterRelations += 1;
    if (el.type === 'way' && tags.building) buildings += 1;
    if (el.type === 'node' && tags.highway === 'street_lamp') lamps += 1;
    if (el.type === 'node' && tags.natural === 'tree') trees += 1;
    if (el.type === 'way' && tags.leisure) leisure += 1;
    if (el.type === 'way' && tags.landuse === 'grass') grass += 1;
  }

  console.log('[osm:fetch] Feature counts:');
  console.log('  roads (by highway):', roadsByHighway);
  console.log(`  water ways: ${waterWays}, water relations: ${waterRelations}`);
  console.log(`  buildings: ${buildings}`);
  console.log(`  lamps: ${lamps}, trees: ${trees}`);
  console.log(`  leisure: ${leisure}, grass: ${grass}`);
}

async function main() {
  const bbox = await resolveBoundingBox();
  console.log(`[osm:fetch] Final bbox: ${JSON.stringify(bbox)}`);

  const bboxStr = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const query = buildStage2Query(bboxStr);
  const osmData = await fetchWithRetries(query);

  mkdirSync(resolve('data/raw'), { recursive: true });
  writeFileSync(resolve('data/raw/hatirjheel.osm.json'), JSON.stringify(osmData));
  writeFileSync(
    resolve('data/raw/bbox.json'),
    JSON.stringify({ ...bbox, fetchedAt: new Date().toISOString() }, null, 2),
  );

  summarize(Array.isArray(osmData?.elements) ? osmData.elements : []);
  console.log('[osm:fetch] Saved data/raw/hatirjheel.osm.json and data/raw/bbox.json');
}

main().catch((err) => {
  console.error('[osm:fetch] Fatal error:', err);
  process.exit(1);
});
