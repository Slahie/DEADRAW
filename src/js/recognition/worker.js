// The recognition worker: runs the model off the main thread, so drawing never stutters while The Artist thinks.
//
// Messages in:   { type: 'init', metaUrl }                       load the model
//                { type: 'look', id, strokes: [[xs, ys], ...] }   look at a drawing (any units)
// Messages out:  { type: 'ready', meta }  |  { type: 'error', message }
//                { type: 'seen', id, probs, picture, ms: { prepare, model }, points: { in, out } }
//
// It is given strokes and nothing else. It never learns what the player was asked to draw.
import { SketchModel } from './model.js';
import { preprocess, rasterize, SIZE } from './raster.js';

let model = null;
const picture = new Float32Array(SIZE * SIZE);
const count = strokes => strokes.reduce((n, s) => n + s[0].length, 0);

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      const meta = await (await fetch(data.metaUrl)).json();
      const weights = await (await fetch(new URL(meta.weights, data.metaUrl))).arrayBuffer();
      model = new SketchModel(meta, weights);
      model.predict(picture); // warm up, so the first real look isn't the slow one
      self.postMessage({ type: 'ready', meta });
    } else if (data.type === 'look' && model) {
      const t0 = performance.now();
      const prepared = preprocess(data.strokes);
      rasterize(prepared, picture);
      const t1 = performance.now();
      const probs = model.predict(picture);
      const t2 = performance.now();
      self.postMessage({
        type: 'seen',
        id: data.id,
        probs,
        picture: picture.slice(),
        ms: { prepare: t1 - t0, model: t2 - t1 },
        points: { in: count(data.strokes), out: count(prepared) },
      });
    }
  } catch (e) {
    self.postMessage({ type: 'error', message: String(e?.message || e) });
  }
};
