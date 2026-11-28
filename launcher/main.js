'use strict';
/* Dead Draw Launcher: the small program DEADRAW-Setup.exe installs. It downloads the game from the GitHub releases
   named in config.json, updates it automatically whenever a newer release is out, and starts it.
   The work is in core.js; this file is the window and the messages between it and that work. */
const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const core = require('./core');

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
/* the game is large, so it goes in local app data, not the roaming profile */
const ROOT = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'DEADRAW Launcher')
  : app.getPath('userData');

if (!app.requestSingleInstanceLock()) app.quit();

/* --test-window: opens off the edge of the desktop and never takes focus, for automated checks */
const testWindow = process.argv.includes('--test-window');

let win = null;
let busy = null; // AbortController of a download under way

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 540,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    ...(testWindow ? { x: -30000, y: -30000, frame: false, focusable: false, skipTaskbar: true } : {}),
    show: false,
    useContentSize: true,
    backgroundColor: '#0a0806',
    title: 'Dead Draw Launcher',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => (testWindow ? win.showInactive() : win.show()));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => {
    busy?.abort();
    win = null;
  });
}

const send = (channel, data) => win && !win.isDestroyed() && win.webContents.send(channel, data);
/* errors cross to the window as plain objects */
const plain = e => ({
  code: e.code || 'error',
  message: e instanceof core.LauncherError ? e.message : String(e.message || e),
});

ipcMain.handle('launcher:state', () => ({
  installed: core.installed(ROOT),
  version: app.getVersion(),
  repo: config.repo,
}));

ipcMain.handle('launcher:check', async () => {
  try {
    return { release: await core.latestRelease(config) };
  } catch (e) {
    return { error: plain(e) };
  }
});

ipcMain.handle('launcher:install', async (_e, release) => {
  if (busy) return { error: { code: 'busy', message: 'A download is already under way.' } };
  busy = new AbortController();
  let last = 0;
  try {
    const record = await core.install(ROOT, release, {
      signal: busy.signal,
      onProgress: p => {
        const now = Date.now();
        if (p.stage === 'download' && now - last < 100 && p.done !== p.total) return;
        last = now;
        send('launcher:progress', p);
        if (win && p.stage === 'download' && p.total) win.setProgressBar(p.done / p.total);
        if (win && p.stage === 'unpack') win.setProgressBar(2); // above 1: Windows shows "working"
      },
    });
    return { installed: record };
  } catch (e) {
    return { error: plain(e) };
  } finally {
    busy = null;
    if (win && !win.isDestroyed()) win.setProgressBar(-1);
  }
});

ipcMain.handle('launcher:cancel', () => busy?.abort());

ipcMain.handle('launcher:play', () => {
  try {
    core.play(ROOT);
    setTimeout(() => app.quit(), 1500); // step out of the way once the game is starting
    return {};
  } catch (e) {
    return { error: plain(e) };
  }
});

ipcMain.handle('launcher:open-folder', () => shell.openPath(fs.existsSync(ROOT) ? ROOT : app.getPath('home')));
ipcMain.handle('launcher:open-page', () => shell.openExternal(`https://github.com/${config.repo}/releases`));

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
