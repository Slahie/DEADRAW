'use strict';
// `npm start` runs the game from source; `npm run start:launcher` runs the launcher from source.
// VS Code's terminal sets ELECTRON_RUN_AS_NODE, which would make Electron act as plain Node, so it's removed here.
const { spawn } = require('child_process');
const path = require('path');
const electron = require('electron');

const root = path.join(__dirname, '..');
const target = process.argv[2] === 'launcher' ? path.join(root, 'launcher') : root;
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, [target, ...process.argv.slice(3)], { stdio: 'inherit', env });
child.on('close', code => process.exit(code ?? 0));
