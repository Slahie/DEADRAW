// The game's side of recognition: hands drawings to the worker and keeps a steady, smoothed opinion.
//
//   const r = new Recognizer('src/models/sketch-v1.json'); await r.ready;
//   r.look(strokes)        ask for a fresh look (strokes: [[xs, ys], ...]); extra asks while busy are merged
//   r.tick(now)            call every frame: moves the smoothed opinion toward the newest raw one
//   r.ranked(n)            the n most likely concepts right now, best first: [{ label, p, raw }]
//   r.reset()              forget everything (new round, cleared page)
//
// Raw predictions jump around as lines are added. The smoothed ones are what The Artist speaks from, so it
// doesn't change its mind twenty times a second. Smoothing only ever blends the model's own outputs.

const SMOOTHING_MS = 300; // how long the smoothed opinion takes to mostly catch up with a new raw one

export class Recognizer {
  constructor(metaUrl) {
    this.meta = null;
    this.labels = [];
    this.raw = null; // newest probabilities from the model
    this.smooth = null; // smoothed probabilities
    this.picture = null; // the 28x28 picture the model last saw (for the debug overlay)
    this.stats = { looks: 0, prepareMs: 0, modelMs: 0, roundTripMs: 0, pointsIn: 0, pointsOut: 0 };
    this.onSeen = null; // optional callback after every look
    this._busy = false;
    this._waiting = null;
    this._id = 0;
    this._epoch = 0; // bumped by reset(), so a late answer about an old drawing is ignored
    this._lastTick = 0;
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.ready = new Promise((resolve, reject) => {
      this.worker.onmessage = ({ data }) => {
        if (data.type === 'ready') {
          this.meta = data.meta;
          this.labels = data.meta.labels;
          resolve(this);
        } else if (data.type === 'error') {
          this.error = data.message;
          reject(new Error(data.message));
        } else if (data.type === 'seen') this._seen(data);
      };
    });
    this.worker.postMessage({ type: 'init', metaUrl: new URL(metaUrl, document.baseURI).href });
  }

  look(strokes) {
    if (!strokes.length) return this.reset();
    if (this._busy) return void (this._waiting = strokes);
    this._busy = true;
    this._sentAt = performance.now();
    this._sentEpoch = this._epoch;
    this.worker.postMessage({ type: 'look', id: ++this._id, strokes });
  }

  _seen(data) {
    this._busy = false;
    if (this._sentEpoch === this._epoch) {
      this.raw = data.probs;
      if (!this.smooth) this.smooth = data.probs.slice();
      this.picture = data.picture;
      this.stats = {
        looks: this.stats.looks + 1,
        prepareMs: data.ms.prepare,
        modelMs: data.ms.model,
        roundTripMs: performance.now() - this._sentAt,
        pointsIn: data.points.in,
        pointsOut: data.points.out,
      };
      this.onSeen?.(this);
    }
    if (this._waiting) {
      const next = this._waiting;
      this._waiting = null;
      this.look(next);
    }
  }

  tick(now) {
    const dt = Math.min(250, now - (this._lastTick || now));
    this._lastTick = now;
    if (!this.raw || !this.smooth) return;
    const a = 1 - Math.exp(-dt / SMOOTHING_MS);
    for (let i = 0; i < this.raw.length; i++) this.smooth[i] += (this.raw[i] - this.smooth[i]) * a;
  }

  ranked(n = 10) {
    if (!this.smooth) return [];
    const order = Array.from(this.smooth.keys()).sort((a, b) => this.smooth[b] - this.smooth[a]);
    return order.slice(0, n).map(i => ({ label: this.labels[i], p: this.smooth[i], raw: this.raw[i] }));
  }

  reset() {
    this._epoch++;
    this._waiting = null;
    this.raw = this.smooth = this.picture = null;
  }
}
