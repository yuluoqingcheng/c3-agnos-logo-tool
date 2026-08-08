const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectFile: (options) => ipcRenderer.invoke('dialog:selectFile', options),
  saveFile: (options) => ipcRenderer.invoke('dialog:saveFile', options),
  readDataUrl: (filePath) => ipcRenderer.invoke('file:readDataUrl', filePath),
  processImages: (params) => ipcRenderer.invoke('engine:processImages', params),
  testSsh: (config) => ipcRenderer.invoke('ssh:test', config),
  flashDevice: (params) => ipcRenderer.invoke('ssh:flash', params),
  exportRestorePack: (params) => ipcRenderer.invoke('engine:exportRestorePack', params),
  onLog: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('log:stream', subscription);
    return () => ipcRenderer.removeListener('log:stream', subscription);
  }
});
