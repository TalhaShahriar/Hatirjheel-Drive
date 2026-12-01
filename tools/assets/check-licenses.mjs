/* global console */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import process from 'node:process';

const ALLOWED_LICENSES = new Set([
  'CC0',
  'CC-BY-4.0',
  'CC-BY-3.0',
  'OFL-1.1',
  'ODbL-1.0',
  'MIT',
  'Apache-2.0',
]);

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function readAssetsCsv(csvPath) {
  const raw = readFileSync(csvPath, 'utf8').trim();
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const header = parseCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const vals = parseCsvLine(lines[i]);
    const row = {};
    for (let c = 0; c < header.length; c += 1) {
      row[header[c]] = vals[c] ?? '';
    }
    rows.push(row);
  }
  return rows;
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (
      entry.isFile() &&
      entry.name !== '.gitkeep' &&
      entry.name !== '.skip' &&
      !entry.name.endsWith('.opt.json')
    ) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  const root = resolve('.');
  const rows = readAssetsCsv(resolve('assets.csv'));
  const problems = [];

  for (const row of rows) {
    if (!ALLOWED_LICENSES.has(row.license)) {
      problems.push({
        file: row.file_path || row.name,
        issue: `Disallowed or missing license: "${row.license}"`,
      });
    }
  }

  const assetFiles = [...walkFiles(resolve('assets-src')), ...walkFiles(resolve('public/assets'))];
  for (const absPath of assetFiles) {
    const rel = relative(root, absPath).replace(/\\/g, '/');
    const match = rows.find((r) => {
      const fp = (r.file_path ?? '').replace(/\\/g, '/');
      return fp.length > 0 && (rel === fp || rel.endsWith(fp));
    });
    if (!match) {
      problems.push({ file: rel, issue: 'Missing row in assets.csv' });
    } else if (!ALLOWED_LICENSES.has(match.license)) {
      problems.push({ file: rel, issue: `Disallowed license: "${match.license}"` });
    }
  }

  if (problems.length > 0) {
    console.error('[assets:check] License check failed:');
    console.table(problems);
    process.exit(1);
  }

  console.log(
    `[assets:check] OK (${rows.length} CSV rows, ${assetFiles.length} asset files verified).`,
  );
}

main();
