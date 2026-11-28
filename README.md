# Dead Draw

*You draw. It guesses. Your life depends on its answer.*

A psychological horror drawing game by Slahie Studios. You sit across a table from The Artist, draw a secret prompt, and it really tries to recognize what you draw. The logo is one word, **DEADRAW**, with the middle D shared by DEAD and DRAW.

- **What the game is meant to become:** [docs/MASTER_BUILD_PROMPT.md](docs/MASTER_BUILD_PROMPT.md) (the owner's full brief)
- **What is built and what is next:** [docs/ROADMAP.md](docs/ROADMAP.md)
- **The short brief every AI assistant reads first:** [AGENTS.md](AGENTS.md)
- **Licenses and credits:** [docs/CREDITS.md](docs/CREDITS.md)

## Play

Download **[DEADRAW-Setup.exe](https://github.com/Slahie/DEADRAW/releases/latest/download/DEADRAW-Setup.exe)** and run it. It installs the launcher, with a shortcut on the desktop and in the Start menu. You don't need to be an administrator.

Each time the launcher opens, it checks for a newer version and updates the game by itself, then shows **Play**. With no internet connection, the installed version still plays.

Windows may show a SmartScreen warning the first time, because the setup isn't code-signed. Click **More info → Run anyway**.

### Controls (current prototype)

| | |
| --- | --- |
| Draw | Left mouse button, pen or touch |
| Erase | Right mouse button, or **E** for the eraser and **B** for the pencil |
| Undo | **Ctrl+Z** |
| Clear the page | **Delete** |
| When The Artist draws | Type your guess and press **Enter** |
| See what The Artist sees | **F3** (the model's input picture, its ranked guesses, timings) |
| Full-screen on or off | **F11** or **Alt+Enter** |

## How the recognition works

The Artist's guesses come from a small neural network that runs on the player's own PC. Nothing is sent anywhere, and there is no service to pay for.

- It was trained on Google's Quick, Draw! dataset: real doodles by real people, about 4,500 per concept. Another 500 per concept were held back and never trained on. Every accuracy number in the game and in `src/models/*.json` is measured on those held-back drawings.
- Half the training pictures are unfinished drawings, so it can guess while you are still drawing.
- The model is only ever given your strokes. It is never told what you were asked to draw. Whether its guess was right is decided afterwards by separate code (`src/js/game/answers.js`).
- A concept is only used as a prompt if the measurements say the model reliably gets it ("verified": first guess right on at least 80% of unseen drawings, and in the top three on at least 93%).

To rebuild the model (needs Python with PyTorch and NumPy; downloads about 500 MB into `tools/recognition/data/`, which is not committed):

```
npm run model:download    # a slice of Quick, Draw! for every concept in src/data/concepts.json
npm run model:prep        # doodles -> training pictures, using the game's own stroke-to-picture code
npm run model:train       # trains, measures on the held-back drawings, writes src/models/sketch-v1.*
npm run model:check       # proves the game's JavaScript copy matches, and picks The Artist's drawings
```

Add `-- --epochs 8` to `model:train` for a longer, slightly better run (about 12 minutes per pass on a 6-core laptop).

## How updates ship

```
git push (to main)  ->  GitHub Actions builds the game + launcher  ->  new GitHub release  ->  launchers update on next open
```

- `.github/workflows/release.yml` runs on every push to `main`. Pushes that change only `*.md` files or `.vscode/` are skipped. You can also run it by hand from the Actions tab (**Run workflow**).
- The version is `major.minor` from `package.json` plus the workflow's run number (`v0.1.1`, `v0.1.2`, ...). To start a new series, change `"version"` in `package.json` (for example to `0.2.0`).
- Each release carries `DEADRAW-Windows.zip`, the game the launcher downloads, and `DEADRAW-Setup.exe`, the installer for new players.
- The launcher takes the newest published release that has `DEADRAW-Windows.zip`, checks it against the SHA-256 that GitHub records, unpacks it beside the old copy and swaps it in. A failed or cancelled download leaves the old version playable. If the game is still open, the update stops and asks you to close it.
- The repository must stay **public**, or launchers can't download from it.

## Where things go on a player's PC

| What | Where |
| --- | --- |
| Launcher | `%LOCALAPPDATA%\Programs\DEADRAW Launcher` |
| Game (downloaded by the launcher) | `%LOCALAPPDATA%\DEADRAW Launcher\game` |
| Saves | `%APPDATA%\DEADRAW`. Updating or uninstalling never touches it. |

Uninstalling the launcher also removes the downloaded game.

## Develop

```
npm install
npm start                 # run the game from source, full-screen (add -- --windowed for a window)
npm test                  # rule checks, then the real game played off-screen (needs the model data, see above)
npm run start:launcher    # run the launcher from source
npm run build:game        # dist/win-unpacked/DEADRAW.exe
npm run zip:game          # dist/release/DEADRAW-Windows.zip
npm run build:launcher    # dist/launcher/DEADRAW-Setup.exe
```

`npm test` opens the game in a window placed off the edge of the desktop, with a throwaway save, and plays it with real mouse movement. Screenshots of each stage land in `dist/test/`.

| Path | What |
| --- | --- |
| `index.html`, `src/styles.css` | The page the game runs in, and how it looks |
| `src/js/main.js` | Starts everything: loads data and the model, title screen |
| `src/js/draw/surface.js` | The sketchbook page: input, pencil, eraser, undo, strokes stored as vectors |
| `src/js/recognition/` | `raster.js` strokes → the model's 28×28 picture (shared with training); `model.js` the network in plain JavaScript; `worker.js` runs it off the main thread; `recognizer.js` the game's side, with smoothing |
| `src/js/game/` | `game.js` a run at the table; `guesser.js` when The Artist says a guess; `answers.js` whether a guess is right; `prompts.js` which concepts are prompts, and picking them; `dialogue.js` The Artist's lines; `stats.js` what it remembers between runs |
| `src/js/ui/debug.js` | The F3 overlay |
| `src/data/` | `concepts.json` every concept (name, category, horror level, accepted answers); `dialogue.json` The Artist's lines; `artist-drawings.json` what it draws on its turn (generated) |
| `src/models/` | The trained model: `sketch-v1.bin` (weights) and `sketch-v1.json` (labels, shapes, measured accuracy per concept) |
| `electron/` | The game's desktop window. Serves the game's files to the page as `app://game/` |
| `launcher/` | The launcher: `core.js` (download, verify, unpack, swap, start), `main.js` (window), `renderer.js`/`index.html`/`launcher.css` (page), `config.json` (repo + zip name), `installer.nsh` (uninstall cleanup) |
| `tools/recognition/` | Builds the model: `download.mjs`, `prep.mjs`, `train.py`, `check.mjs` (`heldout.mjs` reads the held-back drawings) |
| `tools/test/` | `unit.mjs` rule checks; `phase1.mjs` plays the real game off-screen; `harness.mjs` the off-screen window driver |
| `tools/` | `start.cjs` (runs Electron from VS Code's terminal), `zip-game.cjs`, `make-icon.cjs` (placeholder icon) |
| `build/icon.png` | App icon for the game and the launcher |
| `docs/` | The owner's brief, the roadmap, credits |

The launcher doesn't update itself. Changes to `launcher/` reach players only when they run a new `DEADRAW-Setup.exe`. Every release includes one.
