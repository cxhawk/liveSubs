const { contextBridge, ipcRenderer } = require('electron')

const mainWindow = process.argv.includes('--livesubs-window=main')
const sends = new Set(mainWindow ? [
  'showProjection', 'closeProjection', 'toggleProjectionFullscreen', 'openExternal',
  'showSubtitle', 'showLowerThird', 'showImage', 'updateSettings'
] : ['nextSubtitle', 'projectionReady', 'projectionError'])
const requests = new Set(mainWindow ? [
  'getDocumentsPath', 'mute', 'openImage', 'openImages', 'selectSubtitleFolder',
  'saveSubtitleFile', 'selectTxtFile', 'readTxtFile', 'getSyphonStatus'
] : [])
const subscriptions = new Set(mainWindow ? [
  'nextSubtitle', 'previousSubtitle', 'muteStatus', 'showProjection', 'clearSubtitle',
  'clearLowerThird', 'clearImage', 'projectionWindowOpened', 'projectionWindowClosed',
  'projectionFullscreenChanged', 'openPreferences', 'projectAtMax', 'syphonStatus'
] : ['showSubtitle', 'showLowerThird', 'showImage', 'updateSettings', 'setMuted'])

contextBridge.exposeInMainWorld('liveSubs', {
  send(channel, ...args) {
    if (sends.has(channel)) ipcRenderer.send(channel, ...args)
  },
  invoke(channel, ...args) {
    if (!requests.has(channel)) throw new Error('Unknown Live Subs request: ' + channel)
    return ipcRenderer.invoke(channel, ...args)
  },
  on(channel, listener) {
    if (!subscriptions.has(channel)) throw new Error('Unknown Live Subs event: ' + channel)
    const handler = (_event, ...args) => listener(...args)
    ipcRenderer.on(channel, handler)
    return () => ipcRenderer.removeListener(channel, handler)
  }
})
