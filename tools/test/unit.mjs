// Quick checks of the game's rules that need no window: answer checking, when The Artist speaks, prompt picking,
// dialogue, and the stroke-to-picture code.   node tools/test/unit.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { artistIsRight, editDistance, tidy, typedIsRight } from '../../src/js/game/answers.js';
import { Dialogue } from '../../src/js/game/dialogue.js';
import { Guesser, GUESSING } from '../../src/js/game/guesser.js';
import { buildPrompts, PromptPicker, seededRandom } from '../../src/js/game/prompts.js';
import { normalize, pathLength, prefix, preprocess, rasterize, SIZE } from '../../src/js/recognition/raster.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const concepts = read('src/data/concepts.json');
const model = read('src/models/sketch-v1.json');
const prompts = buildPrompts(concepts, model);
const byId = Object.fromEntries(prompts.map(p => [p.id, p]));
let n = 0;
const test = (name, fn) => {
  fn();
  n++;
  console.log('  ok  ' + name);
};

test('every concept is in the model, and the other way round', () => {
  assert.deepEqual([...concepts.concepts.map(c => c.id)].sort(), [...model.labels].sort());
  assert.equal(new Set(model.labels).size, model.labels.length);
});

test('at least 50 concepts are verified as prompts', () => {
  const verified = prompts.filter(p => p.verified);
  assert.ok(verified.length >= 50, `only ${verified.length} verified`);
});

test('typed answers: names, synonyms, small spelling slips', () => {
  const others = p => new Set(prompts.filter(q => q !== p).flatMap(q => q.typed));
  const ok = (id, typed) => typedIsRight(byId[id], typed, others(byId[id]));
  assert.ok(ok('horse', 'horse'));
  assert.ok(ok('horse', '  A Horse! '));
  assert.ok(ok('horse', 'pony'));
  assert.ok(ok('horse', 'hrose')); // two letters swapped
  assert.ok(ok('television', 'tv'));
  assert.ok(ok('television', 'televison')); // a letter missing
  assert.ok(ok('teddy-bear', 'teddy bear'));
  assert.ok(ok('birthday cake', 'birthdaycake') || ok('birthday cake', 'birthday cak'));
  assert.ok(!ok('horse', 'house'), '"house" is another answer, not a misspelling of horse');
  assert.ok(!ok('cat', 'bat'), 'short words must be exact');
  assert.ok(!ok('cat', ''));
  assert.ok(!ok('horse', 'elephant'));
  assert.equal(tidy('The  T-Shirt!'), 't shirt');
  assert.equal(editDistance('kitten', 'sitting'), 3);
});

test("The Artist's guess is right only when it names the prompt", () => {
  assert.ok(artistIsRight(byId.horse, 'horse'));
  assert.ok(!artistIsRight(byId.horse, 'dog'));
});

test('The Artist waits for enough ink, holds an idea, and never repeats a guess', () => {
  const g = new Guesser();
  const ranked = [
    { label: 'dog', p: 0.5 },
    { label: 'horse', p: 0.2 },
    { label: 'cow', p: 0.05 },
  ];
  assert.equal(g.consider(ranked, GUESSING.minInk / 2, 0), null, 'too little drawn');
  assert.equal(g.consider(ranked, 1, 1000), null, 'has to hold the idea first');
  assert.equal(g.consider(ranked, 1, 1000 + GUESSING.holdMs).label, 'dog');
  assert.equal(g.consider(ranked, 1, 1100 + GUESSING.holdMs), null, 'breathing room between guesses');
  const t = 1000 + GUESSING.holdMs + GUESSING.gapMs;
  assert.equal(g.consider(ranked, 1, t).label, 'horse', 'its next-best idea, once the favourite has been said');
  assert.equal(g.consider(ranked, 1, t + GUESSING.gapMs + GUESSING.holdMs), null, 'cow is below the bar: it stays quiet');
  assert.equal(g.consider(ranked, 1, t + 2 * (GUESSING.gapMs + GUESSING.holdMs)), null);
  assert.deepEqual(g.said, ['dog', 'horse']);
});

test('prompt picking: only verified prompts, same seed same run, no quick repeats', () => {
  const run = seed => {
    const picker = new PromptPicker(prompts, seededRandom(seed));
    return Array.from({ length: 30 }, (_, i) => picker.next(i + 1));
  };
  const a = run(7);
  assert.deepEqual(a.map(p => p.id), run(7).map(p => p.id));
  assert.notDeepEqual(a.map(p => p.id), run(8).map(p => p.id));
  assert.ok(a.every(p => p.verified));
  assert.equal(new Set(a.slice(0, 20).map(p => p.id)).size, 20, 'no repeats in the first 20 pages');
  const early = a.slice(0, 3).filter(p => p.horror === 2).length;
  assert.ok(early <= 1, 'the first pages are mostly innocent');
});

test('dialogue fills blanks, capitalises, and skips lines it cannot fill', () => {
  const d = new Dialogue({ pools: { a: ['{Thing}. Is it {thing}?'], b: ['needs {missing}'], c: ['plain'] } }, () => 0);
  assert.equal(d.line('a', { thing: 'a horse' }), 'A horse. Is it a horse?');
  assert.equal(d.line(['b', 'c'], {}), 'plain');
  assert.equal(d.line('nope'), '');
  const real = new Dialogue(read('src/data/dialogue.json'));
  for (const pool of Object.keys(real.pools))
    assert.ok(real.line(pool, { thing: 'a horse', word: 'horse', wrongThing: 'a dog', guess: 'dog', deaths: 3, rounds: 5 }), pool);
});

test('stroke to picture: centred, right size, part-way drawings, tidy-up keeps the shape', () => {
  const square = [[[10, 110, 110, 10, 10], [10, 10, 110, 110, 10]]];
  const pic = rasterize(square);
  assert.equal(pic.length, SIZE * SIZE);
  const ink = (x, y) => pic[y * SIZE + x];
  assert.ok(ink(2, 14) > 0.5 && ink(25, 14) > 0.5, 'left and right edges of the square');
  assert.equal(ink(14, 14), 0, 'empty in the middle');
  assert.equal(ink(0, 0), 0, 'border stays clear');
  assert.ok(Math.abs(pathLength(prefix(square, 0.5)) - 200) < 1e-6);
  const dense = [[Array.from({ length: 200 }, (_, i) => i), Array.from({ length: 200 }, () => 5)]];
  assert.equal(preprocess(dense)[0][0].length, 2, 'a straight line needs only its two ends');
  assert.ok(Math.abs(Math.max(...normalize(square)[0][0]) - 255) < 1e-9);
  assert.deepEqual([...rasterize([])], new Array(SIZE * SIZE).fill(0));
});

console.log(`${n} unit checks passed`);
