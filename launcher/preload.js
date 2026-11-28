'use strict';
/* What the launcher page may ask of main.js, and nothing else. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  state: () => ipcRenderer.invoke('launcher:state'),
  check: () => ipcRenderer.invoke('launcher:check'),
  install: release => ipcRenderer.invoke('launcher:install', release),
  cancel: () => ipcRenderer.invoke('launcher:cancel'),
  play: () => ipcRenderer.invoke('launcher:play'),
  openFolder: () => ipcRenderer.invoke('launcher:open-folder'),
  openPage: () => ipcRenderer.invoke('launcher:open-page'),
  onProgress: fn => ipcRenderer.on('launcher:progress', (_e, p) => fn(p)),
});
