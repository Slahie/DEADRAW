// The held-back drawings: the ones prep.mjs kept out of training, read straight from the downloaded files.
// Used to check the model as the game uses it, to choose The Artist's own drawings, and by the game tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const dataDir = path.join(here, 'data');
export const root = path.join(here, '..', '..');

export function heldOut(id, limit = Infinity) {
  const meta = JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8'));
  const { train, test } = meta.counts[id];
  const drawings = [];
  let seen = 0;
  for (const line of fs.readFileSync(path.join(dataDir, 'raw', id + '.ndjson'), 'utf8').split('\n')) {
    if (!line) continue;
    const d = JSON.parse(line);
    if (!d.recognized || !d.drawing.length) continue;
    if (seen++ < train) continue; // the first `train` were trained on
    drawings.push(d.drawing);
    if (drawings.length >= Math.min(limit, test)) break;
  }
  return drawings;
}
