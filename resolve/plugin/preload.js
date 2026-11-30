const { contextBridge, ipcRenderer } = require('electron/renderer');
contextBridge.exposeInMainWorld('odyResolve', {
  info: () => ipcRenderer.invoke('ody:info'),
  pin: () => ipcRenderer.invoke('ody:pin'),
  capture: () => ipcRenderer.invoke('ody:capture'),
  confirm: () => ipcRenderer.invoke('ody:confirm'),
  ensureNodes: (confirmed) => ipcRenderer.invoke('ody:ensureNodes', confirmed),
  applyGrade: (cubeText) => ipcRenderer.invoke('ody:applyGrade', cubeText),
  setEnabled: (on) => ipcRenderer.invoke('ody:setEnabled', on),
  setBalance: (values) => ipcRenderer.invoke('ody:setBalance', values),
  setSkinTone: (tone) => ipcRenderer.invoke('ody:setSkinTone', tone),
  setSwitch: (name, on) => ipcRenderer.invoke('ody:setSwitch', name, on),
  restoreOriginal: () => ipcRenderer.invoke('ody:restoreOriginal'),
  saveStill: () => ipcRenderer.invoke('ody:saveStill'),
  save: (text, kind) => ipcRenderer.invoke('ody:save', text, kind)
});
