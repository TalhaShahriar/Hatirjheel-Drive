/* global console */
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync(resolve('public/data'), { recursive: true });
copyFileSync(resolve('data/processed/world.json'), resolve('public/data/world.json'));
console.log('[osm:publish] Copied data/processed/world.json -> public/data/world.json');
