// Dead Draw: starts everything. Loads the data files and the recognition model, then the title screen leads to
// the table (game/game.js).

import { DrawingSurface } from './draw/surface.js';
import { Dialogue } from './game/dialogue.js';
import { Game } from './game/game.js';
import { buildPrompts } from './game/prompts.js';
import { Stats } from './game/stats.js';
import { Recognizer } from './recognition/recognizer.js';
import { DebugOverlay } from './ui/debug.js';

const MODEL = 'src/models/sketch-v1.json';
const $ = id => document.getElementById(id);
const json = async (url, optional = false) => {
  const res = await fetch(url);
  if (!res.ok) {
    if (optional) return null;
    throw new Error(`${url}: ${res.status}`);
  }
  return res.json();
};

function show(screen) {
  $('title').hidden = screen !== 'title';
  $('table').hidden = screen !== 'table';
}

async function boot() {
  if (window.desktop) {
    $('version').textContent = 'Early build · v' + (await window.desktop.version());
    $('quit').onclick = () => window.desktop.quit();
  } else $('quit').hidden = true;

  const [concepts, dialogueFile, artistDrawings] = await Promise.all([
    json('src/data/concepts.json'),
    json('src/data/dialogue.json'),
    json('src/data/artist-drawings.json', true),
  ]);
  const recognizer = await new Recognizer(MODEL).ready;
  const prompts = buildPrompts(concepts, recognizer.meta);
  const page = new DrawingSurface($('page'));
  const game = new Game({
    page,
    recognizer,
    prompts,
    dialogue: new Dialogue(dialogueFile),
    stats: new Stats(),
    artistDrawings,
    onLeave: () => show('title'),
  });
  const debug = new DebugOverlay($('debug'), { recognizer, guesser: game.guesser, page, prompts });
  let lastDebug = 0;
  game.onFrame = now => {
    if (now - lastDebug < 100) return;
    lastDebug = now;
    debug.update();
  };
  window.addEventListener('keydown', e => {
    if (e.key === 'F3') {
      e.preventDefault();
      debug.toggle();
    }
  });

  const start = $('new-run');
  start.textContent = 'New Run';
  start.disabled = false;
  start.onclick = () => {
    show('table');
    game.startRun();
  };
  start.focus();
  // for automated checks and poking around in DevTools
  window.DD = { game, page, recognizer, prompts, debug };
}

boot().catch(e => {
  // No stand-in is used if the real model can't load: the game says so instead of pretending.
  $('new-run').textContent = 'New Run';
  $('title-note').textContent = `The game couldn't start: ${e.message}`;
  console.error(e);
});
