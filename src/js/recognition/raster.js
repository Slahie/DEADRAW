// Turns strokes into the small picture the recognition model looks at.
//
// This one file is used by the game (the worker that runs the model) AND by the training tools
// (tools/recognition/prep.mjs), so a player's drawing is prepared exactly as the training drawings were. Change
// anything here and the model must be retrained.
//
// A drawing here is an array of strokes; a stroke is [xs, ys] (two arrays of numbers), in any units. That is the
// same shape as Quick, Draw!'s "simplified" data. No DOM, no canvas: plain arithmetic, so it runs anywhere.

export const SIZE = 28; // the model's input is SIZE x SIZE, one value per pixel, 0 = paper, 1 = ink
export const PAD = 2; // empty border kept around the drawing
export const HALF_WIDTH = 0.8; // half the pencil line's width, in model pixels

/* Bounding box of a drawing, or null if it has no points */
export function bounds(strokes) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [xs, ys] of strokes)
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < minX) minX = xs[i];
      if (xs[i] > maxX) maxX = xs[i];
      if (ys[i] < minY) minY = ys[i];
      if (ys[i] > maxY) maxY = ys[i];
    }
  return minX === Infinity ? null : { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/* Total pencil travel of a drawing */
export function pathLength(strokes) {
  let total = 0;
  for (const [xs, ys] of strokes)
    for (let i = 1; i < xs.length; i++) total += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
  return total;
}

/* Moves a drawing to the top-left corner and scales it evenly so its longer side is 255, as Quick, Draw! does */
export function normalize(strokes) {
  const b = bounds(strokes);
  if (!b) return [];
  const s = 255 / Math.max(b.w, b.h, 1e-9);
  return strokes.map(([xs, ys]) => [xs.map(x => (x - b.minX) * s), ys.map(y => (y - b.minY) * s)]);
}

/* Ramer-Douglas-Peucker: drops points that don't change a stroke's shape by more than eps */
export function simplify(strokes, eps = 2) {
  return strokes.map(([xs, ys]) => {
    const n = xs.length;
    if (n < 3) return [xs.slice(), ys.slice()];
    const keep = new Uint8Array(n);
    keep[0] = keep[n - 1] = 1;
    const stack = [0, n - 1];
    while (stack.length) {
      const b = stack.pop();
      const a = stack.pop();
      const dx = xs[b] - xs[a];
      const dy = ys[b] - ys[a];
      const len2 = dx * dx + dy * dy;
      let worst = -1;
      let worstD = eps * eps;
      for (let i = a + 1; i < b; i++) {
        let px = xs[i] - xs[a];
        let py = ys[i] - ys[a];
        if (len2 > 0) {
          const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
          px -= t * dx;
          py -= t * dy;
        }
        const d = px * px + py * py;
        if (d > worstD) {
          worstD = d;
          worst = i;
        }
      }
      if (worst > 0) {
        keep[worst] = 1;
        stack.push(a, worst, worst, b);
      }
    }
    const ox = [];
    const oy = [];
    for (let i = 0; i < n; i++)
      if (keep[i]) {
        ox.push(xs[i]);
        oy.push(ys[i]);
      }
    return [ox, oy];
  });
}

/* The first `fraction` (0..1) of a drawing, measured by pencil travel: a drawing caught part-way through */
export function prefix(strokes, fraction) {
  if (fraction >= 1) return strokes;
  let left = pathLength(strokes) * fraction;
  const out = [];
  for (const [xs, ys] of strokes) {
    if (left <= 0) break;
    const ox = [xs[0]];
    const oy = [ys[0]];
    for (let i = 1; i < xs.length; i++) {
      const d = Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
      if (d <= left) {
        ox.push(xs[i]);
        oy.push(ys[i]);
        left -= d;
      } else {
        const t = left / d;
        ox.push(xs[i - 1] + (xs[i] - xs[i - 1]) * t);
        oy.push(ys[i - 1] + (ys[i] - ys[i - 1]) * t);
        left = 0;
        break;
      }
    }
    out.push([ox, oy]);
  }
  return out;
}

/* What the game does to a player's raw strokes before drawing them for the model: same steps as the dataset */
export function preprocess(strokes) {
  return simplify(normalize(strokes), 2);
}

/* Draws a drawing into `out` (Float32Array of SIZE*SIZE), centred, as soft-edged pencil lines.
   `jitter` is only used while training, to vary size, position and line width a little:
   { scale: 0.8..1, dx, dy: pixels, halfWidth } */
export function rasterize(strokes, out = new Float32Array(SIZE * SIZE), jitter = null) {
  out.fill(0);
  const b = bounds(strokes);
  if (!b) return out;
  const hw = jitter?.halfWidth ?? HALF_WIDTH;
  const s = ((SIZE - 2 * PAD) * (jitter?.scale ?? 1)) / Math.max(b.w, b.h, 1e-9);
  const ox = (SIZE - b.w * s) / 2 - b.minX * s + (jitter?.dx ?? 0);
  const oy = (SIZE - b.h * s) / 2 - b.minY * s + (jitter?.dy ?? 0);
  for (const [xs, ys] of strokes) {
    if (xs.length === 1) segment(out, xs[0] * s + ox, ys[0] * s + oy, xs[0] * s + ox, ys[0] * s + oy, hw);
    for (let i = 1; i < xs.length; i++)
      segment(out, xs[i - 1] * s + ox, ys[i - 1] * s + oy, xs[i] * s + ox, ys[i] * s + oy, hw);
  }
  return out;
}

/* One line segment: every pixel gets ink by how close its centre is to the segment */
function segment(out, x0, y0, x1, y1, hw) {
  const reach = hw + 1;
  const xa = Math.max(0, Math.floor(Math.min(x0, x1) - reach));
  const xb = Math.min(SIZE - 1, Math.ceil(Math.max(x0, x1) + reach));
  const ya = Math.max(0, Math.floor(Math.min(y0, y1) - reach));
  const yb = Math.min(SIZE - 1, Math.ceil(Math.max(y0, y1) + reach));
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  for (let py = ya; py <= yb; py++)
    for (let px = xa; px <= xb; px++) {
      const cx = px + 0.5 - x0;
      const cy = py + 0.5 - y0;
      const t = len2 > 0 ? Math.max(0, Math.min(1, (cx * dx + cy * dy) / len2)) : 0;
      const v = hw + 0.5 - Math.hypot(cx - t * dx, cy - t * dy);
      if (v > 0) {
        const i = py * SIZE + px;
        const ink = v > 1 ? 1 : v;
        if (ink > out[i]) out[i] = ink;
      }
    }
}
