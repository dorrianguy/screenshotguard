/**
 * File watcher module - exports and setup
 * Initializes the watcher system and connects to the main process
 */

import { ipcMain, dialog, BrowserWindow } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

import {
  WatcherConfig,
  WatchedFolder,
  WatcherActivity,
  ProcessingResult,
  WATCHER_IPC_CHANNELS,
  DEFAULT_WATCHER_CONFIG,
} from './watcherTypes';
import { getFileWatcher, initializeFileWatcher, cleanupFileWatcher } from './fileWatcher';
import { getProcessQueue } from './processQueue';
import { getDefaultWatchFolders, createWatchedFolder } from './defaultFolders';
import { detectSecrets } from '../detector';
import { getSettings } from '../store';

// Store for watcher config
let watcherConfig: WatcherConfig = { ...DEFAULT_WATCHER_CONFIG };

/**
 * Load watcher configuration from store
 */
function loadWatcherConfig(): WatcherConfig {
  try {
    const Store = require('electron-store');
    const store = new Store();
    const saved = store.get('watcherConfig') as WatcherConfig | undefined;
    if (saved) {
      watcherConfig = { ...DEFAULT_WATCHER_CONFIG, ...saved };
    }
  } catch (error) {
    console.error('Failed to load watcher config:', error);
  }
  return watcherConfig;
}

/**
 * Save watcher configuration to store
 */
function saveWatcherConfig(config: WatcherConfig): void {
  try {
    const Store = require('electron-store');
    const store = new Store();
    store.set('watcherConfig', config);
    watcherConfig = config;
  } catch (error) {
    console.error('Failed to save watcher config:', error);
  }
}

/**
 * Process an image file through the detection pipeline
 */
async function processImageFile(filePath: string): Promise<ProcessingResult> {
  // Read the image file
  const imageBuffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeType =
    ext === '.jpg' || ext === '.jpeg'
      ? 'image/jpeg'
      : ext === '.webp'
      ? 'image/webp'
      : ext === '.gif'
      ? 'image/gif'
      : ext === '.bmp'
      ? 'image/bmp'
      : 'image/png';

  const base64 = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;

  // Get settings for sensitivity level
  const settings = getSettings();
  const captureId = uuidv4();

  // Run detection
  const detectionResult = await detectSecrets(
    captureId,
    base64,
    settings.sensitivityLevel
  );

  return {
    captureId,
    detectionCount: detectionResult.matches.length,
    autoRedacted: false, // TODO: Implement auto-redaction for watched files
    outputPath: filePath,
  };
}

/**
 * Initialize the watcher system
 */
export function initializeWatcher(mainWindow: BrowserWindow): void {
  // Load configuration
  const config = loadWatcherConfig();

  // Initialize the file watcher with config
  const watcher = initializeFileWatcher(config);

  // Set up process queue callback
  const queue = getProcessQueue();
  queue.setProcessCallback(processImageFile);

  // Forward events to renderer
  watcher.on('status-change', (status) => {
    mainWindow?.webContents.send(WATCHER_IPC_CHANNELS.ON_STATUS_CHANGE, status);
  });

  watcher.on('new-image', (filePath) => {
    mainWindow?.webContents.send(WATCHER_IPC_CHANNELS.ON_NEW_IMAGE, filePath);
  });

  watcher.on('config-change', (newConfig) => {
    saveWatcherConfig(newConfig);
  });

  queue.on('activity', (activity: WatcherActivity) => {
    mainWindow?.webContents.send(WATCHER_IPC_CHANNELS.ON_ACTIVITY, activity);
  });

  queue.on('job-completed', (job) => {
    mainWindow?.webContents.send(WATCHER_IPC_CHANNELS.ON_PROCESSING_COMPLETE, job);
  });

  // Start watching if enabled
  if (config.enabled) {
    watcher.startWatching();
  }
}

/**
 * Set up IPC handlers for watcher control
 */
export function setupWatcherIpcHandlers(): void {
  // Get watcher configuration
  ipcMain.handle(WATCHER_IPC_CHANNELS.GET_CONFIG, () => {
    const watcher = getFileWatcher();
    return watcher.getConfig();
  });

  // Set watcher configuration
  ipcMain.handle(WATCHER_IPC_CHANNELS.SET_CONFIG, (_, config: WatcherConfig) => {
    const watcher = getFileWatcher();
    watcher.setConfig(config);
    saveWatcherConfig(config);
    return watcher.getConfig();
  });

  // Start watching
  ipcMain.handle(WATCHER_IPC_CHANNELS.START_WATCHING, () => {
    const watcher = getFileWatcher();
    const config = watcher.getConfig();
    config.enabled = true;
    watcher.setConfig(config);
    watcher.startWatching();
    saveWatcherConfig(watcher.getConfig());
    return watcher.getStatus();
  });

  // Stop watching
  ipcMain.handle(WATCHER_IPC_CHANNELS.STOP_WATCHING, () => {
    const watcher = getFileWatcher();
    const config = watcher.getConfig();
    config.enabled = false;
    watcher.setConfig(config);
    watcher.stopWatching();
    saveWatcherConfig(watcher.getConfig());
    return watcher.getStatus();
  });

  // Get watcher status
  ipcMain.handle(WATCHER_IPC_CHANNELS.GET_STATUS, () => {
    const watcher = getFileWatcher();
    return watcher.getStatus();
  });

  // Add folder to watch
  ipcMain.handle(WATCHER_IPC_CHANNELS.ADD_FOLDER, (_, folder: WatchedFolder) => {
    const watcher = getFileWatcher();
    const success = watcher.addFolder(folder);
    if (success) {
      saveWatcherConfig(watcher.getConfig());
    }
    return { success, config: watcher.getConfig() };
  });

  // Remove folder from watch
  ipcMain.handle(WATCHER_IPC_CHANNELS.REMOVE_FOLDER, (_, folderId: string) => {
    const watcher = getFileWatcher();
    const success = watcher.removeFolder(folderId);
    if (success) {
      saveWatcherConfig(watcher.getConfig());
    }
    return { success, config: watcher.getConfig() };
  });

  // Update folder settings
  ipcMain.handle(
    WATCHER_IPC_CHANNELS.UPDATE_FOLDER,
    (_, folderId: string, updates: Partial<WatchedFolder>) => {
      const watcher = getFileWatcher();
      const success = watcher.updateFolder(folderId, updates);
      if (success) {
        saveWatcherConfig(watcher.getConfig());
      }
      return { success, config: watcher.getConfig() };
    }
  );

  // Browse for folder
  ipcMain.handle(WATCHER_IPC_CHANNELS.BROWSE_FOLDER, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Select folder to watch',
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const folderPath = result.filePaths[0];
    return createWatchedFolder(folderPath, true, false);
  });

  // Get activity log
  ipcMain.handle(WATCHER_IPC_CHANNELS.GET_ACTIVITY, (_, limit?: number) => {
    const queue = getProcessQueue();
    return queue.getActivityLog(limit);
  });

  // Clear activity log
  ipcMain.handle(WATCHER_IPC_CHANNELS.CLEAR_ACTIVITY, () => {
    const queue = getProcessQueue();
    queue.clearActivityLog();
    return { success: true };
  });
}

/**
 * Get default watch folders for the current platform
 */
export function getDefaultFolders(): WatchedFolder[] {
  return getDefaultWatchFolders();
}

/**
 * Clean up watcher resources
 */
export function cleanupWatcher(): void {
  cleanupFileWatcher();
}

// Re-export types and utilities
export * from './watcherTypes';
export * from './defaultFolders';
export { getFileWatcher } from './fileWatcher';
export { getProcessQueue } from './processQueue';
