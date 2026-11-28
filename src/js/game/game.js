// A run at the table: page after page until the candles are gone.
//
// On most pages you draw a secret prompt and The Artist guesses (from the recognizer's real predictions). On
// every fourth page it draws and you type the guess. Run out the clock and a candle goes out; lose all three and
// the run is over.
//
// Who knows what: this file knows the prompt. The recognizer and the Guesser never do: they are handed strokes
// and return what they think they see, and artistIsRight() compares that with the prompt afterwards.

import { artistIsRight, tidy, typedIsRight } from './answers.js';
import { Guesser, GUESSING } from './guesser.js';
import { PromptPicker } from './prompts.js';

const CANDLES = 3;
const REVERSE_EVERY = 4; // every 4th page, The Artist draws
const REVERSE_SECONDS = 20;
const REVERSE_DRAW_MS = 9000; // how long its drawing takes to appear
const BETWEEN_MS = 2600; // pause after a page, to read the line and breathe
const RING = 2 * Math.PI * 44;
const $ = id => document.getElementById(id);

export class Game {
  constructor({ page, recognizer, prompts, dialogue, stats, artistDrawings, onLeave }) {
    Object.assign(this, { page, recognizer, prompts, dialogue, stats, onLeave });
    this.drawings = artistDrawings?.drawings || {};
    this.byId = Object.fromEntries(prompts.map(p => [p.id, p]));
    this.guesser = new Guesser();
    this.state = 'off'; // off | greet | draw | watch | between | dead
    this.candles = CANDLES;
    this.pageNo = 0;
    this.prompt = null;
    this.random = Math.random;
    this._timeouts = [];
    this._lastLook = 0;
    this.onFrame = null; // called every frame (the debug overlay hooks in here)

    page.onChange = kind => this._pageChanged(kind);
    $('tools').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b?.dataset.tool) this._tool(b.dataset.tool);
      if (b?.dataset.act === 'undo') page.undo();
      if (b?.dataset.act === 'clear') page.clear();
    });
    $('answer').addEventListener('submit', e => {
      e.preventDefault();
      this._typed($('answer-input').value);
    });
    $('again').addEventListener('click', () => this.startRun());
    $('leave').addEventListener('click', () => this.leave());
    $('dead-leave').addEventListener('click', () => this.leave());
    window.addEventListener('keydown', e => this._key(e));
    const loop = () => {
      this._frame(performance.now());
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---- the run ------------------------------------------------------------------------------------------

  startRun() {
    this._clearTimeouts();
    const s = this.stats.data;
    s.runs++;
    this.stats.save();
    this.candles = CANDLES;
    this.pageNo = 0;
    this.picker = new PromptPicker(this.prompts, this.random);
    this.state = 'greet';
    $('dead').hidden = true;
    $('answer').hidden = true;
    $('table').classList.remove('watching');
    this._showCandles();
    this._card('', '', '');
    this._timer(30, 30);
    $('page-count').textContent = '';
    $('guesses').replaceChildren();
    this.page.start();
    this.page.enabled = false;
    this.recognizer.reset();

    if (s.runs === 1) {
      this._say('greet.first');
      this._after(2800, () => this._say('rules.first'));
      this._after(6400, () => this._nextPage());
    } else {
      const worst = s.worst && this.byId[s.worst.prompt] && this.byId[s.worst.guess];
      const remembered =
        this.random() < 0.6 &&
        this.dialogue.line('greet.remember', {
          ...(worst ? { thing: this.byId[s.worst.prompt].withArticle, word: this.byId[s.worst.prompt].name, wrongThing: this.byId[s.worst.guess].withArticle } : {}),
          ...(s.lastPages > 0 ? { rounds: s.lastPages } : {}),
        });
      this._sayText(remembered || this.dialogue.line('greet.returning', s.deaths > 1 ? { deaths: s.deaths } : {}));
      this._mood('tilt-left', 1600);
      this._after(3000, () => this._nextPage());
    }
  }

  leave() {
    this._clearTimeouts();
    this.state = 'off';
    this.page.enabled = false;
    this.onLeave?.();
  }

  _nextPage() {
    this.pageNo++;
    $('page-count').textContent = `Page ${this.pageNo}`;
    $('guesses').replaceChildren();
    $('card').classList.remove('failed');
    this.recognizer.reset();
    this.guesser.reset();
    this.wrong = [];
    this.prompt = this.picker.next(this.pageNo);
    const now = performance.now();
    this._lastSpoke = now;
    this._saidIdle = false;
    if (this.pageNo % REVERSE_EVERY === 0 && this.drawings[this.prompt.id]?.length) this._startWatch(now);
    else this._startDraw(now);
  }

  // ---- a page you draw ------------------------------------------------------------------------------------

  _startDraw(now) {
    this.state = 'draw';
    $('table').classList.remove('watching');
    $('answer').hidden = true;
    this.page.start();
    this.page.enabled = true;
    this._tool('pencil');
    this._card('Draw', this.prompt.name, "The Artist can't see this.");
    this.total = Math.max(20, this.prompt.seconds - Math.floor((this.pageNo - 1) / 2));
    this.startedAt = now + 1000; // a moment to read the word before the clock runs
    this.endsAt = this.startedAt + this.total * 1000;
    this._say('round.start');
  }

  _pageChanged(kind) {
    if (this.state !== 'draw') return;
    const now = performance.now();
    if (kind === 'mark' && now - this._lastLook < 80) return;
    this._lastLook = now;
    this.recognizer.look(this.page.vectors());
  }

  /* The Artist says a guess. Only here is it compared with the prompt. */
  _artistGuesses(guess, now) {
    const seen = this.byId[guess.label];
    const fields = { thing: seen.withArticle, word: seen.name };
    const right = artistIsRight(this.prompt, guess.label);
    this._listGuess(seen.name, right);
    this._lastSpoke = now;
    if (right) return this._won(now);
    this.wrong.push(guess);
    const pool = guess.p >= 0.75 ? 'guess.sure' : guess.p < 0.2 ? 'guess.unsure' : this.wrong.length === 1 ? 'guess.first' : 'guess.again';
    this._say([pool, 'guess.first'], fields);
    this._mood(this.wrong.length % 2 ? 'tilt-left' : 'tilt-right', 1100);
    // remembered for next time: the most confident thing it ever wrongly called one of your drawings
    const worst = this.stats.data.worst;
    if (guess.p >= 0.5 && (!worst || guess.p > worst.p)) {
      this.stats.data.worst = { prompt: this.prompt.id, guess: guess.label, p: Number(guess.p.toFixed(3)) };
      this.stats.save();
    }
  }

  _won(now) {
    const used = Math.max(0, (now - this.startedAt) / 1000);
    const left = this.total - used;
    const pool = this.wrong.length >= 3 ? 'right.late' : left <= 3 ? 'right.close' : used <= 6 ? 'right.fast' : 'right';
    this.state = 'between';
    this.page.enabled = false;
    this.stats.data.right++;
    this.stats.save();
    this._say([pool, 'right'], { thing: this.prompt.withArticle });
    this._mood('lean stare', 1800);
    $('card-note').textContent = `Guessed in ${used.toFixed(1)} seconds.`;
    this._after(BETWEEN_MS, () => this._nextPage());
  }

  // ---- a page it draws ------------------------------------------------------------------------------------

  _startWatch(now) {
    this.state = 'watch';
    $('table').classList.add('watching');
    this.page.start();
    this.page.enabled = false;
    const options = this.drawings[this.prompt.id];
    this.drawing = options[Math.floor(this.random() * options.length)];
    this._card('It draws', '?', 'Type what it is.');
    $('answer').hidden = false;
    $('answer-input').value = '';
    $('answer-input').focus();
    this.total = REVERSE_SECONDS;
    this.startedAt = now + 800;
    this.endsAt = this.startedAt + this.total * 1000;
    this._say('reverse.start');
    this._mood('lean', 1500);
  }

  _typed(text) {
    if (this.state !== 'watch' || !tidy(text)) return;
    const others = new Set(this.prompts.filter(p => p !== this.prompt).flatMap(p => p.typed));
    $('answer-input').value = '';
    if (typedIsRight(this.prompt, text, others)) {
      this.state = 'between';
      this.page.show(this.drawing, 1);
      this._listGuess(tidy(text), true);
      this._card('It drew', this.prompt.name, '');
      $('answer').hidden = true;
      this.stats.data.right++;
      this.stats.save();
      this._say('reverse.right', { thing: this.prompt.withArticle });
      this._after(BETWEEN_MS, () => this._nextPage());
    } else {
      this._listGuess(tidy(text), false);
      this._say('reverse.wrong', { guess: tidy(text) });
      this._mood('tilt-right', 700);
      const form = $('answer');
      form.classList.remove('wrong');
      void form.offsetWidth; // restart the shake
      form.classList.add('wrong');
    }
  }

  // ---- losing ---------------------------------------------------------------------------------------------

  _failed() {
    const watching = this.state === 'watch';
    this.state = 'between';
    this.page.enabled = false;
    this.candles--;
    this._showCandles();
    $('card').classList.add('failed');
    const thing = this.prompt.withArticle;
    if (watching) {
      this.page.show(this.drawing, 1);
      this._card('It was', this.prompt.name, '');
      $('answer').hidden = true;
      this._say('reverse.fail', { thing });
    } else {
      $('card-note').textContent = 'Out of time.';
      const lastWrong = this.wrong.at(-1);
      if (!this.page.strokes.length) this._say('fail.blank');
      else if (lastWrong && this.random() < 0.6) this._say('fail.guessed', { thing, wrongThing: this.byId[lastWrong.label].withArticle });
      else this._say('fail', { thing });
    }
    this._mood('laugh', 1200);
    if (this.candles <= 0) return this._after(2600, () => this._die());
    this._after(2500, () => this._say(`candle.${this.candles}`));
    this._after(5000, () => this._nextPage());
  }

  _die() {
    const s = this.stats.data;
    this.state = 'dead';
    s.deaths++;
    s.lastPages = this.pageNo - 1;
    s.bestPages = Math.max(s.bestPages, s.lastPages);
    this.stats.save();
    this._say('death');
    this._mood('lean stare', 4000);
    this._after(2200, () => {
      $('dead-drawing').src = this.page.canvas.toDataURL('image/png');
      $('dead-stats').textContent = `Pages survived: ${s.lastPages}     Best: ${s.bestPages}     Times drawn into the collection: ${s.deaths}`;
      $('dead').hidden = false;
      $('again').focus();
    });
  }

  // ---- every frame ----------------------------------------------------------------------------------------

  _frame(now) {
    if (this.state === 'draw') {
      this.recognizer.tick(now);
      const ink = this.page.ink();
      const guess = this.guesser.consider(this.recognizer.ranked(8), ink, now);
      if (guess) this._artistGuesses(guess, now);
      if (this.state === 'draw') {
        if (!ink && !this._saidIdle && now - this.startedAt > 6000) {
          this._saidIdle = true;
          this._say('idle');
        } else if (ink >= GUESSING.minInk && now - this._lastSpoke > 5500) {
          this._lastSpoke = now;
          this._say('thinking');
          this._mood('lean', 1200);
        }
      }
    } else if (this.state === 'watch') {
      this.page.show(this.drawing, Math.min(1, Math.max(0, (now - this.startedAt) / REVERSE_DRAW_MS)));
    }
    if (this.state === 'draw' || this.state === 'watch') {
      const left = Math.min(this.total, (this.endsAt - now) / 1000);
      this._timer(Math.max(0, left), this.total);
      if (left <= 0) this._failed();
    }
    this.onFrame?.(now);
  }

  _key(e) {
    // Enter on the death screen sits you back down (a focused button already handles its own Enter)
    if (this.state === 'dead' && e.key === 'Enter' && !$('dead').hidden && e.target.tagName !== 'BUTTON') return this.startRun();
    if (this.state !== 'draw') return;
    const k = e.key.toLowerCase();
    if (k === 'z' && (e.ctrlKey || e.metaKey)) this.page.undo();
    else if (k === 'e') this._tool('eraser');
    else if (k === 'b' || k === 'p') this._tool('pencil');
    else if (k === 'delete') this.page.clear();
    else return;
    e.preventDefault();
  }

  // ---- small helpers for the things on the table ----------------------------------------------------------

  _tool(tool) {
    this.page.tool = tool;
    for (const b of $('tools').querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === tool);
  }

  _say(pool, fields) {
    this._sayText(this.dialogue.line(pool, fields));
  }

  _sayText(text) {
    if (text) $('say').textContent = text;
  }

  _mood(classes, ms) {
    const a = $('artist');
    const list = classes.split(' ');
    a.classList.add(...list);
    this._after(ms, () => a.classList.remove(...list));
  }

  _listGuess(text, right) {
    const li = document.createElement('li');
    li.textContent = text;
    li.className = right ? 'right' : 'wrong';
    $('guesses').append(li);
  }

  _card(label, word, note) {
    $('card-label').textContent = label;
    $('card-word').textContent = word;
    $('card-note').textContent = note;
  }

  _timer(left, total) {
    $('timer-n').textContent = Math.ceil(left);
    $('timer-ring').style.strokeDashoffset = String(RING * (1 - left / total));
    $('timer').classList.toggle('low', left <= 5 && (this.state === 'draw' || this.state === 'watch'));
  }

  _showCandles() {
    $('table').dataset.candles = this.candles;
    [...$('candles').children].forEach((c, i) => c.classList.toggle('out', i >= this.candles));
  }

  _after(ms, fn) {
    this._timeouts.push(setTimeout(fn, ms));
  }

  _clearTimeouts() {
    this._timeouts.forEach(clearTimeout);
    this._timeouts = [];
    $('artist').className.baseVal = 'artist';
  }
}
