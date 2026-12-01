/* global console */
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const srcDir = resolve('node_modules/three/examples/jsm/libs/basis');
const dstDir = resolve('public/basis');
mkdirSync(dstDir, { recursive: true });

for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  copyFileSync(resolve(srcDir, file), resolve(dstDir, file));
}
console.log('[assets:basis] Copied basis_transcoder.{js,wasm} -> public/basis/');
