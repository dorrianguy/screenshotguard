import { globalShortcut, BrowserWindow } from 'electron';
import { AppSettings, IPC_CHANNELS } from '../shared/types';
import { captureFullscreen, captureRegion } from './capture';
import { createSelectionWindow, getMainWindow, setSelectionWindow } from './index';

let registeredShortcuts: string[] = [];

export function setupHotkeys(settings: AppSettings, mainWindow: BrowserWindow | null): void {
  // Unregister existing shortcuts first
  unregisterAllHotkeys();

  // Region capture hotkey
  if (settings.regionHotkey) {
    try {
      const success = globalShortcut.register(settings.regionHotkey, () => {
        startRegionSelection();
      });
      if (success) {
        registeredShortcuts.push(settings.regionHotkey);
      }
    } catch (e) {
      console.error('Failed to register region hotkey:', e);
    }
  }

  // Fullscreen capture hotkey
  if (settings.fullscreenHotkey && settings.fullscreenHotkey !== settings.regionHotkey) {
    try {
      const success = globalShortcut.register(settings.fullscreenHotkey, async () => {
        await handleFullscreenCapture();
      });
      if (success) {
        registeredShortcuts.push(settings.fullscreenHotkey);
      }
    } catch (e) {
      console.error('Failed to register fullscreen hotkey:', e);
    }
  }

  // Window capture hotkey
  if (settings.windowHotkey &&
      settings.windowHotkey !== settings.regionHotkey &&
      settings.windowHotkey !== settings.fullscreenHotkey) {
    try {
      const success = globalShortcut.register(settings.windowHotkey, () => {
        handleWindowCapture();
      });
      if (success) {
        registeredShortcuts.push(settings.windowHotkey);
      }
    } catch (e) {
      console.error('Failed to register window hotkey:', e);
    }
  }
}

export function unregisterAllHotkeys(): void {
  registeredShortcuts.forEach(shortcut => {
    try {
      globalShortcut.unregister(shortcut);
    } catch (e) {
      console.error('Failed to unregister shortcut:', shortcut, e);
    }
  });
  registeredShortcuts = [];
}

export function startRegionSelection(): void {
  const selectionWin = createSelectionWindow();
  setSelectionWindow(selectionWin);
}

async function handleFullscreenCapture(): Promise<void> {
  try {
    const result = await captureFullscreen();
    const mainWindow = getMainWindow();
    if (mainWindow) {
      mainWindow.webContents.send(IPC_CHANNELS.CAPTURE_RESULT, result);
      mainWindow.show();
      mainWindow.focus();
    }
  } catch (e) {
    console.error('Failed to capture fullscreen:', e);
  }
}

function handleWindowCapture(): void {
  const mainWindow = getMainWindow();
  if (mainWindow) {
    mainWindow.webContents.send(IPC_CHANNELS.CAPTURE_WINDOW, null);
    mainWindow.show();
    mainWindow.focus();
  }
}
