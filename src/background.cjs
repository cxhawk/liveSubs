'use strict'

const { app, protocol, net, BrowserWindow, screen, globalShortcut, dialog, shell, ipcMain } = require('electron')
const { readFile, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { updateElectronApp } = require('update-electron-app')

const rendererRoot = path.resolve(__dirname, '../dist')
const devURL = !app.isPackaged && process.env.LIVESUBS_DEV_URL

function rendererURL(page) {
  return new URL(page, devURL || 'app://./').href
}

function rendererPreferences(windowType) {
  return {
    preload: path.join(__dirname, 'preload.cjs'),
    additionalArguments: ['--livesubs-window=' + windowType]
  }
}

let mainWindow = null
let projectionWindow = null
const readyOutputs = new Set()
let muted = false
let projectionSettings
let currentSubtitle = null
let currentLowerThird = null
let currentImage = null
let isProjectionFullscreen = false
const supportsSyphon = process.platform === 'darwin' && process.arch === 'arm64'
const syphonSizes = {
  '1080p': { width: 1920, height: 1080 },
  '720p': { width: 1280, height: 720 }
}
let syphonRequested = false
let syphonSession = null
let syphonStatus = { supported: supportsSyphon, state: 'off' }

function sendToOutputs(channel, value) {
  for (const contents of readyOutputs) {
    if (!contents.isDestroyed()) contents.send(channel, value)
  }
}

function setSyphonStatus(state) {
  syphonStatus = { supported: supportsSyphon, state, size: syphonSession?.size }
  mainWindow?.webContents.send('syphonStatus', syphonStatus)
}

function stopSyphon() {
  const session = syphonSession
  syphonSession = null
  if (!session) return

  readyOutputs.delete(session.contents)
  try {
    session.output.dispose()
  } finally {
    if (session.window && !session.window.isDestroyed()) session.window.destroy()
  }
}

function failSyphon(error) {
  console.error('Syphon output failed:', error)
  stopSyphon()
  setSyphonStatus('error')
}

function syncSyphon(enabled, resolution) {
  if (!supportsSyphon) return
  const size = resolution === '720p' ? syphonSizes['720p'] : syphonSizes['1080p']
  if (enabled === syphonRequested) {
    if (syphonSession && syphonSession.size !== size) {
      try {
        syphonSession.output.setResolution(size.width, size.height)
        syphonSession.size = size
        setSyphonStatus(syphonStatus.state)
      } catch (error) {
        failSyphon(error)
      }
    }
    return
  }
  syphonRequested = enabled
  if (!enabled) {
    stopSyphon()
    setSyphonStatus('off')
    return
  }

  setSyphonStatus('starting')
  try {
    if (!app.isPackaged) {
      const { restoreSyphonFrameworkLinks } = require('./syphon-framework.cjs')
      const packageDirectory = path.dirname(require.resolve('electron-syphon/package.json'))
      restoreSyphonFrameworkLinks(path.join(packageDirectory, 'Frameworks', 'Syphon.framework'))
    }
    const { SyphonOutput } = require('electron-syphon')
    const output = new SyphonOutput('Live Subs')
    const session = syphonSession = { output, size }
    if (!output.name) throw new Error('Unable to create the Syphon server')

    const window = session.window = new BrowserWindow({
      ...size,
      show: false,
      transparent: true,
      backgroundColor: '#00000000',
      webPreferences: {
        ...rendererPreferences('syphon'),
        offscreen: { useSharedTexture: true, deviceScaleFactor: 1 },
        backgroundThrottling: false
      }
    })
    const contents = session.contents = window.webContents
    const failIfCurrent = error => {
      if (syphonSession === session) failSyphon(error)
    }

    contents.setFrameRate(60)
    contents.setAudioMuted(true)
    contents.on('render-process-gone', (_event, details) => failIfCurrent(details.reason))
    window.on('closed', () => failIfCurrent('Output window closed'))
    output.attach(contents, size)
    window.loadURL(rendererURL('projection.html')).catch(failIfCurrent)
  } catch (error) {
    failSyphon(error)
  }
}

// Scheme must be registered before the app is ready
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { secure: true, standard: true, supportFetchAPI: true, corsEnabled: true } },
  { scheme: 'atom', privileges: { secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
])

// Auto updater
if (app.isPackaged) {
  updateElectronApp({ repo: 'cxhawk/liveSubs', updateInterval: '1 hour' })
}

ipcMain.on("showProjection", (event, arg) => {
  showProjection(arg)
})

ipcMain.on("closeProjection", () => {
  closeProjection()
})

ipcMain.on("projectAtMax", (event, arg) => {
  projectAtMax(arg)
})

ipcMain.on("toggleProjectionFullscreen", (event, arg) => {
  toggleProjectionFullscreen(arg)
})

ipcMain.on("openExternal", (event, url) => {
  if (url === 'https://github.com/cxhawk/liveSubs') shell.openExternal(url)
})

ipcMain.handle("mute", () => {
  return toggleHideAll()
})

ipcMain.handle("getDocumentsPath", () => app.getPath("documents"))
ipcMain.handle("getSyphonStatus", () => syphonStatus)

ipcMain.handle("openImage", () => {
  return dialog.showOpenDialogSync({
    title: "Open background image file",
    filters: [
      { name: 'Images', extensions: ['jpg', 'png'] }
    ]
  });
})

ipcMain.handle("openImages", () => {
  return dialog.showOpenDialogSync({
    title: "Open image files",
    filters: [
      { name: 'Images', extensions: ['jpg', 'png', 'webm', 'mp4'] }
    ],
    buttonLabel: "Load",
    properties: [
      "multiSelections", "openFile"
    ]
  });
})

ipcMain.handle("selectSubtitleFolder", () => {
  return dialog.showOpenDialog({
    title: "Select folder to save subtitle files",
    buttonLabel: "Select Folder",
    properties: ["openDirectory", "createDirectory"]
  });
})

ipcMain.handle("saveSubtitleFile", async (_event, { directory, fileName, content, overwrite = true }) => {
  try {
    if (fileName !== path.basename(fileName) || path.extname(fileName) !== '.txt') {
      return { success: false, error: 'Invalid subtitle filename' };
    }
    await writeFile(path.join(directory, fileName), content, {
      encoding: 'utf8',
      flag: overwrite ? 'w' : 'wx'
    });
    return { success: true };
  } catch (error) {
    if (!overwrite && error.code === 'EEXIST') return { success: false, alreadyExists: true };
    console.error('Error saving subtitle file:', error);
    return { success: false, error: error.message };
  }
})

ipcMain.handle("selectTxtFile", () => {
  return dialog.showOpenDialog({
    title: "Select subtitle file to import",
    buttonLabel: "Import",
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ["openFile"]
  });
})

ipcMain.handle("readTxtFile", async (event, filePath) => {
  try {
    const content = await readFile(filePath, 'utf8');
    return { success: true, content: content };
  } catch (error) {
    console.error('Error reading file:', error);
    return { success: false, error: error.message };
  }
})

function toggleHideAll() {
  muted = !muted
  sendToOutputs("setMuted", muted)
  mainWindow?.webContents.send("muteStatus", muted)
}

async function showProjection(settings) {
  if (projectionWindow === null) {
    projectionSettings = settings
    projectionWindow = new BrowserWindow({
      fullscreenable: true, 
      backgroundColor: settings.backgroundColor, 
      show: false,
      width: 800,
      height: 600,
      autoHideMenuBar: true,
      webPreferences: rendererPreferences('projection')
    })
    const contents = projectionWindow.webContents
    projectionWindow.on("closed", () => {
      readyOutputs.delete(contents)
      projectionWindow = null
      isProjectionFullscreen = false
      if (mainWindow) {
        mainWindow?.webContents.send("projectionWindowClosed");
        mainWindow?.webContents.send("projectionFullscreenChanged", false);
      }
    })
    projectionWindow.on("ready-to-show", () => {
      // Use smart display selection for initial positioning
      const bestExternalDisplay = findBestExternalDisplay()
      if (bestExternalDisplay) {
        // Position on best external display but don't go fullscreen initially
        projectionWindow.setPosition(bestExternalDisplay.workArea.x, bestExternalDisplay.workArea.y);
      }
      projectionWindow.show()
      if (mainWindow) {
        mainWindow?.webContents.send("projectionWindowOpened");
      }
    })
    projectionWindow.loadURL(rendererURL('projection.html'))
  } else {
    projectionWindow.show()
    if (mainWindow) {
      mainWindow?.webContents.send("projectionWindowOpened");
    }
  }
}

function closeProjection() {
  if (projectionWindow) {
    projectionWindow.close()
  }
}

function findBestExternalDisplay() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const externalDisplays = screen.getAllDisplays().filter(display => display.id !== primaryDisplay.id);
  
  if (externalDisplays.length === 0) return null;
  if (externalDisplays.length === 1) return externalDisplays[0];
  
  // Priority order for multiple external displays:
  // 1. Largest resolution (4K > 1080p > others)
  // 2. Rightmost position (typical projector setup)
  // 3. First detected external display
  
  return externalDisplays.sort((a, b) => {
    // Sort by resolution (area), then by x position
    const areaA = a.size.width * a.size.height;
    const areaB = b.size.width * b.size.height;
    if (areaA !== areaB) return areaB - areaA; // Larger first
    return b.bounds.x - a.bounds.x; // Rightmost first
  })[0];
}

async function toggleProjectionFullscreen(settings) {
  // If no projection window exists, create one first
  if (projectionWindow === null) {
    await showProjection(settings)
  }
  
  if (projectionWindow) {
    if (isProjectionFullscreen) {
      // Exit fullscreen and restore to normal window
      projectionWindow.setFullScreen(false)
      projectionWindow.setSize(800, 600)
      projectionWindow.center()
      isProjectionFullscreen = false
      
      if (mainWindow) {
        mainWindow?.webContents.send("projectionFullscreenChanged", false)
      }
    } else {
      // Enter fullscreen mode with smart display selection
      const bestExternalDisplay = findBestExternalDisplay()
      
      if (bestExternalDisplay) {
        // Move to best external display and go full screen
        projectionWindow.setPosition(bestExternalDisplay.bounds.x, bestExternalDisplay.bounds.y)
        projectionWindow.setFullScreen(true)
        projectionWindow.show()
      } else {
        // No external display found, just go full screen on primary display
        projectionWindow.setFullScreen(true)
        projectionWindow.show()
      }
      
      isProjectionFullscreen = true
      
      if (mainWindow) {
        mainWindow?.webContents.send("projectionFullscreenChanged", true)
        mainWindow?.webContents.send("projectionWindowOpened")
      }
    }
  }
}

async function projectAtMax(settings) {
  // If no projection window exists, create one first
  if (projectionWindow === null) {
    await showProjection(settings)
  }
  
  if (projectionWindow) {
    // Use smart display selection for multiple external displays
    const bestExternalDisplay = findBestExternalDisplay()
    
    if (bestExternalDisplay) {
      // Move to best external display and go full screen
      projectionWindow.setPosition(bestExternalDisplay.bounds.x, bestExternalDisplay.bounds.y)
      projectionWindow.setFullScreen(true)
      projectionWindow.show()
      
      if (mainWindow) {
        mainWindow?.webContents.send("projectionWindowOpened")
      }
    } else {
      // No external display found, just go full screen on primary display
      projectionWindow.setFullScreen(true)
      projectionWindow.show()
      
      if (mainWindow) {
        mainWindow?.webContents.send("projectionWindowOpened")
      }
    }
  }
}

ipcMain.on("showSubtitle", (event, arg) => {
  showSubtitle(arg)
})

async function showSubtitle(item) {
  currentSubtitle = item
  sendToOutputs("showSubtitle", item)
}

ipcMain.on("showLowerThird", (event, arg) => {
  showLowerThird(arg)
})

async function showLowerThird(item) {
  currentLowerThird = item
  sendToOutputs("showLowerThird", item)
}

ipcMain.on("showImage", (event, arg) => {
  showImage(arg)
})

async function showImage(item) {
  currentImage = item
  sendToOutputs("showImage", item)
}

ipcMain.on("updateSettings", (_event, settings) => {
  projectionSettings = settings
  projectionWindow?.setBackgroundColor(settings.backgroundColor)
  sendToOutputs("updateSettings", settings)
  syncSyphon(settings.syphonEnabled === true, settings.syphonResolution)
})

ipcMain.on("projectionReady", (event) => {
  const contents = event.sender
  const isSyphon = contents === syphonSession?.contents
  if (contents !== projectionWindow?.webContents && !isSyphon) return

  readyOutputs.add(contents)
  contents.send("setMuted", muted)
  contents.send("updateSettings", projectionSettings)
  contents.send("showSubtitle", currentSubtitle)
  contents.send("showLowerThird", currentLowerThird)
  contents.send("showImage", currentImage)
  if (isSyphon) setSyphonStatus('active')
})

ipcMain.on("projectionError", (event, message) => {
  if (event.sender === syphonSession?.contents) failSyphon(message)
})

ipcMain.on("nextSubtitle", () => {
  // from projection.html to vue
  if (mainWindow) {
    mainWindow?.webContents.send("nextSubtitle")
  }
})

async function createWindow() {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    backgroundColor: '#1e222d',
    show: false,
    webPreferences: rendererPreferences('main')
  })

  mainWindow.on("ready-to-show", () => {
    mainWindow.show()
  })

  mainWindow.on("closed", () => {
    mainWindow = null
    if (projectionWindow) projectionWindow.close()
    syphonRequested = false
    stopSyphon()
    setSyphonStatus('off')
  })

  await mainWindow.loadURL(rendererURL('index.html'))
}

// Quit when all windows are closed.
app.on('window-all-closed', () => {
  // On macOS it is common for applications and their menu bar
  // to stay active until the user quits explicitly with Cmd + Q
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  // On macOS it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  protocol.handle('app', request => {
    const url = new URL(request.url)
    const file = path.resolve(rendererRoot, '.' + decodeURIComponent(url.pathname))
    if (url.hostname !== '.' || !file.startsWith(rendererRoot + path.sep)) {
      return new Response(null, { status: 404 })
    }
    return net.fetch(pathToFileURL(file).href)
  })

  // Keep atom:// URLs used by saved images, videos and templates working.
  protocol.handle('atom', async request => {
    const file = decodeURI(request.url.slice('atom://'.length))
    if (!path.isAbsolute(file)) return new Response(null, { status: 404 })

    const response = await net.fetch(pathToFileURL(file).href, {
      headers: request.headers,
      bypassCustomProtocolHandlers: true
    })
    const headers = new Headers(response.headers)
    headers.set('Access-Control-Allow-Origin', '*')
    return new Response(response.body, { status: response.status, headers })
  })

  globalShortcut.unregisterAll();
  globalShortcut.register('CommandOrControl+Right', () => {
    mainWindow?.webContents.send("nextSubtitle")
  })
  globalShortcut.register('CommandOrControl+Left', () => {
    mainWindow?.webContents.send("previousSubtitle")
  })
  globalShortcut.register('CommandOrControl+0', () => {
    toggleHideAll()
  })
  globalShortcut.register('CommandOrControl+O', () => {
    mainWindow?.webContents.send("showProjection")
  })
  globalShortcut.register('CommandOrControl+3', () => {
    mainWindow?.webContents.send("clearImage")
  })
  globalShortcut.register('CommandOrControl+2', () => {
    mainWindow?.webContents.send("clearSubtitle")
  })
  globalShortcut.register('CommandOrControl+1', () => {
    mainWindow?.webContents.send("clearLowerThird")
  })
  globalShortcut.register('CommandOrControl+,', () => {
    mainWindow?.webContents.send("openPreferences")
  })
  globalShortcut.register('CommandOrControl+P', () => {
    mainWindow?.webContents.send("projectAtMax")
  })
  globalShortcut.register('CommandOrControl+C', () => {
    if (projectionWindow) {
      projectionWindow.close()
    }
  })

  createWindow()
})

app.on('before-quit', stopSyphon)
app.on('will-quit', () => globalShortcut.unregisterAll())

if (devURL) process.on('SIGTERM', () => app.quit())
