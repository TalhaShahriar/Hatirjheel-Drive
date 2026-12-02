/* global console, process */
import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  const md = await fs.readFile(path.resolve('CREDITS.md'), 'utf8');
  const sections = [];
  let current = { title: 'Hatirjheel Drive', items: ['© OpenStreetMap contributors, data available under the ODbL', 'Not affiliated with any real brand'] };
  sections.push(current);

  for (const line of md.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith('## ')) {
      current = { title: trimmed.slice(3).trim(), items: [] };
      sections.push(current);
    } else if (trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('|---')) {
      current.items.push(trimmed.replace(/^-\s*/, ''));
    }
  }

  await fs.mkdir(path.resolve('public/data'), { recursive: true });
  await fs.writeFile(path.resolve('public/data/credits.json'), JSON.stringify({ sections }, null, 2));
  console.log(`[credits:build] Wrote ${sections.length} sections to public/data/credits.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
