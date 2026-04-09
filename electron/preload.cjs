const { contextBridge, ipcRenderer } = require('electron');

// Expose les contrôles de fenêtre (minimiser, fermer) au frontend Web
contextBridge.exposeInMainWorld('electronAPI', {
  closeWindow: () => ipcRenderer.send('window-close'),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
});
