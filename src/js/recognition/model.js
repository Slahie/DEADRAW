// Runs the sketch-recognition network: a 28x28 picture in, one probability per concept out.
//
// The network is trained by tools/recognition/train.py and stored as src/models/<name>.json (labels, layer
// shapes, measured accuracy) plus <name>.bin (the weights). This file is the same arithmetic written out in plain
// JavaScript, so the game needs no machine-learning library and nothing leaves the player's computer.
// tools/recognition/check.mjs proves it gives the same answers as the training script.
//
// It only ever receives a picture. It is never told what the player was asked to draw.

export class SketchModel {
  /* meta: the parsed .json; buffer: the .bin as an ArrayBuffer */
  constructor(meta, buffer) {
    this.meta = meta;
    this.labels = meta.labels;
    this.size = meta.input.size;
    const all = new Float32Array(buffer);
    if (all.length !== meta.floats) throw new Error(`model weights: expected ${meta.floats} numbers, got ${all.length}`);
    let at = 0;
    const take = n => all.subarray(at, (at += n));
    let side = this.size;
    this.layers = meta.layers.map(l => {
      if (l.type === 'conv3x3-relu-pool2') {
        // Every image plane here carries a one-pixel empty border ("padded"), so the 3x3 window never has to
        // check for edges and the whole plane can be walked as one long run of numbers.
        const P = side + 2;
        const layer = {
          conv: true,
          cin: l.in,
          cout: l.out,
          side,
          w: take(l.out * l.in * 9),
          b: take(l.out),
          padded: new Float32Array(l.in * P * P), // this layer's input
          out: new Float32Array(l.out * P * P), // after the convolution, before pooling
        };
        side = side >> 1;
        return layer;
      }
      return { conv: false, cin: l.in, cout: l.out, then: l.then, w: take(l.in * l.out), b: take(l.out), out: new Float32Array(l.out) };
    });
    // where each conv layer's pooled result goes: the next conv layer's padded input, or a flat list for the
    // first dense layer (ordered [channel][y][x], as the training script flattens it)
    this.layers.forEach((l, i) => {
      if (!l.conv) return;
      const next = this.layers[i + 1];
      l.into = next.conv ? next.padded : new Float32Array(next.cin);
      l.intoPadded = next.conv;
    });
  }

  /* picture: Float32Array(size*size), 0 = paper, 1 = ink. Returns a new Float32Array of probabilities. */
  predict(picture) {
    // the picture goes into the first layer's bordered input
    const first = this.layers[0];
    const S0 = first.side;
    for (let y = 0; y < S0; y++) first.padded.set(picture.subarray(y * S0, y * S0 + S0), (y + 1) * (S0 + 2) + 1);

    let cur = null;
    for (const l of this.layers) {
      if (l.conv) {
        const S = l.side;
        const P = S + 2;
        conv3x3(l.padded, l.cin, P, l.w, l.b, l.cout, l.out);
        // relu + 2x2 max pool
        const H = S >> 1;
        const Q = l.intoPadded ? H + 2 : H; // row length where the result is written
        const edge = l.intoPadded ? 1 : 0;
        for (let c = 0; c < l.cout; c++)
          for (let y = 0; y < H; y++) {
            let i = c * P * P + (2 * y + 1) * P + 1;
            let o = c * Q * Q + (y + edge) * Q + edge;
            for (let x = 0; x < H; x++, i += 2) {
              let m = l.out[i];
              if (l.out[i + 1] > m) m = l.out[i + 1];
              if (l.out[i + P] > m) m = l.out[i + P];
              if (l.out[i + P + 1] > m) m = l.out[i + P + 1];
              l.into[o++] = m > 0 ? m : 0;
            }
          }
        cur = l.into;
      } else {
        const out = l.out;
        for (let o = 0; o < l.cout; o++) {
          let sum = l.b[o];
          const row = o * l.cin;
          for (let i = 0; i < l.cin; i++) sum += l.w[row + i] * cur[i];
          out[o] = l.then === 'relu' && sum < 0 ? 0 : sum;
        }
        cur = out;
      }
    }
    // softmax
    let max = -Infinity;
    for (let i = 0; i < cur.length; i++) if (cur[i] > max) max = cur[i];
    const probs = new Float32Array(cur.length);
    let total = 0;
    for (let i = 0; i < cur.length; i++) total += probs[i] = Math.exp(cur[i] - max);
    for (let i = 0; i < probs.length; i++) probs[i] /= total;
    return probs;
  }
}

/* 3x3 convolution over bordered planes. inp: [cin][P][P], out: [cout][P][P]; only the inside of each output plane
   is meaningful (its border cells are never read). All nine neighbours are added in one pass per plane pair,
   which is several times faster in JavaScript than nine passes. */
function conv3x3(inp, cin, P, w, b, cout, out) {
  const plane = P * P;
  const start = P + 1; // first inside cell
  const end = plane - P - 1; // one past the last inside cell
  for (let o = 0; o < cout; o++) {
    const ob = o * plane;
    out.fill(b[o], ob + start, ob + end);
    for (let c = 0; c < cin; c++) {
      const wb = (o * cin + c) * 9;
      const k0 = w[wb];
      const k1 = w[wb + 1];
      const k2 = w[wb + 2];
      const k3 = w[wb + 3];
      const k4 = w[wb + 4];
      const k5 = w[wb + 5];
      const k6 = w[wb + 6];
      const k7 = w[wb + 7];
      const k8 = w[wb + 8];
      let i = c * plane + start;
      for (let j = ob + start, stop = ob + end; j < stop; j++, i++)
        out[j] +=
          k0 * inp[i - P - 1] + k1 * inp[i - P] + k2 * inp[i - P + 1] +
          k3 * inp[i - 1] + k4 * inp[i] + k5 * inp[i + 1] +
          k6 * inp[i + P - 1] + k7 * inp[i + P] + k8 * inp[i + P + 1];
    }
  }
}

/* The n most likely concepts, best first: [{ label, p }] */
export function rank(labels, probs, n = 10) {
  const order = Array.from(probs.keys()).sort((a, b) => probs[b] - probs[a]);
  return order.slice(0, n).map(i => ({ label: labels[i], p: probs[i] }));
}
