const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', { on: (c, f) => ipcRenderer.on('s:' + c, (_e, ...a) => f(...a)), send: (c, ...a) => ipcRenderer.send('s:' + c, ...a), ask: (c, ...a) => ipcRenderer.invoke('s:' + c, ...a), pathOf: (f) => webUtils.getPathForFile(f) });
