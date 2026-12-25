const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipfetch', {
  // Engine & downloads
  getEngineStatus: () => ipcRenderer.invoke('engine:status'),
  updateYtdlp: () => ipcRenderer.invoke('engine:updateYtdlp'),
  testCookies: (settingsOverride) => ipcRenderer.invoke('cookies:test', settingsOverride),
  persistCookiesFile: (srcPath) => ipcRenderer.invoke('cookies:persist', srcPath),
  saveCookiesProfile: (profile) => ipcRenderer.invoke('cookies:saveProfile', profile),
  deleteCookiesProfile: (id) => ipcRenderer.invoke('cookies:deleteProfile', id),
  acceptTerms: () => ipcRenderer.invoke('legal:accept'),
  fetchInfo: (url, mode) => ipcRenderer.invoke('media:fetchInfo', { url, mode }),
  startDownload: (job) => ipcRenderer.invoke('download:start', job),
  cancelDownload: (jobId) => ipcRenderer.invoke('download:cancel', jobId),
  onDownloadProgress: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('download:progress', handler);
    return () => ipcRenderer.removeListener('download:progress', handler);
  },

  // Settings & history & arcade
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  updateArcadeScore: (game, score, lowerIsBetter) =>
    ipcRenderer.invoke('arcade:score', { game, score, lowerIsBetter }),
  getHistory: () => ipcRenderer.invoke('history:get'),
  removeHistory: (id) => ipcRenderer.invoke('history:remove', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  exportState: () => ipcRenderer.invoke('sync:export'),
  importState: (payload) => ipcRenderer.invoke('sync:import', payload),
  exportStateFile: () => ipcRenderer.invoke('sync:exportFile'),
  importStateFile: () => ipcRenderer.invoke('sync:importFile'),
  exportHistoryCsv: () => ipcRenderer.invoke('history:exportCsv'),

  // Auth & Web App companion
  authSignUpLocal: (data) => ipcRenderer.invoke('auth:signup', data),
  authSignInLocal: (data) => ipcRenderer.invoke('auth:signin', data),
  authSignOut: () => ipcRenderer.invoke('auth:signout'),
  openWebCompanion: (url) => ipcRenderer.invoke('web:openCompanion', url),
  cancelBrowserAuth: () => ipcRenderer.invoke('auth:cancelBrowser'),
  startGoogleOAuth: (clientId) => ipcRenderer.invoke('auth:googleOAuth', clientId),
  onAuthSynced: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('auth:synced', handler);
    return () => ipcRenderer.removeListener('auth:synced', handler);
  },
  onAuthSyncTimeout: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('auth:syncTimeout', handler);
    return () => ipcRenderer.removeListener('auth:syncTimeout', handler);
  },

  // OS helpers
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (text) => ipcRenderer.invoke('clipboard:write', text),
  pickDirectory: () => ipcRenderer.invoke('dialog:pickDirectory'),
  pickCookiesFile: () => ipcRenderer.invoke('dialog:pickCookiesFile'),
  openPath: (targetPath) => ipcRenderer.invoke('shell:openPath', targetPath),
  showInFolder: (targetPath) => ipcRenderer.invoke('shell:showInFolder', targetPath),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  notify: (title, body) => ipcRenderer.invoke('shell:notify', { title, body }),
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
});
