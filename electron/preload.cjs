const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  startFocus: () => ipcRenderer.send('start-focus'),
  stopFocus: () => ipcRenderer.send('stop-focus'),
  exitApp: () => ipcRenderer.send('exit-app'),
  chatWithAI: (msg, apiKey, history) => ipcRenderer.invoke('chat-with-ai', msg, apiKey, history),
  onBlockerAlert: (callback) => {
    ipcRenderer.removeAllListeners('blocker-alert');
    ipcRenderer.on('blocker-alert', (event, data) => callback(data));
  }
});
