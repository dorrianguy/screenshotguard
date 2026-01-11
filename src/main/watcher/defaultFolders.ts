/**
 * Platform-specific default watch folders
 */

import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { WatchedFolder } from './watcherTypes';

/**
 * Get the home directory for the current user
 */
function getHomeDir(): string {
  return os.homedir();
}

/**
 * Check if a directory exists and is accessible
 */
function directoryExists(dirPath: string): boolean {
  try {
    const stats = fs.statSync(dirPath);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

/**
 * Expand environment variables in a path (Windows-style)
 */
function expandEnvVars(pathStr: string): string {
  return pathStr.replace(/%([^%]+)%/g, (_, varName) => {
    return process.env[varName] || '';
  });
}

/**
 * Get default screenshot/pictures folders for macOS
 */
function getMacOSFolders(): string[] {
  const home = getHomeDir();
  return [
    path.join(home, 'Desktop'),
    path.join(home, 'Pictures', 'Screenshots'),
    path.join(home, 'Pictures'),
  ];
}

/**
 * Get default screenshot/pictures folders for Windows
 */
function getWindowsFolders(): string[] {
  const userProfile = process.env.USERPROFILE || getHomeDir();
  return [
    path.join(userProfile, 'Pictures', 'Screenshots'),
    path.join(userProfile, 'Desktop'),
    path.join(userProfile, 'Pictures'),
    path.join(userProfile, 'OneDrive', 'Pictures', 'Screenshots'),
  ];
}

/**
 * Get default screenshot/pictures folders for Linux
 */
function getLinuxFolders(): string[] {
  const home = getHomeDir();
  return [
    path.join(home, 'Pictures'),
    path.join(home, 'Desktop'),
    path.join(home, 'Screenshots'),
    path.join(home, 'Pictures', 'Screenshots'),
  ];
}

/**
 * Get platform-specific default folders to watch
 */
export function getDefaultWatchFolders(): WatchedFolder[] {
  let candidateFolders: string[];

  switch (process.platform) {
    case 'darwin':
      candidateFolders = getMacOSFolders();
      break;
    case 'win32':
      candidateFolders = getWindowsFolders();
      break;
    case 'linux':
      candidateFolders = getLinuxFolders();
      break;
    default:
      // Fallback for unknown platforms
      const home = getHomeDir();
      candidateFolders = [
        path.join(home, 'Pictures'),
        path.join(home, 'Desktop'),
      ];
  }

  // Filter to only existing directories and convert to WatchedFolder
  const existingFolders = candidateFolders
    .map((folderPath) => expandEnvVars(folderPath))
    .filter((folderPath) => directoryExists(folderPath));

  // Remove duplicates (case-insensitive on Windows)
  const uniqueFolders = new Set<string>();
  const result: WatchedFolder[] = [];

  for (const folderPath of existingFolders) {
    const normalizedPath =
      process.platform === 'win32'
        ? folderPath.toLowerCase()
        : folderPath;

    if (!uniqueFolders.has(normalizedPath)) {
      uniqueFolders.add(normalizedPath);
      result.push({
        id: uuidv4(),
        path: folderPath,
        enabled: true,
        recursive: false, // Don't watch recursively by default
      });
    }
  }

  return result;
}

/**
 * Get the platform's default screenshot save location
 */
export function getDefaultScreenshotLocation(): string | null {
  let candidates: string[];

  switch (process.platform) {
    case 'darwin':
      candidates = [
        path.join(getHomeDir(), 'Desktop'),
        path.join(getHomeDir(), 'Pictures', 'Screenshots'),
      ];
      break;
    case 'win32':
      const userProfile = process.env.USERPROFILE || getHomeDir();
      candidates = [
        path.join(userProfile, 'Pictures', 'Screenshots'),
        path.join(userProfile, 'OneDrive', 'Pictures', 'Screenshots'),
        path.join(userProfile, 'Pictures'),
      ];
      break;
    case 'linux':
      candidates = [
        path.join(getHomeDir(), 'Pictures', 'Screenshots'),
        path.join(getHomeDir(), 'Pictures'),
        path.join(getHomeDir(), 'Screenshots'),
      ];
      break;
    default:
      candidates = [path.join(getHomeDir(), 'Pictures')];
  }

  for (const candidate of candidates) {
    const expanded = expandEnvVars(candidate);
    if (directoryExists(expanded)) {
      return expanded;
    }
  }

  // Fallback to home directory
  return getHomeDir();
}

/**
 * Create a WatchedFolder from a path
 */
export function createWatchedFolder(
  folderPath: string,
  enabled: boolean = true,
  recursive: boolean = false
): WatchedFolder {
  return {
    id: uuidv4(),
    path: folderPath,
    enabled,
    recursive,
  };
}

/**
 * Validate a folder path for watching
 */
export function validateWatchFolder(folderPath: string): {
  valid: boolean;
  error?: string;
} {
  try {
    const stats = fs.statSync(folderPath);
    if (!stats.isDirectory()) {
      return { valid: false, error: 'Path is not a directory' };
    }

    // Try to read the directory to check permissions
    fs.readdirSync(folderPath);

    return { valid: true };
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return { valid: false, error: 'Directory does not exist' };
    }
    if (error.code === 'EACCES') {
      return { valid: false, error: 'Permission denied' };
    }
    return { valid: false, error: error.message || 'Unknown error' };
  }
}
