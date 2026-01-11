import { ipcMain, clipboard, nativeImage } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import * as net from 'net';
import {
  checkClipboardGuardRunning,
  getSharedPatterns,
  setSharedPatterns,
  ECOSYSTEM_PATH,
} from './ecosystemBridge';
import { builtInPatterns } from '../patterns';
import { SecretPattern } from '../../shared/types';

// IPC socket path for ClipboardGuard communication
const CLIPBOARD_GUARD_SOCKET = process.platform === 'win32'
  ? '\\\\.\\pipe\\clipboardguard'
  : path.join(ECOSYSTEM_PATH, 'clipboardguard.sock');

// Message types for IPC with ClipboardGuard
export interface ClipboardGuardMessage {
  type: 'notify_redaction' | 'request_scan' | 'sync_patterns' | 'secret_detected';
  payload?: any;
}

export interface ClipboardGuardResponse {
  success: boolean;
  message?: string;
  data?: any;
}

// Notify ClipboardGuard when a redacted image is copied
export async function notifyRedactionCopied(
  hasRedactions: boolean,
  redactionCount: number
): Promise<boolean> {
  const isRunning = await checkClipboardGuardRunning();

  if (!isRunning) {
    console.log('ClipboardGuard not running, skipping notification');
    return false;
  }

  try {
    const message: ClipboardGuardMessage = {
      type: 'notify_redaction',
      payload: {
        source: 'screenshotguard',
        timestamp: Date.now(),
        hasRedactions,
        redactionCount,
        contentType: 'image',
      },
    };

    await sendToClipboardGuard(message);
    return true;
  } catch (error) {
    console.error('Failed to notify ClipboardGuard:', error);
    return false;
  }
}

// Request ClipboardGuard to scan current clipboard for secrets
export async function requestClipboardScan(): Promise<{ hasSecrets: boolean; matches: any[] } | null> {
  const isRunning = await checkClipboardGuardRunning();

  if (!isRunning) {
    return null;
  }

  try {
    const message: ClipboardGuardMessage = {
      type: 'request_scan',
      payload: {
        source: 'screenshotguard',
      },
    };

    const response = await sendToClipboardGuard(message);
    if (response && response.success) {
      return response.data;
    }
    return null;
  } catch (error) {
    console.error('Failed to request clipboard scan:', error);
    return null;
  }
}

// Sync patterns with ClipboardGuard
export async function syncPatternsWithClipboardGuard(): Promise<boolean> {
  const isRunning = await checkClipboardGuardRunning();

  if (!isRunning) {
    // Still update shared patterns file even if ClipboardGuard is not running
    return updateSharedPatternsFile();
  }

  try {
    const patterns = builtInPatterns.filter((p) => p.enabled);
    const message: ClipboardGuardMessage = {
      type: 'sync_patterns',
      payload: {
        source: 'screenshotguard',
        patterns: patterns.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          regex: p.regex,
          description: p.description,
        })),
      },
    };

    await sendToClipboardGuard(message);
    updateSharedPatternsFile();
    return true;
  } catch (error) {
    console.error('Failed to sync patterns with ClipboardGuard:', error);
    return updateSharedPatternsFile();
  }
}

// Update shared patterns file for offline sync
function updateSharedPatternsFile(): boolean {
  const sharedPatterns = getSharedPatterns() || {
    version: '1.0.0',
    lastUpdated: new Date().toISOString(),
    patterns: [],
    sources: [],
  };

  // Add screenshotguard to sources if not present
  if (!sharedPatterns.sources.includes('screenshotguard')) {
    sharedPatterns.sources.push('screenshotguard');
  }

  // Merge patterns, preferring screenshotguard patterns for conflicts
  const patternMap = new Map<string, any>();

  // First, add existing patterns from other sources
  for (const pattern of sharedPatterns.patterns || []) {
    if (pattern.source !== 'screenshotguard') {
      patternMap.set(pattern.id, pattern);
    }
  }

  // Then, add/override with screenshotguard patterns
  for (const pattern of builtInPatterns.filter((p) => p.enabled)) {
    patternMap.set(pattern.id, {
      ...pattern,
      source: 'screenshotguard',
    });
  }

  sharedPatterns.patterns = Array.from(patternMap.values());
  return setSharedPatterns(sharedPatterns);
}

// Import patterns from shared patterns file
export function importSharedPatterns(): SecretPattern[] {
  const sharedPatterns = getSharedPatterns();

  if (!sharedPatterns || !sharedPatterns.patterns) {
    return [];
  }

  // Filter patterns from other sources
  const externalPatterns = sharedPatterns.patterns
    .filter((p: any) => p.source && p.source !== 'screenshotguard')
    .map((p: any) => ({
      id: `shared_${p.id}`,
      name: `[Shared] ${p.name}`,
      type: p.type || 'custom',
      regex: p.regex,
      description: `${p.description || ''} (from ${p.source})`,
      enabled: true,
      builtIn: false,
    }));

  return externalPatterns;
}

// Get patterns from ClipboardGuard
export async function getPatternsFromClipboardGuard(): Promise<SecretPattern[]> {
  // First try shared file
  const sharedPatterns = importSharedPatterns();

  // If ClipboardGuard is running, try to get live patterns
  const isRunning = await checkClipboardGuardRunning();

  if (isRunning) {
    try {
      const message: ClipboardGuardMessage = {
        type: 'sync_patterns',
        payload: { request: true },
      };

      const response = await sendToClipboardGuard(message);
      if (response && response.success && response.data?.patterns) {
        // Merge with shared patterns
        const livePatterns = response.data.patterns
          .filter((p: any) => p.source === 'clipboardguard')
          .map((p: any) => ({
            id: `cg_${p.id}`,
            name: `[ClipboardGuard] ${p.name}`,
            type: p.type || 'custom',
            regex: p.regex,
            description: `${p.description || ''} (from ClipboardGuard)`,
            enabled: true,
            builtIn: false,
          }));

        return [...sharedPatterns, ...livePatterns];
      }
    } catch (error) {
      console.error('Failed to get patterns from ClipboardGuard:', error);
    }
  }

  return sharedPatterns;
}

// Send message to ClipboardGuard via IPC socket
async function sendToClipboardGuard(message: ClipboardGuardMessage): Promise<ClipboardGuardResponse | null> {
  return new Promise((resolve) => {
    const client = new net.Socket();
    let responseData = '';
    let connected = false;

    const timeout = setTimeout(() => {
      if (!connected) {
        client.destroy();
        resolve(null);
      }
    }, 2000);

    client.connect(CLIPBOARD_GUARD_SOCKET, () => {
      connected = true;
      clearTimeout(timeout);
      client.write(JSON.stringify(message) + '\n');
    });

    client.on('data', (data) => {
      responseData += data.toString();
    });

    client.on('end', () => {
      try {
        const response = JSON.parse(responseData);
        resolve(response);
      } catch {
        resolve({ success: false, message: 'Invalid response' });
      }
    });

    client.on('error', (error) => {
      clearTimeout(timeout);
      console.log('ClipboardGuard socket connection failed (may not be running):', error.message);
      resolve(null);
    });
  });
}

// Listen for notifications from ClipboardGuard
export function setupClipboardGuardListener(onSecretDetected: (data: any) => void): net.Server | null {
  const serverSocket = process.platform === 'win32'
    ? '\\\\.\\pipe\\screenshotguard'
    : path.join(ECOSYSTEM_PATH, 'screenshotguard.sock');

  // Clean up existing socket file on Unix
  if (process.platform !== 'win32' && fs.existsSync(serverSocket)) {
    fs.unlinkSync(serverSocket);
  }

  try {
    const server = net.createServer((socket) => {
      socket.on('data', (data) => {
        try {
          const message: ClipboardGuardMessage = JSON.parse(data.toString());

          if (message.type === 'secret_detected') {
            onSecretDetected(message.payload);
            socket.write(JSON.stringify({ success: true }));
          } else {
            socket.write(JSON.stringify({ success: false, message: 'Unknown message type' }));
          }
        } catch (error) {
          socket.write(JSON.stringify({ success: false, message: 'Invalid message format' }));
        }
      });
    });

    server.listen(serverSocket);
    console.log('ScreenshotGuard IPC server listening for ClipboardGuard');
    return server;
  } catch (error) {
    console.error('Failed to start ClipboardGuard listener:', error);
    return null;
  }
}
