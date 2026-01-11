/**
 * Type definitions for the file watcher system
 */

// Watched folder configuration
export interface WatchedFolder {
  id: string;
  path: string;
  enabled: boolean;
  recursive: boolean;
}

// Watcher configuration
export interface WatcherConfig {
  folders: WatchedFolder[];
  autoProcess: boolean;
  enabled: boolean;
}

// Watcher event types
export type WatcherEventType =
  | 'new-image'
  | 'error'
  | 'folder-added'
  | 'folder-removed'
  | 'watcher-started'
  | 'watcher-stopped'
  | 'processing-started'
  | 'processing-complete'
  | 'processing-failed';

// Watcher event payload
export interface WatcherEvent {
  type: WatcherEventType;
  filePath?: string;
  timestamp: number;
  error?: string;
  folderId?: string;
}

// Job status types
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

// Processing job
export interface ProcessingJob {
  id: string;
  filePath: string;
  status: JobStatus;
  attempts: number;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  error?: string;
  result?: ProcessingResult;
}

// Processing result
export interface ProcessingResult {
  captureId: string;
  detectionCount: number;
  autoRedacted: boolean;
  outputPath?: string;
}

// Activity log entry
export interface WatcherActivity {
  id: string;
  type: WatcherEventType;
  message: string;
  timestamp: number;
  filePath?: string;
  success?: boolean;
}

// Watcher status for UI
export interface WatcherStatus {
  isWatching: boolean;
  watchedFolderCount: number;
  pendingJobs: number;
  processingJob?: string;
  lastActivity?: WatcherActivity;
}

// Default configuration
export const DEFAULT_WATCHER_CONFIG: WatcherConfig = {
  folders: [],
  autoProcess: true,
  enabled: false,
};

// Supported image extensions
export const SUPPORTED_IMAGE_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
] as const;

// IPC channels for watcher
export const WATCHER_IPC_CHANNELS = {
  // Watcher control
  GET_CONFIG: 'watcher:get-config',
  SET_CONFIG: 'watcher:set-config',
  START_WATCHING: 'watcher:start',
  STOP_WATCHING: 'watcher:stop',
  GET_STATUS: 'watcher:get-status',

  // Folder management
  ADD_FOLDER: 'watcher:add-folder',
  REMOVE_FOLDER: 'watcher:remove-folder',
  UPDATE_FOLDER: 'watcher:update-folder',
  BROWSE_FOLDER: 'watcher:browse-folder',

  // Activity
  GET_ACTIVITY: 'watcher:get-activity',
  CLEAR_ACTIVITY: 'watcher:clear-activity',

  // Events (main -> renderer)
  ON_NEW_IMAGE: 'watcher:on-new-image',
  ON_STATUS_CHANGE: 'watcher:on-status-change',
  ON_ACTIVITY: 'watcher:on-activity',
  ON_PROCESSING_COMPLETE: 'watcher:on-processing-complete',
} as const;
