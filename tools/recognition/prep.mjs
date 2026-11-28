// Step 2: turn the downloaded doodles into the pictures the model trains on.
//
//   node tools/recognition/prep.mjs [--train 4500] [--test 500]
//
// For every concept: take drawings Google's own game recognized, in file order. The first --train become training
// pictures, each drawn twice: once finished, once caught part-way through (so the model learns to guess while
// you're still drawing). The next --test are held back and never trained on: each is drawn at 25%, 50%, 75% and
// 100% complete, to measure honestly how well the model does on drawings it has never seen.
//
// Uses the game's own src/js/recognition/raster.js, so training pictures and in-game pictures are made by the
// same code. Output (tools/recognition/data/): train_x.bin, train_y.bin, test_x.bin, test_y.bin, meta.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIZE, prefix, rasterize } from '../../src/js/recognition/raster.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const dataDir = path.join(here, 'data');
const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
};
const N_TRAIN = arg('train', 4500);
const N_TEST = arg('test', 500);
const TEST_FRACTIONS = [0.25, 0.5, 0.75, 1];
const PX = SIZE * SIZE;

const { concepts } = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'concepts.json'), 'utf8'));
const labels = concepts.map(c => c.id);

// a small seeded random-number generator, so a rerun makes the same pictures
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261128);
const between = (a, b) => a + (b - a) * rand();
const jitter = () => ({
  scale: between(0.82, 1),
  dx: between(-1.2, 1.2),
  dy: between(-1.2, 1.2),
  halfWidth: between(0.6, 1.05),
});

const trainX = fs.openSync(path.join(dataDir, 'train_x.bin'), 'w');
const trainY = [];
const testX = fs.openSync(path.join(dataDir, 'test_x.bin'), 'w');
const testY = [];
const counts = {};
const f32 = new Float32Array(PX);
const toBytes = () => {
  const u8 = Buffer.alloc(PX);
  for (let i = 0; i < PX; i++) u8[i] = Math.round(f32[i] * 255);
  return u8;
};

labels.forEach((id, label) => {
  const lines = fs.readFileSync(path.join(dataDir, 'raw', id + '.ndjson'), 'utf8').split('\n');
  const drawings = [];
  for (const line of lines) {
    if (!line) continue;
    const d = JSON.parse(line);
    if (d.recognized && d.drawing.length) drawings.push(d.drawing);
    if (drawings.length >= N_TRAIN + N_TEST) break;
  }
  const nTest = Math.min(N_TEST, Math.floor(drawings.length * 0.1));
  const nTrain = drawings.length - nTest;
  counts[id] = { train: nTrain, test: nTest };
  const chunks = [];
  for (let i = 0; i < nTrain; i++) {
    rasterize(drawings[i], f32, jitter());
    chunks.push(toBytes());
    rasterize(prefix(drawings[i], between(0.2, 0.95)), f32, jitter());
    chunks.push(toBytes());
    trainY.push(label, label);
  }
  fs.writeSync(trainX, Buffer.concat(chunks));
  chunks.length = 0;
  for (let i = nTrain; i < drawings.length; i++)
    for (const f of TEST_FRACTIONS) {
      rasterize(prefix(drawings[i], f), f32); // no jitter: exactly what the game does
      chunks.push(toBytes());
      testY.push(label);
    }
  fs.writeSync(testX, Buffer.concat(chunks));
  if ((label + 1) % 20 === 0 || label === labels.length - 1) console.log(`${label + 1}/${labels.length} concepts`);
});
fs.closeSync(trainX);
fs.closeSync(testX);
fs.writeFileSync(path.join(dataDir, 'train_y.bin'), Buffer.from(trainY));
fs.writeFileSync(path.join(dataDir, 'test_y.bin'), Buffer.from(testY));
fs.writeFileSync(
  path.join(dataDir, 'meta.json'),
  JSON.stringify({ size: SIZE, labels, counts, testFractions: TEST_FRACTIONS, train: trainY.length, test: testY.length }),
);
const short = Object.entries(counts).filter(([, c]) => c.train < N_TRAIN);
console.log(`train pictures: ${trainY.length}, test pictures: ${testY.length}`);
if (short.length) console.log('fewer drawings than asked for:', short.map(([id, c]) => `${id} ${c.train}`).join(', '));
