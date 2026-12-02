/* global console */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const WHEEL_PATTERN = /wheel|tyre|tire|rim/i;

function printNode(node, depth = 0) {
  const indent = '  '.repeat(depth);
  const mesh = node.getMesh();
  let tris = 0;
  if (mesh) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      tris += idx ? idx.getCount() / 3 : pos ? pos.getCount() / 3 : 0;
    }
  }
  const name = node.getName() || '(unnamed)';
  const tag = WHEEL_PATTERN.test(name) ? ' [WHEEL?]' : '';
  console.log(`${indent}- ${name}${mesh ? ` (${Math.round(tris)} tris)` : ''}${tag}`);
  for (const child of node.listChildren()) {
    printNode(child, depth + 1);
  }
  return tris;
}

async function main() {
  const target = resolve(process.argv[2] ?? 'assets-src/car/car.glb');
  if (!existsSync(target)) {
    console.log(`[inspectCar] No file at ${target}. Using procedural supercar fallback.`);
    return;
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(target);
  let totalTris = 0;

  for (const scene of doc.getRoot().listScenes()) {
    console.log(`Scene: ${scene.getName() || '(default)'}`);
    for (const child of scene.listChildren()) {
      totalTris += printNode(child, 1);
    }
  }

  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      if (!idx && pos) totalTris += pos.getCount() / 3;
    }
  }
  console.log(`[inspectCar] Total triangles: ${Math.round(totalTris)}`);
}

main().catch((err) => {
  console.error('[inspectCar] Failed:', err);
  process.exit(1);
});
