import { ipcMain, BrowserWindow } from 'electron';
import { ECOSYSTEM_CHANNELS, EcosystemStatus, SecretPattern } from '../../shared/types';
import {
  getEcosystemStatus,
  initializeEcosystem,
  launchClipboardGuard,
  getSharedPatterns,
  setSharedPatterns,
} from './ecosystemBridge';
import {
  notifyRedactionCopied,
  syncPatternsWithClipboardGuard,
  getPatternsFromClipboardGuard,
  setupClipboardGuardListener,
} from './clipboardGuardIntegration';
import {
  importPatternsFromEnvGuard,
  scanWithEnvGuard,
  syncPatternsToEnvGuard,
} from './envGuardIntegration';
import { getPatterns } from '../store';
import * as net from 'net';

let clipboardGuardServer: net.Server | null = null;

export function setupEcosystemIpcHandlers(mainWindow: BrowserWindow): void {
  // Initialize ecosystem on setup
  initializeEcosystem();

  // Get ecosystem status
  ipcMain.handle(ECOSYSTEM_CHANNELS.GET_ECOSYSTEM_STATUS, async (): Promise<EcosystemStatus> => {
    return await getEcosystemStatus();
  });

  // Refresh ecosystem status
  ipcMain.handle(ECOSYSTEM_CHANNELS.REFRESH_ECOSYSTEM_STATUS, async (): Promise<EcosystemStatus> => {
    return await getEcosystemStatus();
  });

  // ClipboardGuard integration
  ipcMain.handle(ECOSYSTEM_CHANNELS.CLIPBOARD_GUARD_NOTIFY, async (_, data: {
    hasRedactions: boolean;
    redactionCount: number;
  }): Promise<boolean> => {
    return await notifyRedactionCopied(data.hasRedactions, data.redactionCount);
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.CLIPBOARD_GUARD_SYNC_PATTERNS, async (): Promise<boolean> => {
    return await syncPatternsWithClipboardGuard();
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.CLIPBOARD_GUARD_LAUNCH, async (): Promise<boolean> => {
    return await launchClipboardGuard();
  });

  // EnvGuard integration
  ipcMain.handle(ECOSYSTEM_CHANNELS.ENVGUARD_IMPORT_PATTERNS, async (): Promise<SecretPattern[]> => {
    return importPatternsFromEnvGuard();
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.ENVGUARD_SCAN, async (_, targetPath: string): Promise<any[]> => {
    try {
      return await scanWithEnvGuard(targetPath);
    } catch (error) {
      console.error('EnvGuard scan failed:', error);
      throw error;
    }
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.ENVGUARD_SYNC_PATTERNS, async (): Promise<boolean> => {
    const patterns = getPatterns();
    return syncPatternsToEnvGuard(patterns);
  });

  // Shared patterns
  ipcMain.handle(ECOSYSTEM_CHANNELS.GET_SHARED_PATTERNS, async (): Promise<any> => {
    return getSharedPatterns();
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.SET_SHARED_PATTERNS, async (_, patterns: any): Promise<boolean> => {
    return setSharedPatterns(patterns);
  });

  ipcMain.handle(ECOSYSTEM_CHANNELS.SYNC_ALL_PATTERNS, async (): Promise<{
    clipboardGuard: boolean;
    envGuard: boolean;
    sharedFile: boolean;
  }> => {
    const patterns = getPatterns();

    const [clipboardGuardResult, envGuardResult] = await Promise.all([
      syncPatternsWithClipboardGuard(),
      Promise.resolve(syncPatternsToEnvGuard(patterns)),
    ]);

    return {
      clipboardGuard: clipboardGuardResult,
      envGuard: envGuardResult,
      sharedFile: true,
    };
  });

  // Set up ClipboardGuard listener for incoming notifications
  clipboardGuardServer = setupClipboardGuardListener((data) => {
    // Forward secret detection events to renderer
    mainWindow.webContents.send(ECOSYSTEM_CHANNELS.ON_CLIPBOARD_SECRET_DETECTED, data);
  });
}

export function cleanupEcosystemHandlers(): void {
  // Clean up IPC handlers
  const channels = Object.values(ECOSYSTEM_CHANNELS);
  channels.forEach((channel) => {
    ipcMain.removeHandler(channel);
  });

  // Close ClipboardGuard listener
  if (clipboardGuardServer) {
    clipboardGuardServer.close();
    clipboardGuardServer = null;
  }
}
