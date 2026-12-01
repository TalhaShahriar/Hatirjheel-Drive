/* global console */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const SIZE = 1600;
const PAD = 60;

function main() {
  const world = JSON.parse(readFileSync(resolve('data/processed/world.json'), 'utf8'));

  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;

  const expand = (pts) => {
    for (const [x, z] of pts) {
      if (x < minX) minX = x;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (z > maxZ) maxZ = z;
    }
  };

  for (const l of world.lakes) expand(l.outer);
  for (const r of world.roads) expand(r.points);

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = (SIZE - PAD * 2) / Math.max(spanX, spanZ);
  const offsetX = PAD + (SIZE - PAD * 2 - spanX * scale) * 0.5 - minX * scale;
  const offsetY = PAD + (SIZE - PAD * 2 - spanZ * scale) * 0.5 - minZ * scale;

  const tx = (x) => (x * scale + offsetX).toFixed(1);
  const ty = (z) => (z * scale + offsetY).toFixed(1);
  const ptsAttr = (pts) => pts.map(([x, z]) => `${tx(x)},${ty(z)}`).join(' ');

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`,
    `<rect width="${SIZE}" height="${SIZE}" fill="#0e141f"/>`,
  ];

  // Buildings (grey)
  parts.push('<g fill="#3b4252" stroke="none">');
  for (const b of world.buildings) {
    parts.push(`<polygon points="${ptsAttr(b.ring)}"/>`);
  }
  parts.push('</g>');

  // Lakes (blue, with holes via evenodd)
  parts.push('<g fill="#1d4e89" fill-rule="evenodd" stroke="#3a7ca5" stroke-width="1.5">');
  for (const l of world.lakes) {
    const outerD = `M ${l.outer.map(([x, z]) => `${tx(x)} ${ty(z)}`).join(' L ')} Z`;
    const holesD = l.holes
      .map((h) => `M ${h.map(([x, z]) => `${tx(x)} ${ty(z)}`).join(' L ')} Z`)
      .join(' ');
    parts.push(`<path d="${outerD} ${holesD}"/>`);
  }
  parts.push('</g>');

  // Walkways (thin white)
  parts.push('<g fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1">');
  for (const r of world.roads) {
    if (r.kind === 'walkway') parts.push(`<polyline points="${ptsAttr(r.points)}"/>`);
  }
  parts.push('</g>');

  // Drivable non-loop roads (orange)
  parts.push('<g fill="none" stroke="#f4a261" stroke-width="2.2" stroke-linecap="round">');
  for (const r of world.roads) {
    if (r.kind === 'drivable' && !r.loop) {
      parts.push(`<polyline points="${ptsAttr(r.points)}"/>`);
    }
  }
  parts.push('</g>');

  // Loop roads (red and thick)
  parts.push('<g fill="none" stroke="#e63946" stroke-width="5.5" stroke-linecap="round">');
  for (const r of world.roads) {
    if (r.loop) parts.push(`<polyline points="${ptsAttr(r.points)}"/>`);
  }
  parts.push('</g>');

  // Spawn (green dot + arrow)
  const sp = world.loop.spawn;
  const sx = Number(tx(sp.x));
  const sy = Number(ty(sp.z));
  const fx = -Math.sin(sp.headingRad);
  const fz = -Math.cos(sp.headingRad);
  const ax = sx + fx * 36;
  const ay = sy + fz * 36;
  parts.push(`<line x1="${sx}" y1="${sy}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="#2ec4b6" stroke-width="4"/>`);
  parts.push(`<circle cx="${sx}" cy="${sy}" r="8" fill="#2ec4b6" stroke="#ffffff" stroke-width="2"/>`);

  parts.push('</svg>');
  const svg = parts.join('\n');

  const svgPath = resolve('data/processed/preview.svg');
  writeFileSync(svgPath, svg);
  console.log('[osm:preview] Wrote data/processed/preview.svg');

  return svg;
}

async function renderPng(svg) {
  mkdirSync(resolve('docs/shots'), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    await page.setContent(`<html><body style="margin:0;background:#0e141f;">${svg}</body></html>`);
    await page.screenshot({ path: resolve('docs/shots/preview.png') });
    console.log('[osm:preview] Wrote docs/shots/preview.png');
  } finally {
    await browser.close();
  }
}

const svg = main();
await renderPng(svg);
