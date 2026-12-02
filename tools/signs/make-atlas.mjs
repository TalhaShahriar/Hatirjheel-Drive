/* global window, Buffer, console, process */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const SIGNS = [
  'নিউ মদিনা স্টোর',
  'ঢাকা ফার্মেসী',
  'সোনালী ইলেকট্রনিক্স',
  'আল-আমিন হোটেল',
  'রহমান টেইলার্স',
  'মা ডেন্টাল কেয়ার',
  'তাজ মোবাইল সেন্টার',
  'বিসমিল্লাহ বেকারী',
  'Star Cafe',
  'City Opticals',
  'Green Book Corner',
  'Nova Tailors',
  'পদ্মা বুক হাউস',
  'মেঘনা সুইটস',
  'যমুনা হার্ডওয়্যার',
  'করতোয়া ফ্যাশন',
  'শাপলা কম্পিউটার্স',
  'সূর্যমুখী জুয়েলার্স',
  'বন্ধু টি স্টল',
  'রয়েল বিরিয়ানি হাউস',
  'প্রভাতি জেনারেল স্টোর',
  'নীল আকাশ ট্রাভেলস',
  'আশা লন্ড্রি সার্ভিস',
  'একতা মোটর পার্টস',
  'Metro Pharmacy',
  'Crescent Bakery',
  'Lakeside Grill',
  'Apex Electronics',
  'Bengal Fabrics',
  'Skyline Studio',
  'Lotus Hardware',
  'Dawn Stationery',
];

const BG_COLORS = [
  '#b71c1c',
  '#0d47a1',
  '#1b5e20',
  '#e65100',
  '#4a148c',
  '#006064',
  '#880e4f',
  '#263238',
];

async function main() {
  const outDir = path.resolve('public/assets/signs');
  await fs.mkdir(outDir, { recursive: true });

  const font400 = pathToFileURL(
    path.resolve('node_modules/@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-700-normal.woff2'),
  ).href;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: 'NotoSansBengali';
    src: url('${font400}') format('woff2');
    font-weight: 700;
  }
  body { margin: 0; background: #000; }
</style>
</head>
<body>
<canvas id="c" width="2048" height="2048"></canvas>
<script>
  window.renderAtlas = async (signs, bgs) => {
    await document.fonts.ready;
    const c = document.getElementById('c');
    const ctx = c.getContext('2d');
    const cols = 4, w = 512, h = 128;
    const rects = [];
    signs.forEach((label, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = col * w;
      const y = row * h;
      ctx.fillStyle = bgs[i % bgs.length];
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = i % 2 === 0 ? '#ffe066' : '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
      ctx.fillStyle = i % 2 === 0 ? '#fff59d' : '#ffffff';
      ctx.font = 'bold 40px NotoSansBengali, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w / 2, y + h / 2, w - 36);
      const u0 = x / 2048;
      const u1 = (x + w) / 2048;
      const vTop = 1 - y / 2048;
      const vBot = 1 - (y + h) / 2048;
      rects.push({ index: i, label, u0, v0: vBot, u1, v1: vTop });
    });
    return { dataUrl: c.toDataURL('image/png'), rects };
  };
</script>
</body>
</html>`;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    const result = await page.evaluate(
      ({ signs, bgs }) => window.renderAtlas(signs, bgs),
      { signs: SIGNS, bgs: BG_COLORS },
    );
    const base64 = result.dataUrl.replace(/^data:image\/png;base64,/, '');
    await fs.writeFile(path.join(outDir, 'atlas.png'), Buffer.from(base64, 'base64'));
    await fs.writeFile(path.join(outDir, 'atlas.json'), JSON.stringify(result.rects, null, 2));
    console.log(`[signs:atlas] Wrote ${result.rects.length} signs to ${outDir}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
