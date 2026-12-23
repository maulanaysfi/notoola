const { contextBridge, ipcRenderer } = require('electron/renderer');
// window.jQuery = window.$ = require('jquery');

contextBridge.exposeInMainWorld('electronAPI', {
    send: (channel, data) => ipcRenderer.send(channel, data),
    receive: (channel, callback) => ipcRenderer.on(channel, (event, ...args) => callback(...args)),
    toggleRecord: () => ipcRenderer.send('toggle-record'),
    onRecordStarted: (callback) => ipcRenderer.on('record-started', (event, ...args) => callback(...args)),
    onRecordResponse: (callback) => ipcRenderer.on('record-response', (event, ...args) => callback(...args)),
    onRecordStopped: (callback) => ipcRenderer.on('record-stopped', (event, ...args) => callback(...args)),
    onRecordError: (callback) => ipcRenderer.on('record-error', (event, ...args) => callback(...args)),
    onRecordClosed: (callback) => ipcRenderer.on('record-closed', (event, ...args) => callback(...args)),
    onSummarizedResponse: (callback) => ipcRenderer.on('summarized-response', (event, ...args) => callback(...args)),
    onSummarizedError: (callback) => ipcRenderer.on('summarized-error', (event, ...args) => callback(...args)),
    onSummarizedClosed: (callback) => ipcRenderer.on('summarized-closed', (event, ...args) => callback(...args)),
    readTextFile: (filePath) => ipcRenderer.invoke('read-text-file', filePath)
});
