// Deciding whether a guess is right. This is deliberately separate from recognition: the model only ever names
// what it sees, and this file alone knows what the answer was.

/* lower case, no punctuation, no leading "a / an / the", single spaces */
export function tidy(text) {
  return String(text)
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(a|an|the) /, '');
}

/* How many single-letter edits turn a into b (insert, delete, replace, or swap two neighbours) */
export function editDistance(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d = Array.from({ length: rows }, (_, i) => [i, ...new Array(cols - 1).fill(0)]);
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++)
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/* Did The Artist's guess (a model label) name the prompt? Exact labels only: the model has a fixed vocabulary. */
export function artistIsRight(prompt, label) {
  return prompt.accept.includes(label);
}

/* Did a person's typed guess name the prompt? Synonyms count, and so do small spelling mistakes:
   one wrong letter in words of 5 or more, two in words of 9 or more. Short words must be exact.
   `otherWords` is every answer belonging to the other concepts: a guess that is exactly one of those is a
   different answer, not a misspelling ("house" is not a typo of "horse"). */
export function typedIsRight(prompt, typed, otherWords = null) {
  const guess = tidy(typed);
  if (!guess) return false;
  if (prompt.typed.includes(guess)) return true;
  if (otherWords?.has(guess)) return false;
  for (const answer of prompt.typed) {
    const slack = answer.length >= 9 ? 2 : answer.length >= 5 ? 1 : 0;
    if (slack && Math.abs(guess.length - answer.length) <= slack && editDistance(guess, answer) <= slack) return true;
  }
  return false;
}
