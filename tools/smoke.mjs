/**
 * Headless smoke test using Playwright + SwiftShader WebGL2.
 * Note: FPS from software rendering is meaningless; only draw calls, triangles,
 * errors, and the rendered screenshot matter.
 */
/* global console, fetch, setTimeout, window */
import { execSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright';

const ALL_CAMS = ['spawn', 'lake', 'bridge', 'skyline', 'street'];

function parseArgs(argv) {
  const opts = {
    cam: 'spawn',
    out: '',
    quality: 'low',
    wait: 3,
    width: 1280,
    height: 720,
    port: 4173,
    extra: '',
    nobuild: false,
    all: false,
  };

  for (const arg of argv) {
    if (arg === '--nobuild') opts.nobuild = true;
    else if (arg === '--all') opts.all = true;
    else if (arg.startsWith('--cam=')) opts.cam = arg.slice(6);
    else if (arg.startsWith('--out=')) opts.out = arg.slice(6);
    else if (arg.startsWith('--quality=')) opts.quality = arg.slice(10);
    else if (arg.startsWith('--wait=')) opts.wait = Number(arg.slice(7)) || 3;
    else if (arg.startsWith('--width=')) opts.width = Number(arg.slice(8)) || 1280;
    else if (arg.startsWith('--height=')) opts.height = Number(arg.slice(9)) || 720;
    else if (arg.startsWith('--port=')) opts.port = Number(arg.slice(7)) || 4173;
    else if (arg.startsWith('--extra=')) opts.extra = arg.slice(8).replace(/^\?/, '');
  }

  if (!opts.out) opts.out = opts.cam;
  return opts;
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not respond within ${timeoutMs} ms`);
}

async function runCam(browser, baseUrl, opts, cam, outName) {
  const extraPart = opts.extra ? `&${opts.extra}` : '';
  const url = `${baseUrl}/?smoke=1&renderer=webgl&quality=${opts.quality}&cam=${encodeURIComponent(cam)}${extraPart}`;
  const page = await browser.newPage({ viewport: { width: opts.width, height: opts.height } });
  const consoleErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => Boolean(window.__game && window.__game.ready === true),
      undefined,
      { timeout: 120000 },
    );

    if (opts.all) {
      const registered = await page.evaluate(() => window.__game?.bookmarks ?? []);
      if (!registered.includes(cam)) {
        console.warn(`[smoke] Skipping unregistered cam "${cam}"`);
        return { skipped: true, ok: true };
      }
    }

    await page.waitForTimeout(opts.wait * 1000);

    mkdirSync(resolve('docs/shots'), { recursive: true });
    const outPath = resolve(`docs/shots/${outName}.png`);
    const latestPath = resolve('docs/shots/latest.png');
    await page.screenshot({ path: outPath });
    copyFileSync(outPath, latestPath);

    const report = await page.evaluate(() => {
      const g = window.__game;
      return {
        backend: g?.backend ?? 'unknown',
        stats: {
          drawCalls: g?.stats.drawCalls ?? 0,
          triangles: g?.stats.triangles ?? 0,
          geometries: g?.stats.geometries ?? 0,
          textures: g?.stats.textures ?? 0,
        },
        speedKmh: g?.car.speedKmh ?? 0,
        carPos: g?.car.position ?? [0, 0, 0],
        handling: g?.handling,
        errors: g?.errors ?? ['missing window.__game'],
      };
    });

    for (const err of consoleErrors) {
      console.error(`[page console.error] ${err}`);
    }
    console.log(JSON.stringify(report));

    const ok = report.errors.length === 0 && consoleErrors.length === 0;
    return { skipped: false, ok };
  } finally {
    await page.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.nobuild) {
    execSync('npm run build', { stdio: 'inherit' });
  }

  const viteBin = resolve('node_modules/vite/bin/vite.js');
  const server = spawn(process.execPath, [viteBin, 'preview', '--port', String(opts.port), '--strictPort'], {
    stdio: 'ignore',
  });

  const baseUrl = `http://localhost:${opts.port}`;
  let exitCode = 0;

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--enable-webgl',
      ],
    });

    try {
      if (opts.all) {
        for (const cam of ALL_CAMS) {
          const res = await runCam(browser, baseUrl, opts, cam, cam);
          if (!res.ok) exitCode = 1;
        }
      } else {
        const res = await runCam(browser, baseUrl, opts, opts.cam, opts.out);
        if (!res.ok) exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.error('[smoke] Fatal error:', err instanceof Error ? err.message : err);
    exitCode = 1;
  } finally {
    server.kill();
  }

  process.exit(exitCode);
}

main();
