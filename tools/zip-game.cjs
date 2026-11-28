'use strict';
// Zips the packed game (dist/win-unpacked, from `npm run build:game`) into dist/release/DEADRAW-Windows.zip,
// the file the launcher downloads. The asset name must match launcher/config.json.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const { asset } = JSON.parse(fs.readFileSync(path.join(root, 'launcher', 'config.json'), 'utf8'));
const src = path.join(root, 'dist', 'win-unpacked');
const outDir = path.join(root, 'dist', 'release');
const out = path.join(outDir, asset);

if (!fs.existsSync(path.join(src, 'DEADRAW.exe'))) {
  console.error(`No game in ${src}. Run \`npm run build:game\` first.`);
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
fs.rmSync(out, { force: true });
// Windows' own bsdtar writes zips (-a picks the format from the .zip name); Git's tar on PATH can't, so use the full path.
const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
execFileSync(tar, ['-a', '-c', '-f', out, '-C', src, '.'], { stdio: 'inherit' });
console.log(`wrote ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
