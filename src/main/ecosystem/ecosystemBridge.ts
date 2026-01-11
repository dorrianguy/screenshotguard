import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { spawn, exec } from 'child_process';
import { app, BrowserWindow } from 'electron';

// Ecosystem paths and constants
export const ECOSYSTEM_PATH = path.join(os.homedir(), '.securityguard');
export const SHARED_PATTERNS_PATH = path.join(ECOSYSTEM_PATH, 'patterns.json');
export const SHARED_CONFIG_PATH = path.join(ECOSYSTEM_PATH, 'config.json');

// Common installation paths for ecosystem apps
const CLIPBOARD_GUARD_PATHS = {
  win32: [
    path.join(process.env.LOCALAPPDATA || '', 'ClipboardGuard', 'clipboard-guard.exe'),
    path.join(process.env.PROGRAMFILES || '', 'ClipboardGuard', 'clipboard-guard.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || '', 'ClipboardGuard', 'clipboard-guard.exe'),
    'C:\\Users\\chad420\\AppData\\Local\\ClipboardGuard\\clipboard-guard.exe',
  ],
  darwin: [
    '/Applications/ClipboardGuard.app',
    path.join(os.homedir(), 'Applications', 'ClipboardGuard.app'),
  ],
  linux: [
    '/usr/bin/clipboard-guard',
    '/usr/local/bin/clipboard-guard',
    path.join(os.homedir(), '.local', 'bin', 'clipboard-guard'),
  ],
};

const ENV_GUARD_COMMANDS = ['envguard', 'env-guard'];

// Ecosystem app status types
export interface EcosystemAppStatus {
  name: string;
  displayName: string;
  installed: boolean;
  running: boolean;
  version?: string;
  path?: string;
  downloadUrl?: string;
}

export interface EcosystemStatus {
  clipboardGuard: EcosystemAppStatus;
  envGuard: EcosystemAppStatus;
  screenshotGuard: EcosystemAppStatus;
  sharedPatternsAvailable: boolean;
  sharedConfigAvailable: boolean;
}

// Check if ClipboardGuard is installed
export async function checkClipboardGuardInstalled(): Promise<{ installed: boolean; path?: string }> {
  const platform = process.platform as 'win32' | 'darwin' | 'linux';
  const paths = CLIPBOARD_GUARD_PATHS[platform] || [];

  for (const appPath of paths) {
    try {
      if (fs.existsSync(appPath)) {
        return { installed: true, path: appPath };
      }
    } catch {
      // Continue checking other paths
    }
  }

  return { installed: false };
}

// Check if ClipboardGuard is running
export async function checkClipboardGuardRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    const platform = process.platform;

    if (platform === 'win32') {
      exec('tasklist /FI "IMAGENAME eq clipboard-guard.exe"', (error, stdout) => {
        if (error) {
          resolve(false);
          return;
        }
        resolve(stdout.toLowerCase().includes('clipboard-guard.exe'));
      });
    } else if (platform === 'darwin' || platform === 'linux') {
      exec('pgrep -f clipboard-guard', (error, stdout) => {
        resolve(!error && stdout.trim().length > 0);
      });
    } else {
      resolve(false);
    }
  });
}

// Check if EnvGuard is installed
export async function checkEnvGuardInstalled(): Promise<{ installed: boolean; path?: string }> {
  return new Promise((resolve) => {
    const commands = ENV_GUARD_COMMANDS;
    let checked = 0;

    const checkCommand = (cmd: string) => {
      const whichCommand = process.platform === 'win32' ? 'where' : 'which';
      exec(`${whichCommand} ${cmd}`, (error, stdout) => {
        checked++;
        if (!error && stdout.trim()) {
          resolve({ installed: true, path: stdout.trim().split('\n')[0] });
        } else if (checked === commands.length) {
          // Also check for npm global installation
          exec('npm list -g envguard --depth=0', (npmError, npmStdout) => {
            if (!npmError && npmStdout.includes('envguard')) {
              resolve({ installed: true, path: 'npm global' });
            } else {
              resolve({ installed: false });
            }
          });
        }
      });
    };

    commands.forEach(checkCommand);
  });
}

// Ensure ecosystem directory exists
export function ensureEcosystemDirectory(): void {
  if (!fs.existsSync(ECOSYSTEM_PATH)) {
    fs.mkdirSync(ECOSYSTEM_PATH, { recursive: true });
  }
}

// Initialize shared patterns file
export function initializeSharedPatterns(): void {
  ensureEcosystemDirectory();

  if (!fs.existsSync(SHARED_PATTERNS_PATH)) {
    const defaultPatterns = {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      patterns: [],
      sources: ['screenshotguard'],
    };
    fs.writeFileSync(SHARED_PATTERNS_PATH, JSON.stringify(defaultPatterns, null, 2));
  }
}

// Initialize shared config file
export function initializeSharedConfig(): void {
  ensureEcosystemDirectory();

  if (!fs.existsSync(SHARED_CONFIG_PATH)) {
    const defaultConfig = {
      version: '1.0.0',
      ecosystem: {
        name: 'SecurityGuard Suite',
        apps: ['ClipboardGuard', 'EnvGuard', 'ScreenshotGuard'],
      },
      sharedSettings: {
        autoSyncPatterns: true,
        notifyOnSecretDetection: true,
        logSecurityEvents: false,
      },
    };
    fs.writeFileSync(SHARED_CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
  }
}

// Read shared patterns
export function getSharedPatterns(): any {
  try {
    if (fs.existsSync(SHARED_PATTERNS_PATH)) {
      const content = fs.readFileSync(SHARED_PATTERNS_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('Failed to read shared patterns:', error);
  }
  return null;
}

// Write shared patterns
export function setSharedPatterns(patterns: any): boolean {
  try {
    ensureEcosystemDirectory();
    patterns.lastUpdated = new Date().toISOString();
    fs.writeFileSync(SHARED_PATTERNS_PATH, JSON.stringify(patterns, null, 2));
    return true;
  } catch (error) {
    console.error('Failed to write shared patterns:', error);
    return false;
  }
}

// Read shared config
export function getSharedConfig(): any {
  try {
    if (fs.existsSync(SHARED_CONFIG_PATH)) {
      const content = fs.readFileSync(SHARED_CONFIG_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('Failed to read shared config:', error);
  }
  return null;
}

// Write shared config
export function setSharedConfig(config: any): boolean {
  try {
    ensureEcosystemDirectory();
    fs.writeFileSync(SHARED_CONFIG_PATH, JSON.stringify(config, null, 2));
    return true;
  } catch (error) {
    console.error('Failed to write shared config:', error);
    return false;
  }
}

// Get full ecosystem status
export async function getEcosystemStatus(): Promise<EcosystemStatus> {
  const [clipboardGuardInstall, clipboardGuardRunning, envGuardInstall] = await Promise.all([
    checkClipboardGuardInstalled(),
    checkClipboardGuardRunning(),
    checkEnvGuardInstalled(),
  ]);

  const screenshotGuardVersion = app.getVersion();

  return {
    clipboardGuard: {
      name: 'clipboardguard',
      displayName: 'ClipboardGuard',
      installed: clipboardGuardInstall.installed,
      running: clipboardGuardRunning,
      path: clipboardGuardInstall.path,
      downloadUrl: 'https://github.com/securityguard-suite/clipboardguard/releases',
    },
    envGuard: {
      name: 'envguard',
      displayName: 'EnvGuard',
      installed: envGuardInstall.installed,
      running: false, // EnvGuard is typically a CLI tool, not a daemon
      path: envGuardInstall.path,
      downloadUrl: 'https://github.com/securityguard-suite/envguard/releases',
    },
    screenshotGuard: {
      name: 'screenshotguard',
      displayName: 'ScreenshotGuard',
      installed: true,
      running: true,
      version: screenshotGuardVersion,
    },
    sharedPatternsAvailable: fs.existsSync(SHARED_PATTERNS_PATH),
    sharedConfigAvailable: fs.existsSync(SHARED_CONFIG_PATH),
  };
}

// Launch ClipboardGuard if installed
export async function launchClipboardGuard(): Promise<boolean> {
  const { installed, path: appPath } = await checkClipboardGuardInstalled();

  if (!installed || !appPath) {
    return false;
  }

  try {
    if (process.platform === 'darwin') {
      spawn('open', [appPath], { detached: true });
    } else {
      spawn(appPath, [], { detached: true, stdio: 'ignore' });
    }
    return true;
  } catch (error) {
    console.error('Failed to launch ClipboardGuard:', error);
    return false;
  }
}

// Initialize ecosystem on app start
export function initializeEcosystem(): void {
  initializeSharedPatterns();
  initializeSharedConfig();
}
