/* global console */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  meshopt,
  prune,
  resample,
  simplify,
  weld,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

function hasToktx() {
  try {
    execSync('toktx --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function walkGlbs(dir, out = []) {
  if (!existsSync(dir)) return out;
  const entries = readdirSync(dir, { withFileTypes: true });
  if (entries.some((e) => e.isFile() && e.name === '.skip')) return out;
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkGlbs(full, out);
    else if (entry.isFile() && extname(entry.name).toLowerCase() === '.glb') out.push(full);
  }
  return out;
}

async function resizeTextures(doc, maxEdge, useToktx) {
  const textures = doc.getRoot().listTextures();
  if (textures.length === 0) return;

  if (!useToktx) {
    console.warn('[assets:optimize] toktx not found: keeping resized WebP/PNG textures');
  }

  for (const tex of textures) {
    const img = tex.getImage();
    if (!img) continue;
    const sharpImg = sharp(img).resize(maxEdge, maxEdge, {
      fit: 'inside',
      withoutEnlargement: true,
    });
    const webpBuf = await sharpImg.webp({ quality: 85 }).toBuffer();
    tex.setImage(new Uint8Array(webpBuf));
    tex.setMimeType('image/webp');
  }
}

async function main() {
  const srcRoot = resolve('assets-src');
  const dstRoot = resolve('public/assets');
  const files = walkGlbs(srcRoot);

  if (files.length === 0) {
    console.log('[assets:optimize] No .glb files found in assets-src.');
    return;
  }

  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  const useToktx = hasToktx();

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

  for (const srcPath of files) {
    const rel = relative(srcRoot, srcPath);
    const dstPath = join(dstRoot, rel);
    mkdirSync(dirname(dstPath), { recursive: true });

    const doc = await io.read(srcPath);
    const transforms = [dedup(), prune(), weld()];

    const optPath = `${srcPath}.opt.json`;
    const altOptPath = srcPath.replace(/\.glb$/i, '.opt.json');
    const sidecar = existsSync(optPath) ? optPath : existsSync(altOptPath) ? altOptPath : null;
    if (sidecar) {
      const opts = JSON.parse(readFileSync(sidecar, 'utf8'));
      if (typeof opts.simplifyRatio === 'number') {
        transforms.push(simplify({ simplifier: MeshoptSimplifier, ratio: opts.simplifyRatio }));
      }
    }

    transforms.push(resample());
    await doc.transform(...transforms);

    const normRel = rel.replace(/\\/g, '/').toLowerCase();
    const maxEdge = /(^|\/)(hero|car)\//.test(normRel) ? 2048 : 1024;
    await resizeTextures(doc, maxEdge, useToktx);

    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await io.write(dstPath, doc);
    console.log(`[assets:optimize] ${rel} -> public/assets/${rel.replace(/\\/g, '/')}`);
  }
}

main().catch((err) => {
  console.error('[assets:optimize] Failed:', err);
  process.exit(1);
});
