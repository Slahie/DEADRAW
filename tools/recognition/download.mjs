// Step 1 of building the recognition model: fetch a slice of Google's Quick, Draw! dataset for every concept in
// src/data/concepts.json.
//
//   node tools/recognition/download.mjs [--mb 4.2]
//
// Each category's "simplified" file is about 100 MB of real people's doodles as strokes. Only the first few MB are
// taken (an HTTP range request), which is several thousand drawings per concept. Files go to
// tools/recognition/data/raw/ (not committed). Dataset: https://github.com/googlecreativelab/quickdraw-dataset,
// made available by Google under CC BY 4.0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const rawDir = path.join(here, 'data', 'raw');
const arg = name => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : null;
};
const bytes = Math.round(Number(arg('mb') || 4.2) * 1e6);
const { concepts } = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'concepts.json'), 'utf8'));

fs.mkdirSync(rawDir, { recursive: true });
const queue = concepts.map(c => ({ id: c.id, qd: c.qd || c.id }));
const failed = [];
let done = 0;

async function fetchOne({ id, qd }) {
  const out = path.join(rawDir, id + '.ndjson');
  if (fs.existsSync(out) && fs.statSync(out).size > bytes * 0.5) return;
  const url = `https://storage.googleapis.com/quickdraw_dataset/full/simplified/${encodeURIComponent(qd)}.ndjson`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Range: `bytes=0-${bytes - 1}` } });
      if (res.status === 404) return void failed.push(`${id}: no Quick, Draw! category named "${qd}"`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = Buffer.from(await res.arrayBuffer()).toString('utf8');
      // the range ends mid-line: drop the incomplete last line
      fs.writeFileSync(out, text.slice(0, text.lastIndexOf('\n') + 1));
      return;
    } catch (e) {
      if (attempt >= 4) return void failed.push(`${id}: ${e.message}`);
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

async function worker() {
  for (let job; (job = queue.shift()); ) {
    await fetchOne(job);
    done++;
    if (done % 10 === 0 || !queue.length) console.log(`${done}/${concepts.length}`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
if (failed.length) {
  console.error('FAILED:\n  ' + failed.join('\n  '));
  process.exit(1);
}
console.log('all concepts downloaded to', rawDir);
