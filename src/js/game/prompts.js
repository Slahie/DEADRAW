// The prompt list for single-player, built from two files that are never mixed up:
//   src/data/concepts.json   what each concept is called, its category, its horror level, accepted answers
//   src/models/<model>.json  how well the model actually recognized each concept on drawings it had never seen
// A concept is only given to the player as a prompt if the measured numbers say The Artist can really get it.

import { tidy } from './answers.js';

// "Verified" means: on finished test drawings the model's first guess was right at least this often...
export const VERIFIED_TOP1 = 0.8;
// ...and the right answer was in its top three at least this often.
export const VERIFIED_TOP3 = 0.93;

export function buildPrompts(conceptsFile, modelMeta) {
  const measured = modelMeta.accuracy.perConcept;
  return conceptsFile.concepts
    .filter(c => measured[c.id])
    .map(c => {
      const m = measured[c.id];
      const name = c.name || c.id;
      const article = c.article ?? 'a';
      return {
        id: c.id,
        name,
        article,
        withArticle: article ? `${article} ${name}` : name,
        category: c.category,
        horror: c.horror,
        accept: [c.id], // model labels that count as this prompt
        typed: [...new Set([name, c.id, ...c.answers].map(tidy))], // what a person may type
        seconds: 30,
        recognition: 'local',
        verified: m.top1_100 >= VERIFIED_TOP1 && m.top3_100 >= VERIFIED_TOP3,
        measured: m,
        // harder = the model needs more of the drawing before it sees it
        difficulty: m.top1_50 >= 0.75 ? 1 : m.top1_50 >= 0.55 ? 2 : 3,
      };
    });
}

/* A small seeded random-number generator: the same seed gives the same run (daily challenges, replays, tests) */
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Chooses prompts for a run: no repeats until most have been used, and the mood darkens as the run goes on.
   A first, simple version of the brief's horror escalation; the full horror director comes later. */
export class PromptPicker {
  constructor(prompts, random = Math.random) {
    this.pool = prompts.filter(p => p.verified);
    this.random = random;
    this.recent = [];
  }

  next(round) {
    // share of prompts that should be innocent (horror 0) / uneasy (1) / disturbing (2), by how far in we are
    const mix = round < 4 ? [0.8, 0.18, 0.02] : round < 9 ? [0.5, 0.3, 0.2] : [0.25, 0.3, 0.45];
    const keepOut = Math.min(this.recent.length, Math.floor(this.pool.length * 0.6));
    const fresh = this.pool.filter(p => !this.recent.slice(-keepOut).includes(p.id));
    let roll = this.random();
    const level = roll < mix[0] ? 0 : roll < mix[0] + mix[1] ? 1 : 2;
    let choices = fresh.filter(p => p.horror === level && p.difficulty <= (round < 3 ? 1 : round < 7 ? 2 : 3));
    if (!choices.length) choices = fresh.filter(p => p.horror === level);
    if (!choices.length) choices = fresh.length ? fresh : this.pool;
    const pick = choices[Math.floor(this.random() * choices.length)];
    this.recent.push(pick.id);
    return pick;
  }
}
