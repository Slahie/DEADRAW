// Starts the real game in an off-screen test window and lets a script drive it: run code in the page, move the
// mouse, type, take screenshots. Nothing appears on the desktop, and it uses a throwaway profile, so the owner's
// real saves are never touched.
//
//   import { launch } from './harness.mjs';
//   const game = await launch();
//   await game.eval('document.title');
//   await game.screenshot('dist/test/title.png');
//   await game.close();
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/* `exe`: a packed game to test instead of the source (dist/win-unpacked/DEADRAW.exe). It gets the same
   off-screen window and throwaway profile, so it is safe to run. */
export async function launch({ port = 9333, args = [], exe = null } = {}) {
  const electron = createRequire(import.meta.url)('electron');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'deadraw-test-'));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE; // VS Code's terminal sets it, which would make Electron act as plain Node
  const child = spawn(exe || electron, [...(exe ? [] : [root]), '--test-window', `--profile=${profile}`, `--remote-debugging-port=${port}`, ...args], {
    env,
    stdio: 'ignore',
  });

  // wait for the window's debugging address
  let target = null;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(150);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find(t => t.type === 'page' && t.url.startsWith('app://'));
    } catch {
      // not listening yet
    }
  }
  if (!target) {
    child.kill();
    throw new Error('the test window never appeared');
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 0;
  const waiting = new Map();
  const consoleErrors = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && waiting.has(msg.id)) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      waiting.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');
  // the test window never has the keyboard, so tell the page to behave as if it did (typing, focus)
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });

  const game = {
    send,
    consoleErrors,
    /* runs an expression in the page and returns its value (promises are awaited) */
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    /* waits until an expression is truthy */
    async until(expression, timeoutMs = 15000, what = expression) {
      const end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        const v = await game.eval(expression);
        if (v) return v;
        await sleep(50);
      }
      throw new Error(`timed out waiting for: ${what}`);
    },
    async screenshot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      return file;
    },
    mouse: (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra }),
    async click(selector) {
      const p = await game.eval(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      await game.mouse('mousePressed', p.x, p.y);
      await game.mouse('mouseReleased', p.x, p.y);
    },
    type: text => send('Input.insertText', { text }),
    /* presses a key. Windows key codes are filled in, which the browser needs for Enter to submit a form. */
    async key(key, code = key, extra = {}) {
      const vk = { Enter: 13, Delete: 46, F3: 114 }[key] ?? (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
      const base = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...extra };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(key === 'Enter' ? { text: String.fromCharCode(13) } : {}) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    },
    /* draws a Quick, Draw!-style drawing ([[xs, ys], ...], 0..255) on the page with real mouse movement.
       `size` fixes the drawing's own width and height (so two calls line up); otherwise it is fitted. */
    async draw(strokes, { stepMs = 6, box = 0.6, size = null } = {}) {
      const r = await game.eval(`(() => { const r = document.getElementById('page').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
      let w = size || 1;
      let h = size || 1;
      if (!size)
        for (const [xs, ys] of strokes) {
          w = Math.max(w, ...xs);
          h = Math.max(h, ...ys);
        }
      const s = (box * r.w) / Math.max(w, h);
      const px = x => r.x + (r.w - w * s) / 2 + x * s;
      const py = y => r.y + (r.h - h * s) / 2 + y * s;
      for (const [xs, ys] of strokes) {
        await game.mouse('mousePressed', px(xs[0]), py(ys[0]));
        for (let i = 1; i < xs.length; i++) {
          // several small movements per segment, as a hand would make
          const steps = Math.max(1, Math.round(Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]) / 12));
          for (let k = 1; k <= steps; k++) {
            const t = k / steps;
            await game.mouse('mouseMoved', px(xs[i - 1] + (xs[i] - xs[i - 1]) * t), py(ys[i - 1] + (ys[i] - ys[i - 1]) * t));
            if (stepMs) await sleep(stepMs);
          }
        }
        await game.mouse('mouseReleased', px(xs.at(-1)), py(ys.at(-1)));
        await sleep(60);
      }
    },
    async close() {
      try {
        await game.eval('window.close()');
      } catch {
        // already gone
      }
      await sleep(300);
      child.kill();
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  return game;
}
