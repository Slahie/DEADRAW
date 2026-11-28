// Plays the real game in an off-screen window and checks Phase 1 end to end.   node tools/test/phase1.mjs
//
// It draws with real mouse movement, using other people's drawings that the model never trained on (the held-back
// Quick, Draw! drawings in tools/recognition/data, so `npm run model:download` and `model:prep` must have been run).
// Screenshots of each stage go to dist/test/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SketchModel } from '../../src/js/recognition/model.js';
import { preprocess, rasterize } from '../../src/js/recognition/raster.js';
import { heldOut } from '../recognition/heldout.mjs';
import { launch, root, sleep } from './harness.mjs';

const shots = path.join(root, 'dist', 'test');
const meta = JSON.parse(fs.readFileSync(path.join(root, 'src/models/sketch-v1.json'), 'utf8'));
const bin = fs.readFileSync(path.join(root, 'src/models/sketch-v1.bin'));
const model = new SketchModel(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));

/* A held-back drawing of `id` that the model does recognize (this test is about the game's plumbing; how often
   the model is right is measured separately by tools/recognition/check.mjs). Skips the first few, which The
   Artist may use for its own drawings. */
function drawingOf(id) {
  const all = heldOut(id, 120);
  const index = meta.labels.indexOf(id);
  for (const d of all.slice(20)) {
    const probs = model.predict(rasterize(preprocess(d)));
    if (probs[index] > 0.8 && d.length >= 2) return d;
  }
  throw new Error(`no recognizable held-back drawing of ${id}`);
}

const results = [];
const step = async (name, fn) => {
  const t = Date.now();
  try {
    await fn();
    results.push(`  ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    results.push(`  FAIL  ${name}: ${e.message}`);
    failed = true;
  }
  console.log(results.at(-1));
};
let failed = false;

const game = await launch();
const state = () => game.eval('DD.game.state');
const promptId = () => game.eval('DD.game.prompt.id');
const untilState = (s, ms = 20000) => game.until(`DD.game.state === '${s}'`, ms, `state ${s}`);
const shot = name => game.screenshot(path.join(shots, name + '.png'));
/* hurry the clock along instead of waiting out a whole timer */
const endSoon = ms => game.eval(`DD.game.endsAt = performance.now() + ${ms}`);

try {
  await step('the game loads with the real model and no errors', async () => {
    await game.until('window.DD && !document.getElementById("new-run").disabled', 20000, 'the title to be ready');
    assert.equal(await game.eval('document.getElementById("title-note").textContent'), '');
    assert.equal(await game.eval('DD.recognizer.labels.length'), meta.labels.length);
    assert.ok((await game.eval('DD.prompts.filter(p => p.verified).length')) >= 50);
    await shot('1-title');
  });

  // watch every message sent to the recognition worker for the rest of the test
  await game.eval(`(() => {
    window.sentToModel = [];
    const w = DD.recognizer.worker, post = w.postMessage.bind(w);
    w.postMessage = (m, ...rest) => { window.sentToModel.push(JSON.stringify(Object.keys(m)) + (m.type || '')); window.lastSent = m; return post(m, ...rest); };
  })()`);

  await step('New Run: The Artist greets a first-time player and gives a prompt', async () => {
    await game.click('#new-run');
    assert.equal(await state(), 'greet');
    assert.ok((await game.eval('document.getElementById("say").textContent')).length > 5);
    await untilState('draw');
    assert.equal(await game.eval('document.getElementById("card-word").textContent'), await game.eval('DD.game.prompt.name'));
    assert.equal(await game.eval('document.querySelectorAll(".candle:not(.out)").length'), 3);
  });

  await step('drawing with the mouse makes strokes, and the model guesses it', async () => {
    const id = await promptId();
    await game.key('F3');
    const drawing = drawingOf(id);
    await game.draw(drawing.slice(0, Math.ceil(drawing.length / 2)));
    await shot('2-drawing-part-way');
    assert.ok((await game.eval('DD.page.strokes.length')) >= 1, 'no strokes were recorded');
    await game.draw(drawing.slice(Math.ceil(drawing.length / 2)));
    await untilState('between', 12000);
    const guesses = await game.eval('[...document.querySelectorAll("#guesses li")].map(li => li.className + ":" + li.textContent)');
    assert.ok(guesses.at(-1).startsWith('right:'), `guesses were ${guesses}`);
    assert.equal(await game.eval('document.querySelectorAll(".candle:not(.out)").length'), 3);
    console.log(`        prompt "${id}", The Artist said: ${guesses.join(', ')}  |  "${await game.eval('document.getElementById("say").textContent')}"`);
    console.log(`        one look: ${JSON.stringify(await game.eval('(s => ({ prepareMs: +s.prepareMs.toFixed(2), modelMs: +s.modelMs.toFixed(1), roundTripMs: +s.roundTripMs.toFixed(0), looks: s.looks }))(DD.recognizer.stats)'))}`);
    await shot('3-guessed-right');
  });

  await step('the recognition worker is only ever sent strokes, never the prompt', async () => {
    const kinds = await game.eval('[...new Set(window.sentToModel)]');
    assert.deepEqual(kinds, ['["type","id","strokes"]look']);
    const last = await game.eval('JSON.stringify(window.lastSent)');
    for (const p of meta.labels) assert.ok(!last.includes(`"${p}"`), `a message to the model contained "${p}"`);
  });

  await step('a drawing of something else gets a wrong guess, and running out of time costs a candle', async () => {
    await untilState('draw');
    await game.key('F3');
    const id = await promptId();
    const other = (await game.eval('DD.game.prompt.category')) === 'vehicles' ? 'umbrella' : 'bicycle';
    await game.draw(drawingOf(other));
    await game.until('document.querySelectorAll("#guesses li.wrong").length > 0', 8000, 'a wrong guess');
    assert.equal(await state(), 'draw', 'a wrong guess must not end the page');
    assert.equal(await game.eval('document.querySelectorAll("#guesses li.right").length'), 0);
    await shot('4-wrong-guess');
    await endSoon(600);
    await untilState('between', 5000);
    assert.equal(await game.eval('DD.game.candles'), 2);
    assert.equal(await game.eval('document.querySelectorAll(".candle.out").length'), 1);
    assert.ok(await game.eval('document.getElementById("card").classList.contains("failed")'));
    console.log(`        prompt "${id}", drew a ${other}: "${await game.eval('document.getElementById("say").textContent')}"`);
    await sleep(400);
    await shot('5-candle-out');
  });

  await step('undo, eraser and clear change the strokes (and the model looks again)', async () => {
    await untilState('draw', 12000);
    const n = () => game.eval('DD.page.strokes.length');
    await game.draw([[[20, 200], [40, 40]], [[20, 200], [120, 120]], [[20, 200], [200, 200]]], { size: 255 });
    assert.equal(await n(), 3);
    await game.key('z', 'KeyZ', { modifiers: 2 }); // Ctrl+Z
    assert.equal(await n(), 2);
    await game.key('e', 'KeyE');
    assert.equal(await game.eval('DD.page.tool'), 'eraser');
    await game.draw([[[110, 110], [20, 140]]], { size: 255 }); // rub down through both lines
    assert.equal(await n(), 4, 'each of the two lines should have been cut in two');
    await game.key('b', 'KeyB');
    await game.key('Delete', 'Delete');
    assert.equal(await n(), 0);
    await game.key('z', 'KeyZ', { modifiers: 2 });
    assert.equal(await n(), 4, 'undo brings back the cleared page');
    await game.key('Delete', 'Delete');
  });

  await step('page 4: The Artist draws, a wrong typed guess is refused, a slightly misspelled right one wins', async () => {
    // finish page 3 by drawing its prompt, then page 4 is The Artist's turn
    await game.draw(drawingOf(await promptId()));
    await untilState('between', 12000);
    await untilState('watch', 8000);
    assert.equal(await game.eval('DD.game.pageNo'), 4);
    assert.equal(await game.eval('document.getElementById("card-word").textContent'), '?', 'the answer must not be on the card');
    await sleep(3500);
    await shot('6-the-artist-draws');
    const name = await game.eval('DD.game.prompt.name');
    await game.type(name === 'chair' ? 'table' : 'chair');
    await game.key('Enter', 'Enter');
    assert.equal(await state(), 'watch');
    assert.equal(await game.eval('document.querySelectorAll("#guesses li.wrong").length'), 1);
    // drop a letter from long names to check spelling tolerance
    await game.type(name.length >= 6 ? name.slice(0, 2) + name.slice(3) : name);
    await game.key('Enter', 'Enter');
    assert.equal(await state(), 'between');
    assert.equal(await game.eval('DD.game.candles'), 2);
  });

  await step('losing the last candle ends the run, and The Artist remembers next time', async () => {
    await untilState('draw', 8000);
    await game.eval('DD.game.candles = 1; DD.game._showCandles()');
    await endSoon(400);
    await untilState('dead', 8000);
    await game.until('!document.getElementById("dead").hidden', 6000, 'the death screen');
    await sleep(1800);
    await shot('7-dead');
    const save = JSON.parse(await game.eval('localStorage.getItem("deadraw.save.v1")'));
    assert.equal(save.deaths, 1);
    assert.equal(save.runs, 1);
    assert.equal(save.lastPages, 4);
    await game.click('#again');
    assert.equal(await state(), 'greet');
    assert.equal(await game.eval('DD.game.candles'), 3);
    assert.equal(await game.eval('document.querySelectorAll(".candle.out").length'), 0);
    console.log(`        on sitting down again: "${await game.eval('document.getElementById("say").textContent')}"`);
  });

  await step('it keeps up: frame rate while drawing', async () => {
    await untilState('draw', 8000);
    await game.eval('window.frames = 0; (function f() { window.frames++; requestAnimationFrame(f); })()');
    const t = Date.now();
    await game.draw(drawingOf(await promptId()), { stepMs: 4 });
    const fps = (await game.eval('window.frames')) / ((Date.now() - t) / 1000);
    console.log(`        ${fps.toFixed(0)} frames a second while drawing (off-screen window, with this test running beside it)`);
    assert.ok(fps > 30, `only ${fps.toFixed(0)} fps`);
  });

  await step('nothing went wrong in the page along the way', async () => {
    assert.deepEqual(game.consoleErrors, []);
  });
} finally {
  await game.close();
}
console.log(failed ? '\nPHASE 1 CHECK FAILED' : `\nall ${results.length} steps passed; screenshots in dist/test/`);
process.exit(failed ? 1 : 0);
