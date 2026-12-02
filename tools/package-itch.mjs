/* global console, process */
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  execSync('npm run build', {
    stdio: 'inherit',
    env: { ...process.env, VITE_BASE: './' },
  });

  const outDir = path.resolve('release');
  await fs.mkdir(outDir, { recursive: true });
  const zipPath = path.join(outDir, 'hatirjheel-drive-v1.0.zip');
  await fs.rm(zipPath, { force: true });

  if (process.platform === 'win32') {
    execSync(
      `powershell -NoProfile -Command "Compress-Archive -Path 'dist\\*' -DestinationPath '${zipPath}' -Force"`,
      { stdio: 'inherit' },
    );
  } else {
    execSync(`cd dist && zip -r "${zipPath}" .`, { stdio: 'inherit' });
  }

  const stat = await fs.stat(zipPath);
  console.log(`[package:itch] Created ${zipPath} (${(stat.size / 1048576).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
