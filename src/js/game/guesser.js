// When The Artist speaks a guess out loud.
//
// The recognizer has an opinion many times a second. This decides which of those opinions The Artist commits to
// saying, so it reads like something watching you draw: a first idea, then a better one as detail arrives.
//
// What it works from is only the model's ranked predictions, how much has been drawn and the clock. It is never
// told the answer: whether a spoken guess was right is decided afterwards, elsewhere (answers.js).

export const GUESSING = {
  minInk: 0.45, // pencil travel (in page widths) before it will say anything: no guessing from a dot
  firstIdea: 0.3, // how sure it must be to say its favourite idea
  otherIdea: 0.12, // how sure it must be to offer a next-best idea, once its favourite has already been said
  holdMs: 450, // an idea must stay its best unsaid idea this long before it says it
  gapMs: 1500, // breathing room between guesses, so each can be read (and laughed at)
};

export class Guesser {
  constructor(settings = GUESSING) {
    this.s = settings;
    this.reset();
  }

  reset() {
    this.said = []; // labels already guessed this round, in order
    this.candidate = null; // the idea it is currently warming to
    this.candidateSince = 0;
    this.lastSpoke = -Infinity;
  }

  /* ranked: [{ label, p }] best first. Returns { label, p, rank } when it decides to speak, otherwise null. */
  consider(ranked, ink, now) {
    if (ink < this.s.minInk || !ranked.length) {
      this.candidate = null;
      return null;
    }
    // its best idea that it hasn't already said
    const rank = ranked.findIndex(r => !this.said.includes(r.label));
    const idea = ranked[rank];
    const sureEnough = idea && idea.p >= (rank === 0 ? this.s.firstIdea : this.s.otherIdea);
    if (!sureEnough) {
      this.candidate = null;
      return null;
    }
    if (this.candidate !== idea.label) {
      this.candidate = idea.label;
      this.candidateSince = now;
    }
    if (now - this.candidateSince < this.s.holdMs || now - this.lastSpoke < this.s.gapMs) return null;
    this.said.push(idea.label);
    this.candidate = null;
    this.lastSpoke = now;
    return { label: idea.label, p: idea.p, rank };
  }
}
