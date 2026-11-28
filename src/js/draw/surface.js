// The sketchbook page: turns mouse, pen or touch movement into strokes, and draws them.
//
// Everything is stored as vectors in page units: x and y run 0..1 across the page, whatever size the page is on
// screen, and every point has a time in milliseconds since the page was started. Those vectors are the single
// record of a drawing: the recognition model, replays, the archive and (later) multiplayer all read them.
//
//   const page = new DrawingSurface(canvas);
//   page.start()            a fresh page; the clock starts at the first mark
//   page.enabled = false    stop accepting input (the picture stays)
//   page.tool = 'pencil' | 'eraser'
//   page.undo(), page.clear()
//   page.strokes            [{ x: [], y: [], t: [] }]
//   page.vectors()          [[xs, ys], ...] for the recognizer
//   page.ink()              total pencil travel, in page widths
//   page.onChange = kind => {}   'mark' (while drawing), 'stroke', 'erase', 'undo', 'clear'
//   page.show(strokes255, fraction)   draw someone else's drawing part-way (The Artist's turn)

import { prefix } from '../recognition/raster.js';

const PENCIL = 'rgba(34, 29, 24, 0.92)';
const LINE = 0.0075; // pencil width, in page widths
const ERASER = 0.035; // eraser radius, in page widths
const MIN_STEP = 0.0025; // ignore movements smaller than this

export class DrawingSurface {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { desynchronized: true });
    this.strokes = [];
    this.enabled = false;
    this.tool = 'pencil';
    this.onChange = null;
    this._history = [];
    this._current = null; // the stroke being drawn
    this._erasing = false;
    this._t0 = null;
    this._shown = null; // { strokes, fraction } when showing The Artist's drawing

    canvas.addEventListener('pointerdown', e => this._down(e));
    canvas.addEventListener('pointermove', e => this._move(e));
    canvas.addEventListener('pointerup', e => this._up(e));
    canvas.addEventListener('pointercancel', e => this._up(e));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    new ResizeObserver(() => this._resize()).observe(canvas);
    this._resize();
  }

  start() {
    this.strokes = [];
    this._history = [];
    this._current = null;
    this._shown = null;
    this._t0 = null;
    this.redraw();
  }

  vectors() {
    return this.strokes.filter(s => s.x.length).map(s => [s.x, s.y]);
  }

  ink() {
    let total = 0;
    for (const s of this.strokes)
      for (let i = 1; i < s.x.length; i++) total += Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]);
    return total;
  }

  undo() {
    if (!this.enabled || this._current || !this._history.length) return;
    this.strokes = this._history.pop();
    this.redraw();
    this.onChange?.('undo');
  }

  clear() {
    if (!this.enabled || !this.strokes.length) return;
    this._history.push(this.strokes);
    this.strokes = [];
    this._current = null;
    this.redraw();
    this.onChange?.('clear');
  }

  /* Adds a finished stroke from outside (tests now; other players' strokes later). x, y in page units. */
  addStroke(x, y, t = null) {
    this._history.push(this.strokes.slice());
    const now = this._now();
    this.strokes.push({ x: x.slice(), y: y.slice(), t: t ? t.slice() : x.map(() => now) });
    this.redraw();
    this.onChange?.('stroke');
  }

  /* Draws the first `fraction` of a drawing given in 0..255 units (Quick, Draw! style), centred on the page */
  show(strokes255, fraction) {
    this._shown = { strokes: strokes255, fraction };
    this.redraw();
  }

  // ---- input ----------------------------------------------------------------------------------------------

  _now() {
    if (this._t0 === null) this._t0 = performance.now();
    return Math.round(performance.now() - this._t0);
  }

  _point(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }

  _down(e) {
    if (!this.enabled || this._current || this._erasing) return;
    if (e.button !== 0 && e.button !== 2 && e.pointerType === 'mouse') return;
    try {
      this.canvas.setPointerCapture(e.pointerId); // keep getting movement if the hand leaves the page
    } catch {
      // a pointer the browser can't capture (a scripted one in tests) still draws
    }
    this._history.push(this.strokes.slice());
    if (this._history.length > 200) this._history.shift();
    const p = this._point(e);
    // the right mouse button, or a pen's eraser end, erases without switching tools
    if (this.tool === 'eraser' || e.button === 2 || e.button === 5) {
      this._erasing = true;
      this._erase(p);
      return;
    }
    this._current = { x: [p.x], y: [p.y], t: [this._now()] };
    this.strokes.push(this._current);
    this._dot(p);
    this.onChange?.('mark');
  }

  _move(e) {
    if (!this._current && !this._erasing) return;
    // the browser may bundle several movements into one event: use them all, for smooth fast lines
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) {
      const p = this._point(ev);
      if (this._erasing) {
        this._erase(p);
        continue;
      }
      const s = this._current;
      const n = s.x.length;
      if (Math.hypot(p.x - s.x[n - 1], p.y - s.y[n - 1]) < MIN_STEP) continue;
      s.x.push(p.x);
      s.y.push(p.y);
      s.t.push(this._now());
      this._extend(s);
    }
    if (this._current) this.onChange?.('mark');
  }

  _up(e) {
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    if (this._erasing) {
      this._erasing = false;
      this.onChange?.('erase');
    } else if (this._current) {
      this._current = null;
      this.redraw(); // the finished stroke, drawn once more as one clean line
      this.onChange?.('stroke');
    }
  }

  /* Rubs out every point within the eraser's reach, cutting strokes into pieces where needed */
  _erase(p) {
    let changed = false;
    const kept = [];
    for (const s of this.strokes) {
      let piece = null;
      let touched = false;
      const pieces = [];
      for (let i = 0; i < s.x.length; i++) {
        if (Math.hypot(s.x[i] - p.x, s.y[i] - p.y) < ERASER) {
          touched = true;
          piece = null;
        } else {
          if (!piece) pieces.push((piece = { x: [], y: [], t: [] }));
          piece.x.push(s.x[i]);
          piece.y.push(s.y[i]);
          piece.t.push(s.t[i]);
        }
      }
      if (touched) {
        changed = true;
        kept.push(...pieces);
      } else kept.push(s);
    }
    if (changed) {
      this.strokes = kept;
      this.redraw();
    }
  }

  // ---- drawing --------------------------------------------------------------------------------------------

  _resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.redraw();
  }

  _pen() {
    const c = this.ctx;
    c.strokeStyle = c.fillStyle = PENCIL;
    c.lineWidth = LINE * this.canvas.width;
    c.lineCap = c.lineJoin = 'round';
    return c;
  }

  _dot(p) {
    const c = this._pen();
    c.beginPath();
    c.arc(p.x * this.canvas.width, p.y * this.canvas.height, c.lineWidth / 2, 0, Math.PI * 2);
    c.fill();
  }

  /* Draws only the newest bit of the stroke in progress: no full redraw, so the line keeps up with the hand */
  _extend(s) {
    const c = this._pen();
    const W = this.canvas.width;
    const H = this.canvas.height;
    const n = s.x.length;
    c.beginPath();
    if (n === 2) {
      c.moveTo(s.x[0] * W, s.y[0] * H);
      c.lineTo(((s.x[0] + s.x[1]) / 2) * W, ((s.y[0] + s.y[1]) / 2) * H);
    } else {
      // a curve from the middle of the previous segment to the middle of this one, bending at the point between
      c.moveTo(((s.x[n - 3] + s.x[n - 2]) / 2) * W, ((s.y[n - 3] + s.y[n - 2]) / 2) * H);
      c.quadraticCurveTo(s.x[n - 2] * W, s.y[n - 2] * H, ((s.x[n - 2] + s.x[n - 1]) / 2) * W, ((s.y[n - 2] + s.y[n - 1]) / 2) * H);
    }
    c.stroke();
  }

  _stroke(xs, ys, sx, sy, ox, oy) {
    const c = this.ctx;
    const n = xs.length;
    if (!n) return;
    c.beginPath();
    if (n === 1) {
      c.arc(xs[0] * sx + ox, ys[0] * sy + oy, c.lineWidth / 2, 0, Math.PI * 2);
      return c.fill();
    }
    c.moveTo(xs[0] * sx + ox, ys[0] * sy + oy);
    for (let i = 1; i < n - 1; i++)
      c.quadraticCurveTo(xs[i] * sx + ox, ys[i] * sy + oy, ((xs[i] + xs[i + 1]) / 2) * sx + ox, ((ys[i] + ys[i + 1]) / 2) * sy + oy);
    c.lineTo(xs[n - 1] * sx + ox, ys[n - 1] * sy + oy);
    c.stroke();
  }

  redraw() {
    const W = this.canvas.width;
    const H = this.canvas.height;
    this.ctx.clearRect(0, 0, W, H);
    this._pen();
    if (this._shown) {
      // The Artist's drawing: fit its 0..255 box into the middle 70% of the page
      const { strokes, fraction } = this._shown;
      let w = 1;
      let h = 1;
      for (const [xs, ys] of strokes) {
        w = Math.max(w, ...xs);
        h = Math.max(h, ...ys);
      }
      const s = (0.7 * Math.min(W, H)) / Math.max(w, h);
      for (const [xs, ys] of prefix(strokes, fraction)) this._stroke(xs, ys, s, s, (W - w * s) / 2, (H - h * s) / 2);
      return;
    }
    for (const s of this.strokes) this._stroke(s.x, s.y, W, H, 0, 0);
  }
}
