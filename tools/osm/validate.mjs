/* global console */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

function assert(cond, msg) {
  if (!cond) throw new Error(`Validation failed: ${msg}`);
}

export function validateWorldJson(filePath = resolve('data/processed/world.json')) {
  const data = JSON.parse(readFileSync(filePath, 'utf8'));

  assert(data && typeof data === 'object', 'root must be object');
  assert(data.meta && typeof data.meta.origin?.lat === 'number', 'meta.origin.lat missing');
  assert(typeof data.meta.origin?.lon === 'number', 'meta.origin.lon missing');
  assert(data.meta.bbox && typeof data.meta.bbox.south === 'number', 'meta.bbox missing');
  assert(typeof data.meta.generatedAt === 'string', 'meta.generatedAt missing');

  assert(Array.isArray(data.lakes) && data.lakes.length > 0, 'lakes must be non-empty array');
  for (const lake of data.lakes) {
    assert(Array.isArray(lake.outer) && lake.outer.length >= 3, 'lake.outer needs >= 3 pts');
    assert(Array.isArray(lake.holes), 'lake.holes must be array');
  }

  assert(Array.isArray(data.roads) && data.roads.length > 0, 'roads must be non-empty array');
  for (const r of data.roads) {
    assert(typeof r.id === 'number', 'road.id must be number');
    assert(r.kind === 'drivable' || r.kind === 'walkway', `invalid road.kind: ${r.kind}`);
    assert(typeof r.highway === 'string', 'road.highway must be string');
    assert(r.name === null || typeof r.name === 'string', 'road.name must be string|null');
    assert(typeof r.width === 'number' && r.width > 0, 'road.width must be > 0');
    assert(typeof r.oneway === 'boolean', 'road.oneway must be boolean');
    assert(typeof r.bridge === 'boolean', 'road.bridge must be boolean');
    assert(typeof r.layer === 'number', 'road.layer must be number');
    assert(typeof r.loop === 'boolean', 'road.loop must be boolean');
    assert(Array.isArray(r.points) && r.points.length >= 2, 'road.points needs >= 2 pts');
  }

  assert(Array.isArray(data.buildings) && data.buildings.length > 0, 'buildings must be non-empty');
  for (const b of data.buildings) {
    assert(typeof b.id === 'number', 'building.id must be number');
    assert(Array.isArray(b.ring) && b.ring.length >= 3, 'building.ring needs >= 3 pts');
    assert(b.levels === null || typeof b.levels === 'number', 'building.levels invalid');
    assert(b.height === null || typeof b.height === 'number', 'building.height invalid');
  }

  assert(Array.isArray(data.lamps), 'lamps must be array');
  assert(Array.isArray(data.trees), 'trees must be array');
  assert(data.loop && Array.isArray(data.loop.roadIds), 'loop.roadIds missing');
  assert(typeof data.loop.lengthMeters === 'number', 'loop.lengthMeters missing');
  assert(typeof data.loop.spawn?.x === 'number', 'loop.spawn.x missing');
  assert(typeof data.loop.spawn?.z === 'number', 'loop.spawn.z missing');
  assert(typeof data.loop.spawn?.headingRad === 'number', 'loop.spawn.headingRad missing');

  console.log('[osm:validate] world.json schema valid.');
}

if (process.argv[1] && resolve(process.argv[1]) === resolve('tools/osm/validate.mjs')) {
  validateWorldJson();
}
