'use strict';
// Dead Draw's desktop shell: one window that loads index.html.
//
// The game's files are served to the window from app://game/ instead of file://, so JavaScript modules, workers
// and fetch() behave as they do on a normal website. Saves made with localStorage live in %APPDATA%\DEADRAW, so
// the launcher can replace the game without touching them.
//
// For automated checks (never needed by a player):
//   --windowed            a normal window instead of full-screen
//   --test-window         opens off the edge of the desktop and never takes focus, so nothing covers the screen
//   --profile=<folder>    keep saves and settings in <folder> instead of the real ones
//   --remote-debugging-port=<n>   (Chromium's own switch) lets a script drive the window
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const flag = name => process.argv.includes('--' + name);
const value = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const testWindow = flag('test-window');

if (value('profile')) app.setPath('userData', path.resolve(value('profile')));
app.commandLine.appendSwitch('ignore-gpu-blocklist');
// an off-screen test window would otherwise be treated as hidden and stop drawing
if (testWindow) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

if (!testWindow && !app.requestSingleInstanceLock()) app.quit();

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    fullscreen: !flag('windowed') && !testWindow,
    ...(testWindow
      ? { width: 1280, height: 720, x: -30000, y: -30000, frame: false, focusable: false, skipTaskbar: true }
      : {}),
    useContentSize: true,
    show: false,
    backgroundColor: '#0a0806',
    title: 'Dead Draw',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => (testWindow ? win.showInactive() : win.show()));
  win.loadURL('app://game/index.html');

  // F11 or Alt+Enter toggles fullscreen.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });

  // Never navigate the game window away; open real links in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
}

/* app://game/<path> -> the file at <path> inside the game's folder, and nothing outside it */
function serveGameFiles() {
  protocol.handle('app', request => {
    const { host, pathname } = new URL(request.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    if (host !== 'game' || !file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('Not found', { status: 404 }));
  });
}

ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('app:quit', () => app.quit());

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.whenReady().then(() => {
  serveGameFiles();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
