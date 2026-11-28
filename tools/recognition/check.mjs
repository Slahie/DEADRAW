// Step 4: prove the game's own copy of the model is right, and choose The Artist's drawings.
//
//   node tools/recognition/check.mjs [--name sketch-v1]
//
// 1. Same answers: the game's JavaScript network (src/js/recognition/model.js) must give the same probabilities
//    as the PyTorch network that was trained, on pictures saved by train.py.
// 2. Same accuracy the way the game does it: held-back drawings go through the game's full path (preprocess ->
//    picture -> model), and the share it gets right is compared with what train.py measured.
// 3. Speed: how long one look takes in JavaScript.
// 4. Writes src/data/artist-drawings.json: for every concept, a few held-back drawings that the model itself
//    is surest of. The Artist redraws these, stroke by stroke, when it is its turn to draw.
// Exits with an error if 1 or 2 fail.
import fs from 'node:fs';
import path from 'node:path';
import { SketchModel } from '../../src/js/recognition/model.js';
import { preprocess, rasterize } from '../../src/js/recognition/raster.js';
import { dataDir, heldOut, root } from './heldout.mjs';

const nameArg = process.argv.indexOf('--name');
const name = nameArg > 0 ? process.argv[nameArg + 1] : 'sketch-v1';
const modelDir = path.join(root, 'src', 'models');
const meta = JSON.parse(fs.readFileSync(path.join(modelDir, name + '.json'), 'utf8'));
const bin = fs.readFileSync(path.join(modelDir, name + '.bin'));
const model = new SketchModel(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
let failed = false;

// 1. same answers as PyTorch
const parity = JSON.parse(fs.readFileSync(path.join(dataDir, 'parity.json'), 'utf8'));
let worst = 0;
parity.pictures.forEach((pixels, n) => {
  const probs = model.predict(Float32Array.from(pixels, v => v / 255));
  probs.forEach((p, i) => (worst = Math.max(worst, Math.abs(p - parity.probs[n][i]))));
});
console.log(`1. same answers as the trained network: largest difference in any probability ${worst.toExponential(2)} over ${parity.pictures.length} pictures`);
if (worst > 2e-3) {
  failed = true;
  console.error('   FAIL: the JavaScript network does not match');
}

// 2 + 4. the game's full path on held-back drawings, and The Artist's picks
const PER_CONCEPT = 100;
const KEEP = 8;
let right = 0;
let total = 0;
let ms = 0;
const picks = {};
const picture = new Float32Array(meta.input.size ** 2);
for (const [index, id] of meta.labels.entries()) {
  const good = [];
  for (const drawing of heldOut(id, PER_CONCEPT)) {
    const t = performance.now();
    rasterize(preprocess(drawing), picture);
    const probs = model.predict(picture);
    ms += performance.now() - t;
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    total++;
    if (best === index) right++;
    // recognized, and not an endless scribble: something a person can watch being drawn and name
    if (best === index && probs[index] >= 0.6 && drawing.length <= 14) good.push({ drawing, p: probs[index] });
  }
  // the ones the model is surest of
  picks[id] = good.sort((a, b) => b.p - a.p).slice(0, KEEP).map(g => g.drawing);
}
const measured = right / total;
const trained = meta.accuracy.overall['100'].top1;
console.log(`2. the game's own path on ${total} held-back drawings: first guess right ${(measured * 100).toFixed(1)}% (training script measured ${(trained * 100).toFixed(1)}% on its larger set)`);
if (Math.abs(measured - trained) > 0.03) {
  failed = true;
  console.error("   FAIL: the game's path and the training script disagree by more than 3 points");
}
console.log(`3. one look in JavaScript (prepare + model): ${(ms / total).toFixed(1)} ms on average`);

const thin = Object.entries(picks).filter(([, d]) => d.length < 3);
fs.writeFileSync(
  path.join(root, 'src', 'data', 'artist-drawings.json'),
  JSON.stringify({
    about: "Drawings The Artist makes when it is its turn to draw. Each is [[xs, ys], ...] strokes in a 0..255 box, in the order they were drawn. Made by tools/recognition/check.mjs; don't edit by hand.",
    credit: 'Drawings from the Quick, Draw! Dataset by Google, CC BY 4.0 (https://github.com/googlecreativelab/quickdraw-dataset). Selected, otherwise unchanged.',
    drawings: picks,
  }),
);
console.log(`4. wrote src/data/artist-drawings.json: ${Object.values(picks).reduce((n, d) => n + d.length, 0)} drawings` + (thin.length ? `; fewer than 3 for: ${thin.map(([id]) => id).join(', ')}` : ''));
process.exit(failed ? 1 : 0);
