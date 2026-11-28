# DEADRAW

## Play

Download **[DEADRAW-Setup.exe](https://github.com/Slahie/DEADRAW/releases/latest/download/DEADRAW-Setup.exe)** and run it. It installs the DEADRAW launcher, with a shortcut on the desktop and in the Start menu. You don't need to be an administrator.

Each time the launcher opens, it checks for a newer version and updates the game by itself, then shows **Play**. With no internet connection, the installed version still plays.

Windows may show a SmartScreen warning the first time, because the setup isn't code-signed. Click **More info → Run anyway**.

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
npm start                 # run the game from source (add -- --windowed for a window)
npm run start:launcher    # run the launcher from source
npm run build:game        # dist/win-unpacked/DEADRAW.exe
npm run zip:game          # dist/release/DEADRAW-Windows.zip
npm run build:launcher    # dist/launcher/DEADRAW-Setup.exe
```

| Path | What |
| --- | --- |
| `index.html`, `src/` | The game (Electron loads `index.html`) |
| `electron/` | The game's desktop window |
| `launcher/` | The launcher: `core.js` (download, verify, unpack, swap, start), `main.js` (window), `renderer.js`/`index.html`/`launcher.css` (page), `config.json` (repo + zip name), `installer.nsh` (uninstall cleanup) |
| `tools/` | `start.cjs` (runs Electron from VS Code's terminal), `zip-game.cjs`, `make-icon.cjs` (placeholder icon) |
| `build/icon.png` | App icon for the game and the launcher |

The launcher doesn't update itself. Changes to `launcher/` reach players only when they run a new `DEADRAW-Setup.exe`. Every release includes one.
