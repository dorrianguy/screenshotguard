import { Tray, Menu, nativeImage, BrowserWindow, app, NativeImage } from 'electron';
import * as path from 'path';
import { getSettings } from './store';
import { startRegionSelection } from './hotkeys';
import { captureFullscreen } from './capture';
import { IPC_CHANNELS } from '../shared/types';

let tray: Tray | null = null;

export function createTray(mainWindow: BrowserWindow): Tray {
  const iconPath = path.join(__dirname, '../../../assets/tray-icon.png');

  // Create a simple icon if the file doesn't exist
  let icon: NativeImage;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) {
      icon = createDefaultIcon();
    }
  } catch {
    icon = createDefaultIcon();
  }

  tray = new Tray(icon);
  tray.setToolTip('ScreenshotGuard');

  const contextMenu = createContextMenu(mainWindow);
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });

  return tray;
}

function createDefaultIcon(): NativeImage {
  // Create a simple 16x16 icon
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Simple shield shape
      const centerX = size / 2;
      const isInShield = x >= 2 && x < size - 2 && y >= 1 && y < size - 2;
      const isBottom = y > size / 2 && Math.abs(x - centerX) < (size - y) / 2;

      if (isInShield || isBottom) {
        buffer[i] = 14;     // R
        buffer[i + 1] = 165; // G
        buffer[i + 2] = 233; // B
        buffer[i + 3] = 255; // A
      } else {
        buffer[i + 3] = 0; // Transparent
      }
    }
  }

  return nativeImage.createFromBuffer(buffer, { width: size, height: size });
}

function createContextMenu(mainWindow: BrowserWindow): Menu {
  const settings = getSettings();

  return Menu.buildFromTemplate([
    {
      label: 'ScreenshotGuard',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: `Capture Region (${settings.regionHotkey})`,
      click: () => {
        startRegionSelection();
      },
    },
    {
      label: `Capture Full Screen (${settings.fullscreenHotkey})`,
      click: async () => {
        try {
          const result = await captureFullscreen();
          if (mainWindow) {
            mainWindow.webContents.send(IPC_CHANNELS.CAPTURE_RESULT, result);
            mainWindow.show();
            mainWindow.focus();
          }
        } catch (e) {
          console.error('Failed to capture:', e);
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Recent Captures',
      submenu: [
        { label: 'No recent captures', enabled: false },
      ],
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('navigate', '/settings');
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);
}

export function updateTrayMenu(mainWindow: BrowserWindow): void {
  if (tray) {
    const contextMenu = createContextMenu(mainWindow);
    tray.setContextMenu(contextMenu);
  }
}
