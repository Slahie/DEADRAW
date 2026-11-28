// Picks The Artist's lines from the pools in src/data/dialogue.json and fills in the blanks.
// No language model: a pool per situation, and a memory of what was said recently so it doesn't repeat itself.

const capital = s => s.charAt(0).toUpperCase() + s.slice(1);

export class Dialogue {
  constructor(file, random = Math.random) {
    this.pools = file.pools;
    this.random = random;
    this.recent = [];
  }

  /* pool: a pool name, or a list of names (the first that exists and has a usable line wins).
     fields: values for the {blanks}. A {Blank} with a capital gets the value capitalised.
     A line that needs a blank nobody supplied is skipped. */
  line(pool, fields = {}) {
    for (const name of [].concat(pool)) {
      const usable = (this.pools[name] || []).filter(l =>
        [...l.matchAll(/\{(\w+)\}/g)].every(m => fields[m[1].charAt(0).toLowerCase() + m[1].slice(1)] != null),
      );
      if (!usable.length) continue;
      const fresh = usable.filter(l => !this.recent.includes(l));
      const from = fresh.length ? fresh : usable;
      const chosen = from[Math.floor(this.random() * from.length)];
      this.recent.push(chosen);
      if (this.recent.length > 14) this.recent.shift();
      return chosen.replace(/\{(\w+)\}/g, (_, key) => {
        const lower = key.charAt(0).toLowerCase() + key.slice(1);
        const v = String(fields[lower]);
        return key === lower ? v : capital(v);
      });
    }
    return '';
  }
}
