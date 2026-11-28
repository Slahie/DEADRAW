'use strict';
/* The launcher's work, with no window in it (main.js puts a window on top): find the newest release of the game on
   GitHub, download it, unpack it beside the old one, swap it in, and start it.

   Under the launcher's own folder (%LOCALAPPDATA%\DEADRAW Launcher):
     game\            the packed game ("DEADRAW.exe" and what it needs)
     installed.json   which release that is
     download\        the zip while it comes down; cleared once it's in
   Saves aren't here: the game keeps them in %APPDATA%\DEADRAW, so installing, updating or uninstalling never
   touches them.

   A release is any published (not draft, not pre-release) GitHub release on config.repo with an asset named
   exactly config.asset. .github/workflows/release.yml makes one on every push to main. */
/* Electron's own fs reads .asar files as folders, which breaks deleting an old game; original-fs is the plain one. */
const fs = process.versions && process.versions.electron ? require('original-fs') : require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { Readable, Transform } = require('stream');
const { pipeline } = require('stream/promises');

const GAME_EXE = { win32: 'DEADRAW.exe' }[process.platform] || 'deadraw';
/* DEADRAW_LAUNCHER_API points the launcher at a stand-in for GitHub, for testing */
const API = (process.env.DEADRAW_LAUNCHER_API || 'https://api.github.com').replace(/\/$/, '');
const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'DEADRAW-Launcher' };

/* an error the window can show in plain words; `code` lets it choose what to offer next */
class LauncherError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/* Deletes a folder, retrying briefly if Windows still has a file open (antivirus); true when it's gone */
function rmDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  } catch {}
  return !fs.existsSync(dir);
}
/* A folder that won't go is renamed out of the way and retried on the next update */
function clearAway(dir) {
  if (rmDir(dir)) return;
  try {
    fs.renameSync(dir, `${dir}-${Date.now()}`);
  } catch {}
}
function paths(root) {
  return {
    root,
    game: path.join(root, 'game'),
    next: path.join(root, 'game.next'),
    old: path.join(root, 'game.old'),
    download: path.join(root, 'download'),
    record: path.join(root, 'installed.json'),
  };
}

/* the installed release, or null when there's no game to play */
function installed(root) {
  const p = paths(root);
  try {
    const rec = JSON.parse(fs.readFileSync(p.record, 'utf8'));
    return fs.existsSync(path.join(p.game, GAME_EXE)) ? rec : null;
  } catch {
    return null;
  }
}

/* the newest release that carries the game, or null when there are none yet */
async function latestRelease(config) {
  let res;
  try {
    res = await fetch(`${API}/repos/${config.repo}/releases?per_page=30`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new LauncherError('offline', "Can't reach GitHub. Check the internet connection.");
  }
  if (res.status === 404)
    throw new LauncherError('no-repo', `github.com/${config.repo} can't be found. It may be private.`);
  if (res.status === 403 || res.status === 429)
    throw new LauncherError('busy', 'GitHub is busy right now (too many checks). Try again in a few minutes.');
  if (!res.ok) throw new LauncherError('offline', `GitHub answered ${res.status}. Try again in a little while.`);
  for (const r of await res.json()) {
    if (r.draft || r.prerelease) continue;
    const asset = (r.assets || []).find(a => a.name === config.asset);
    if (!asset) continue;
    return {
      tag: r.tag_name,
      name: r.name || r.tag_name,
      notes: r.body || '',
      published: r.published_at,
      url: asset.browser_download_url,
      size: asset.size,
      /* GitHub keeps a SHA-256 of every uploaded file ("sha256:<hex>") */
      sha256: /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '')?.[1]?.toLowerCase() || null,
    };
  }
  return null;
}

/* Downloads a release into place. onProgress gets { stage: 'download', done, total } as bytes arrive, then
   { stage: 'unpack' }. An AbortSignal cancels; the installed game is left as it was if anything fails. */
async function install(root, release, { onProgress = () => {}, signal } = {}) {
  const p = paths(root);
  try {
    for (const e of fs.readdirSync(root, { withFileTypes: true }))
      if (e.isDirectory() && /^game\.(old|next)-\d+$/.test(e.name)) rmDir(path.join(root, e.name));
  } catch {}
  fs.mkdirSync(p.download, { recursive: true });
  const zip = path.join(p.download, 'game.zip');
  const part = zip + '.part';

  let res;
  try {
    res = await fetch(release.url, { headers: { 'User-Agent': HEADERS['User-Agent'] }, signal });
  } catch {
    if (signal?.aborted) throw new LauncherError('cancelled', 'Download cancelled.');
    throw new LauncherError('offline', "The download couldn't start. Check the internet connection.");
  }
  if (!res.ok) throw new LauncherError('offline', `The download answered ${res.status}. Try again later.`);
  const total = Number(res.headers.get('content-length')) || release.size || 0;
  const hash = crypto.createHash('sha256');
  let done = 0;
  try {
    await pipeline(
      Readable.fromWeb(res.body),
      new Transform({
        transform(chunk, _enc, next) {
          hash.update(chunk);
          done += chunk.length;
          onProgress({ stage: 'download', done, total });
          next(null, chunk);
        },
      }),
      fs.createWriteStream(part),
    );
  } catch (e) {
    fs.rmSync(part, { force: true });
    if (signal?.aborted) throw new LauncherError('cancelled', 'Download cancelled.');
    if (e.code === 'ENOSPC') throw new LauncherError('disk', 'The disk is full. Free some space and try again.');
    throw new LauncherError('offline', 'The download stopped part way. Check the connection and try again.');
  }
  if (total && done !== total) {
    fs.rmSync(part, { force: true });
    throw new LauncherError('offline', 'The download stopped part way. Check the connection and try again.');
  }
  if (release.sha256 && hash.digest('hex') !== release.sha256) {
    fs.rmSync(part, { force: true });
    throw new LauncherError('corrupt', "The download didn't arrive intact. Try again.");
  }
  fs.renameSync(part, zip);

  onProgress({ stage: 'unpack' });
  clearAway(p.next);
  fs.mkdirSync(p.next, { recursive: true });
  try {
    await unzip(zip, p.next);
  } catch {
    rmDir(p.next);
    throw new LauncherError('corrupt', "The download couldn't be unpacked. Try again.");
  }
  const top = gameFolderIn(p.next);
  if (!top) {
    rmDir(p.next);
    throw new LauncherError('corrupt', `The download has no ${GAME_EXE} in it.`);
  }

  /* the old game steps aside first, so a game that's still open (files locked) stops the update before anything
     is lost */
  clearAway(p.old);
  if (fs.existsSync(p.game)) {
    try {
      fs.renameSync(p.game, p.old);
    } catch {
      rmDir(p.next);
      throw new LauncherError('running', 'Dead Draw is still open. Close the game, then update again.');
    }
  }
  fs.renameSync(top, p.game);
  const record = { tag: release.tag, name: release.name, installedAt: new Date().toISOString() };
  fs.writeFileSync(p.record, JSON.stringify(record, null, 2) + '\n');
  rmDir(p.next);
  clearAway(p.old);
  rmDir(p.download);
  return record;
}

/* the folder holding the game's exe: the zip's top, or its single subfolder */
function gameFolderIn(dir) {
  if (fs.existsSync(path.join(dir, GAME_EXE))) return dir;
  const subs = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory());
  if (subs.length === 1 && fs.existsSync(path.join(dir, subs[0].name, GAME_EXE)))
    return path.join(dir, subs[0].name);
  return null;
}

/* Windows 10/11 ship tar.exe, which unpacks zips fast; the full path keeps Git's tar from answering instead.
   PowerShell's Expand-Archive is the fallback. */
function unzip(zip, dest) {
  const run = (cmd, args) =>
    new Promise((resolve, reject) => {
      const child = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      child.stderr.on('data', d => (err += d));
      child.on('error', reject);
      child.on('close', code => (code === 0 ? resolve() : reject(new Error(err || `exit ${code}`))));
    });
  if (process.platform !== 'win32') return run('unzip', ['-q', '-o', zip, '-d', dest]);
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  const ps = () =>
    run('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force`,
    ]);
  return fs.existsSync(tar) ? run(tar, ['-xf', zip, '-C', dest]).catch(ps) : ps();
}

/* Starts the installed game detached, so closing the launcher leaves it running */
function play(root) {
  const p = paths(root);
  const exe = path.join(p.game, GAME_EXE);
  if (!fs.existsSync(exe)) throw new LauncherError('missing', 'The game isn\u2019t installed yet.');
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(exe, [], { detached: true, stdio: 'ignore', cwd: p.game, env }).unref();
}

module.exports = { LauncherError, GAME_EXE, paths, installed, latestRelease, install, play, gameFolderIn };
