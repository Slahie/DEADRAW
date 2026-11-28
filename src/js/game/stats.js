// What survives between runs: the numbers The Artist remembers you by. Kept in localStorage, which Electron
// stores in %APPDATA%\DEADRAW, a folder that updates and reinstalls never touch.

const KEY = 'deadraw.save.v1';
const fresh = () => ({
  runs: 0, // runs started
  deaths: 0, // runs ended with no candles
  bestPages: 0, // most pages survived in one run
  lastPages: 0, // pages survived in the previous run
  right: 0, // prompts The Artist guessed in time, ever
  // the most confident wrong guess it ever made about one of your drawings: { prompt, guess, p }
  worst: null,
});

export class Stats {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = fresh();
    try {
      Object.assign(this.data, JSON.parse(storage.getItem(KEY) || '{}'));
    } catch {
      // a damaged save starts over rather than stopping the game
    }
  }

  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // storage full or unavailable: the run still plays
    }
  }
}
