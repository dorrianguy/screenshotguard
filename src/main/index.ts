import { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, shell, screen } from 'electron';
import * as path from 'path';
import { setupIpcHandlers } from './ipc';
import { setupHotkeys, unregisterAllHotkeys } from './hotkeys';
import { createTray } from './tray';
import { getSettings } from './store';
import { setupEcosystemIpcHandlers, cleanupEcosystemHandlers } from './ecosystem';
import { initializeWatcher, setupWatcherIpcHandlers, cleanupWatcher } from './watcher';
import {
  getMainWindow,
  setMainWindow,
  getSelectionWindow,
  setSelectionWindow,
} from './windowManager';

// Re-export window functions for backward compatibility
export { getMainWindow, getSelectionWindow, setSelectionWindow } from './windowManager';

let tray: Tray | null = null;

// Lazy evaluation to avoid accessing app.isPackaged before app is ready
function isDev(): boolean {
  return process.env.NODE_ENV === 'development' || !app.isPackaged;
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, '../../../assets/icon.png'),
  });

  if (isDev()) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../../renderer/index.html'));
  }

  win.on('close', (e) => {
    e.preventDefault();
    win.hide();
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  return win;
}

export function createSelectionWindow(): BrowserWindow {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  const win = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    fullscreen: true,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (isDev()) {
    win.loadURL('http://localhost:5173/selection.html');
  } else {
    win.loadFile(path.join(__dirname, '../../renderer/selection.html'));
  }

  win.on('closed', () => {
    setSelectionWindow(null);
  });

  return win;
}

app.whenReady().then(async () => {
  const mainWindow = createMainWindow();
  setMainWindow(mainWindow);
  tray = createTray(mainWindow);

  setupIpcHandlers();

  // Initialize ecosystem integration
  setupEcosystemIpcHandlers(mainWindow);

  // Initialize file watcher
  setupWatcherIpcHandlers();
  initializeWatcher(mainWindow);

  const settings = getSettings();
  setupHotkeys(settings, mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      setMainWindow(createMainWindow());
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  unregisterAllHotkeys();
  cleanupEcosystemHandlers();
  cleanupWatcher();
  if (tray) {
    tray.destroy();
  }
});

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = getMainWindow();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}
