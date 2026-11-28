// "What The Artist sees" (F3): the proof that the guessing is real. Shows the exact 28x28 picture the model was
// given, its ranked predictions with confidence, how long it took, what was done to the strokes first, and how
// big its vocabulary is. Nothing here feeds back into the game.

import { GUESSING } from '../game/guesser.js';
import { VERIFIED_TOP1, VERIFIED_TOP3 } from '../game/prompts.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export class DebugOverlay {
  constructor(root, { recognizer, guesser, page, prompts }) {
    this.root = root;
    this.r = recognizer;
    this.guesser = guesser;
    this.page = page;
    this.prompts = prompts;
    this.picture = el('canvas');
    this.picture.width = this.picture.height = recognizer.meta.input.size;
    this.text = el('div');
    this.rows = el('div');
    this.footer = el('div', 'dim');
    const seen = el('div', 'seen');
    seen.append(this.picture, this.text);
    root.append(el('h2', null, 'WHAT THE ARTIST SEES  (F3)'), seen, this.rows, this.footer);
    const m = recognizer.meta;
    const verified = prompts.filter(p => p.verified).length;
    const acc = m.accuracy.overall;
    this.footer.textContent =
      `model ${m.name} (${m.trained}), runs on this PC only\n` +
      `vocabulary: ${m.labels.length} concepts, ${verified} verified as prompts\n` +
      `verified = first guess right >= ${VERIFIED_TOP1 * 100}% and top three >= ${VERIFIED_TOP3 * 100}% on unseen drawings\n` +
      `unseen finished drawings: first guess ${(acc['100'].top1 * 100).toFixed(1)}%, top three ${(acc['100'].top3 * 100).toFixed(1)}%\n` +
      `half-finished: first guess ${(acc['50'].top1 * 100).toFixed(1)}%, top three ${(acc['50'].top3 * 100).toFixed(1)}%\n` +
      `speaks at >= ${GUESSING.firstIdea} (next ideas >= ${GUESSING.otherIdea}), held ${GUESSING.holdMs} ms, after ${GUESSING.minInk} ink`;
    this.footer.style.whiteSpace = 'pre-wrap';
    this.footer.style.marginTop = '6px';
    this.text.style.whiteSpace = 'pre-wrap';
  }

  get visible() {
    return !this.root.hidden;
  }

  toggle() {
    this.root.hidden = !this.root.hidden;
  }

  update() {
    if (!this.visible) return;
    const r = this.r;
    const s = r.stats;
    // the model's input picture, exactly as given: white = ink
    const size = this.picture.width;
    const ctx = this.picture.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = r.picture ? Math.round(r.picture[i] * 255) : 0;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this.text.textContent =
      `input ${size}x${size}, centred\n` +
      `strokes ${this.page.strokes.length}  ink ${this.page.ink().toFixed(2)}\n` +
      `points ${s.pointsIn} -> ${s.pointsOut}\n` +
      `prepare ${s.prepareMs.toFixed(1)} ms\n` +
      `model ${s.modelMs.toFixed(1)} ms\n` +
      `round trip ${s.roundTripMs.toFixed(0)} ms\n` +
      `looks ${s.looks}`;
    const ranked = r.ranked(10);
    this.rows.replaceChildren(
      ...ranked.map(x => {
        const row = el('div', 'row' + (this.guesser.said.includes(x.label) ? ' said' : ''));
        const bar = el('div', 'bar');
        const fill = el('i');
        fill.style.width = (x.p * 100).toFixed(1) + '%';
        bar.append(fill);
        row.append(el('span', null, x.label), bar, el('span', null, (x.p * 100).toFixed(0) + '%'));
        return row;
      }),
    );
    if (!ranked.length) this.rows.append(el('div', 'dim', '(nothing drawn yet)'));
  }
}
