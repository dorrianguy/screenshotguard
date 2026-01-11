/**
 * File watcher service using chokidar
 * Watches configured folders for new images and triggers processing
 */

import { EventEmitter } from 'events';
import * as chokidar from 'chokidar';
import * as path from 'path';
import * as fs from 'fs';
import {
  WatchedFolder,
  WatcherConfig,
  WatcherEvent,
  WatcherStatus,
  SUPPORTED_IMAGE_EXTENSIONS,
  DEFAULT_WATCHER_CONFIG,
} from './watcherTypes';
import { getProcessQueue } from './processQueue';
import { validateWatchFolder } from './defaultFolders';

// Debounce time for file events (wait for file to finish writing)
const FILE_DEBOUNCE_MS = 500;

// Minimum file size to process (avoid incomplete files)
const MIN_FILE_SIZE_BYTES = 1024; // 1KB

export class FileWatcher extends EventEmitter {
  private config: WatcherConfig;
  private watchers: Map<string, chokidar.FSWatcher> = new Map();
  private pendingFiles: Map<string, NodeJS.Timeout> = new Map();
  private isWatching: boolean = false;

  constructor(config?: Partial<WatcherConfig>) {
    super();
    this.config = { ...DEFAULT_WATCHER_CONFIG, ...config };
  }

  /**
   * Start watching all enabled folders
   */
  startWatching(): void {
    if (this.isWatching) {
      return;
    }

    this.isWatching = true;
    const enabledFolders = this.config.folders.filter((f) => f.enabled);

    for (const folder of enabledFolders) {
      this.watchFolder(folder);
    }

    this.emitEvent({
      type: 'watcher-started',
      timestamp: Date.now(),
    });

    this.emit('status-change', this.getStatus());
  }

  /**
   * Stop watching all folders
   */
  stopWatching(): void {
    if (!this.isWatching) {
      return;
    }

    // Clear all pending debounce timers
    for (const timer of this.pendingFiles.values()) {
      clearTimeout(timer);
    }
    this.pendingFiles.clear();

    // Close all watchers
    for (const [folderId, watcher] of this.watchers) {
      watcher.close().catch((err) => {
        console.error(`Error closing watcher for ${folderId}:`, err);
      });
    }
    this.watchers.clear();

    this.isWatching = false;

    this.emitEvent({
      type: 'watcher-stopped',
      timestamp: Date.now(),
    });

    this.emit('status-change', this.getStatus());
  }

  /**
   * Add a folder to watch
   */
  addFolder(folder: WatchedFolder): boolean {
    // Validate the folder
    const validation = validateWatchFolder(folder.path);
    if (!validation.valid) {
      this.emitEvent({
        type: 'error',
        timestamp: Date.now(),
        error: validation.error,
        folderId: folder.id,
      });
      return false;
    }

    // Check for duplicates
    const exists = this.config.folders.some(
      (f) => f.path.toLowerCase() === folder.path.toLowerCase()
    );
    if (exists) {
      this.emitEvent({
        type: 'error',
        timestamp: Date.now(),
        error: 'Folder is already being watched',
        folderId: folder.id,
      });
      return false;
    }

    this.config.folders.push(folder);

    // Start watching if watcher is active and folder is enabled
    if (this.isWatching && folder.enabled) {
      this.watchFolder(folder);
    }

    this.emitEvent({
      type: 'folder-added',
      timestamp: Date.now(),
      folderId: folder.id,
    });

    this.emit('config-change', this.config);
    this.emit('status-change', this.getStatus());

    return true;
  }

  /**
   * Remove a folder from watching
   */
  removeFolder(folderId: string): boolean {
    const index = this.config.folders.findIndex((f) => f.id === folderId);
    if (index === -1) {
      return false;
    }

    // Stop watching this folder
    const watcher = this.watchers.get(folderId);
    if (watcher) {
      watcher.close().catch((err) => {
        console.error(`Error closing watcher for ${folderId}:`, err);
      });
      this.watchers.delete(folderId);
    }

    this.config.folders.splice(index, 1);

    this.emitEvent({
      type: 'folder-removed',
      timestamp: Date.now(),
      folderId,
    });

    this.emit('config-change', this.config);
    this.emit('status-change', this.getStatus());

    return true;
  }

  /**
   * Update a folder's settings
   */
  updateFolder(folderId: string, updates: Partial<WatchedFolder>): boolean {
    const folder = this.config.folders.find((f) => f.id === folderId);
    if (!folder) {
      return false;
    }

    const wasEnabled = folder.enabled;
    Object.assign(folder, updates);

    // Handle enable/disable changes
    if (this.isWatching) {
      if (!wasEnabled && folder.enabled) {
        // Start watching
        this.watchFolder(folder);
      } else if (wasEnabled && !folder.enabled) {
        // Stop watching
        const watcher = this.watchers.get(folderId);
        if (watcher) {
          watcher.close().catch(console.error);
          this.watchers.delete(folderId);
        }
      }
    }

    this.emit('config-change', this.config);
    this.emit('status-change', this.getStatus());

    return true;
  }

  /**
   * Get current configuration
   */
  getConfig(): WatcherConfig {
    return { ...this.config };
  }

  /**
   * Set entire configuration
   */
  setConfig(config: WatcherConfig): void {
    const wasWatching = this.isWatching;

    if (wasWatching) {
      this.stopWatching();
    }

    this.config = { ...config };

    if (wasWatching && config.enabled) {
      this.startWatching();
    }

    this.emit('config-change', this.config);
    this.emit('status-change', this.getStatus());
  }

  /**
   * Get current watcher status
   */
  getStatus(): WatcherStatus {
    const queue = getProcessQueue();
    const queueStatus = queue.getStatus();
    const activityLog = queue.getActivityLog(1);

    return {
      isWatching: this.isWatching,
      watchedFolderCount: this.watchers.size,
      pendingJobs: queueStatus.pendingCount,
      processingJob: queueStatus.processingJob,
      lastActivity: activityLog[0],
    };
  }

  /**
   * Watch a specific folder
   */
  private watchFolder(folder: WatchedFolder): void {
    // Skip if already watching
    if (this.watchers.has(folder.id)) {
      return;
    }

    // Validate folder still exists
    const validation = validateWatchFolder(folder.path);
    if (!validation.valid) {
      console.warn(
        `Cannot watch folder ${folder.path}: ${validation.error}`
      );
      this.emitEvent({
        type: 'error',
        timestamp: Date.now(),
        error: `Cannot watch folder: ${validation.error}`,
        folderId: folder.id,
      });
      return;
    }

    try {
      const watcher = chokidar.watch(folder.path, {
        persistent: true,
        ignoreInitial: true, // Don't process existing files
        depth: folder.recursive ? undefined : 0,
        ignored: [
          /(^|[\/\\])\../, // Ignore hidden files
          /~$/, // Ignore temp files
          /\.tmp$/i,
          /\.temp$/i,
          /\.part$/i,
          /\.crdownload$/i, // Chrome downloads
          /\.download$/i,
        ],
        awaitWriteFinish: {
          stabilityThreshold: FILE_DEBOUNCE_MS,
          pollInterval: 100,
        },
        usePolling: false,
        alwaysStat: true,
      });

      watcher.on('add', (filePath, stats) => {
        this.handleNewFile(filePath, stats);
      });

      watcher.on('error', (error: unknown) => {
        console.error(`Watcher error for ${folder.path}:`, error);
        this.emitEvent({
          type: 'error',
          timestamp: Date.now(),
          error: error instanceof Error ? error.message : String(error),
          folderId: folder.id,
        });
      });

      watcher.on('ready', () => {
        console.log(`Watching folder: ${folder.path}`);
      });

      this.watchers.set(folder.id, watcher);
    } catch (error: any) {
      console.error(`Failed to watch folder ${folder.path}:`, error);
      this.emitEvent({
        type: 'error',
        timestamp: Date.now(),
        error: error.message,
        folderId: folder.id,
      });
    }
  }

  /**
   * Handle a new file being added
   */
  private handleNewFile(filePath: string, stats?: fs.Stats): void {
    // Check if it's a supported image type
    const ext = path.extname(filePath).toLowerCase();
    if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext as any)) {
      return;
    }

    // Check file size (skip very small files that might be incomplete)
    const fileSize = stats?.size || 0;
    if (fileSize < MIN_FILE_SIZE_BYTES) {
      // Debounce small files - they might still be writing
      this.debounceFile(filePath);
      return;
    }

    this.processNewImage(filePath);
  }

  /**
   * Debounce file processing for files that might still be writing
   */
  private debounceFile(filePath: string): void {
    // Clear existing timer if any
    const existingTimer = this.pendingFiles.get(filePath);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.pendingFiles.delete(filePath);

      // Re-check file
      try {
        const stats = fs.statSync(filePath);
        if (stats.size >= MIN_FILE_SIZE_BYTES) {
          this.processNewImage(filePath);
        }
      } catch {
        // File was deleted or inaccessible
      }
    }, FILE_DEBOUNCE_MS);

    this.pendingFiles.set(filePath, timer);
  }

  /**
   * Process a new image file
   */
  private processNewImage(filePath: string): void {
    // Emit event for new image
    this.emitEvent({
      type: 'new-image',
      timestamp: Date.now(),
      filePath,
    });

    // Queue for processing if auto-process is enabled
    if (this.config.autoProcess) {
      const queue = getProcessQueue();
      queue.enqueue(filePath);
    }

    this.emit('new-image', filePath);
  }

  /**
   * Emit a watcher event
   */
  private emitEvent(event: WatcherEvent): void {
    this.emit('event', event);

    // Add to activity log
    const queue = getProcessQueue();
    queue.addActivity(
      event.type,
      this.getEventMessage(event),
      event.filePath,
      event.type !== 'error'
    );
  }

  /**
   * Generate a human-readable message for an event
   */
  private getEventMessage(event: WatcherEvent): string {
    switch (event.type) {
      case 'new-image':
        return `New image: ${this.getFileName(event.filePath || '')}`;
      case 'error':
        return `Error: ${event.error}`;
      case 'folder-added':
        return 'Folder added to watch list';
      case 'folder-removed':
        return 'Folder removed from watch list';
      case 'watcher-started':
        return 'File watcher started';
      case 'watcher-stopped':
        return 'File watcher stopped';
      default:
        return event.type;
    }
  }

  /**
   * Get just the filename from a path
   */
  private getFileName(filePath: string): string {
    return filePath.split(/[/\\]/).pop() || filePath;
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.stopWatching();
    this.removeAllListeners();
  }
}

// Singleton instance
let fileWatcherInstance: FileWatcher | null = null;

export function getFileWatcher(): FileWatcher {
  if (!fileWatcherInstance) {
    fileWatcherInstance = new FileWatcher();
  }
  return fileWatcherInstance;
}

export function initializeFileWatcher(config?: Partial<WatcherConfig>): FileWatcher {
  if (fileWatcherInstance) {
    fileWatcherInstance.cleanup();
  }
  fileWatcherInstance = new FileWatcher(config);
  return fileWatcherInstance;
}

export function cleanupFileWatcher(): void {
  if (fileWatcherInstance) {
    fileWatcherInstance.cleanup();
    fileWatcherInstance = null;
  }
}
