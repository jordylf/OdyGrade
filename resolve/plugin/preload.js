const { contextBridge, ipcRenderer } = require('electron/renderer');
contextBridge.exposeInMainWorld('odyResolve', {
  info: () => ipcRenderer.invoke('ody:info'),
  pin: () => ipcRenderer.invoke('ody:pin'),
  capture: () => ipcRenderer.invoke('ody:capture'),
  ensureNodes: (confirmed) => ipcRenderer.invoke('ody:ensureNodes', confirmed),
  applyGrade: (cubeText) => ipcRenderer.invoke('ody:applyGrade', cubeText),
  setEnabled: (on, which) => ipcRenderer.invoke('ody:setEnabled', on, which),
  save: (text, kind) => ipcRenderer.invoke('ody:save', text, kind)
});
