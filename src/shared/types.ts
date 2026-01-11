// Capture types
export interface CaptureRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CaptureMode = 'region' | 'window' | 'fullscreen';

export interface CaptureResult {
  id: string;
  imageData: string; // Base64 encoded image
  timestamp: number;
  mode: CaptureMode;
  region?: CaptureRegion;
  width: number;
  height: number;
}

// Detection types
export type SensitiveDataType =
  | 'api_key'
  | 'password'
  | 'token'
  | 'email'
  | 'phone'
  | 'ssn'
  | 'credit_card'
  | 'private_key'
  | 'connection_string'
  | 'webhook'
  | 'wallet'
  | 'financial'
  | 'healthcare'
  | 'identity'
  | 'custom';

export type PatternSeverity = 'low' | 'medium' | 'high';

export type PatternCategory =
  | 'security'
  | 'finance'
  | 'personal'
  | 'cloud'
  | 'cicd'
  | 'database'
  | 'communication'
  | 'payment'
  | 'healthcare'
  | 'identity'
  | 'general'
  | 'custom';

export type PatternMatchType = 'regex' | 'keyword';

export interface DetectionMatch {
  id: string;
  type: SensitiveDataType;
  patternName: string;
  text: string;
  confidence: number;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  redacted: boolean;
  /** Shannon entropy score of the matched text (optional for backward compat) */
  entropyScore?: number;
  /** Context score based on nearby keywords (optional for backward compat) */
  contextScore?: number;
}

export interface DetectionResult {
  captureId: string;
  matches: DetectionMatch[];
  processingTime: number;
}

// Redaction types - legacy simple type for backward compatibility
export type RedactionStyleLegacy = 'blur' | 'pixelate' | 'solid';

// Re-export full RedactionStyle from redactionConfig
export type { RedactionStyle, RedactionType, PatternFill, BorderStyle } from './redactionConfig';

// Re-export cloud AI types
export type { CloudAIProvider, CloudAISettings } from './cloudAiTypes';

export interface RedactionOptions {
  style: RedactionStyleLegacy;
  color?: string; // For solid style
  intensity?: number; // For blur/pixelate (1-10)
}

// Pattern types
export interface SecretPattern {
  id: string;
  name: string;
  type: SensitiveDataType;
  regex: string;
  description: string;
  enabled: boolean;
  builtIn: boolean;
  severity?: PatternSeverity;
  category?: PatternCategory;
  matchType?: PatternMatchType; // 'regex' or 'keyword', defaults to 'regex'
}

// Import the full RedactionStyle type for advanced customization
import { RedactionStyle as RedactionStyleFull, DEFAULT_REDACTION_STYLE } from './redactionConfig';
import { CloudAISettings as CloudAISettingsType, DEFAULT_CLOUD_AI_SETTINGS } from './cloudAiTypes';

// ============================================================================
// Report Settings for JSON report generation
// ============================================================================

/**
 * Report settings for configuring JSON report generation
 */
export interface ReportSettings {
  /** Whether to generate reports automatically with each capture */
  autoGenerate: boolean;
  /** Whether to include detailed processing statistics */
  includeStats: boolean;
  /** Whether to include region coordinates in reports */
  includeCoordinates: boolean;
  /** Minimum confidence (0-100) to include in report */
  minConfidenceForReport: number;
  /** Custom output directory for reports (uses image location if not set) */
  customOutputDir?: string;
}

/**
 * Default report settings
 */
export const DEFAULT_REPORT_SETTINGS: ReportSettings = {
  autoGenerate: true,
  includeStats: true,
  includeCoordinates: true,
  minConfidenceForReport: 30,
  customOutputDir: undefined,
};

// ============================================================================
// Entropy and Confidence Thresholds
// ============================================================================

/**
 * Entropy threshold settings for secret detection
 */
export interface EntropyThresholds {
  /** Minimum entropy to consider a string as potentially secret (default 4.5) */
  minEntropy: number;
  /** Whether to use entropy in confidence calculation */
  useEntropyInConfidence: boolean;
}

/**
 * Default entropy thresholds
 */
export const DEFAULT_ENTROPY_THRESHOLDS: EntropyThresholds = {
  minEntropy: 4.5,
  useEntropyInConfidence: true,
};

// Settings types
export interface AppSettings {
  captureHotkey: string;
  regionHotkey: string;
  windowHotkey: string;
  fullscreenHotkey: string;
  defaultSaveLocation: string;
  autoRedact: boolean;
  sensitivityLevel: 'low' | 'medium' | 'high';
  // Advanced redaction customization
  redactionStyleAdvanced: RedactionStyleFull;
  // Legacy fields kept for backward compatibility
  redactionStyle: RedactionStyleLegacy;
  redactionColor: string;
  redactionIntensity: number;
  startWithWindows: boolean;
  showNotifications: boolean;
  captureDelay: number; // 0, 3, 5, or 10 seconds
  imageFormat: 'png' | 'jpg' | 'webp';
  imageQuality: number; // 1-100
  // Cloud AI settings (BYOK - Bring Your Own Key)
  cloudAI: CloudAISettingsType;
  // Report generation settings
  reportSettings: ReportSettings;
  // Entropy thresholds for detection
  entropyThresholds: EntropyThresholds;
  // Confidence threshold for filtering matches (0-100)
  confidenceThreshold: number;
}

export const defaultSettings: AppSettings = {
  captureHotkey: 'CommandOrControl+Shift+S',
  regionHotkey: 'CommandOrControl+Shift+S',
  windowHotkey: 'CommandOrControl+Shift+W',
  fullscreenHotkey: 'CommandOrControl+Shift+F',
  defaultSaveLocation: '',
  autoRedact: true,
  sensitivityLevel: 'medium',
  // Advanced redaction customization
  redactionStyleAdvanced: DEFAULT_REDACTION_STYLE,
  // Legacy fields
  redactionStyle: 'blur',
  redactionColor: '#000000',
  redactionIntensity: 5,
  startWithWindows: false,
  showNotifications: true,
  captureDelay: 0,
  imageFormat: 'png',
  imageQuality: 90,
  // Cloud AI disabled by default for privacy
  cloudAI: DEFAULT_CLOUD_AI_SETTINGS,
  // Report generation enabled by default
  reportSettings: DEFAULT_REPORT_SETTINGS,
  // Default entropy thresholds
  entropyThresholds: DEFAULT_ENTROPY_THRESHOLDS,
  // Default confidence threshold (70 = medium sensitivity)
  confidenceThreshold: 70,
};

// IPC Channel names
export const IPC_CHANNELS = {
  // Capture
  CAPTURE_REGION: 'capture:region',
  CAPTURE_WINDOW: 'capture:window',
  CAPTURE_FULLSCREEN: 'capture:fullscreen',
  CAPTURE_RESULT: 'capture:result',
  CAPTURE_START_SELECTION: 'capture:start-selection',
  CAPTURE_SELECTION_COMPLETE: 'capture:selection-complete',

  // Detection
  DETECT_SECRETS: 'detect:secrets',
  DETECTION_RESULT: 'detect:result',

  // Redaction
  APPLY_REDACTION: 'redact:apply',
  REDACTION_RESULT: 'redact:result',

  // Settings
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',
  SETTINGS_CHANGED: 'settings:changed',

  // Patterns
  GET_PATTERNS: 'patterns:get',
  SET_PATTERNS: 'patterns:set',
  ADD_PATTERN: 'patterns:add',
  DELETE_PATTERN: 'patterns:delete',
  IMPORT_PATTERNS: 'patterns:import',
  EXPORT_PATTERNS: 'patterns:export',

  // File operations
  SAVE_IMAGE: 'file:save-image',
  COPY_TO_CLIPBOARD: 'file:copy-clipboard',
  OPEN_SAVE_DIALOG: 'file:open-save-dialog',

  // Window
  SHOW_MAIN_WINDOW: 'window:show-main',
  HIDE_MAIN_WINDOW: 'window:hide-main',
  MINIMIZE_TO_TRAY: 'window:minimize-tray',

  // Recent captures
  GET_RECENT_CAPTURES: 'captures:get-recent',
  DELETE_CAPTURE: 'captures:delete',

  // App
  QUIT_APP: 'app:quit',
  GET_APP_VERSION: 'app:version',

  // Email sharing
  EMAIL_OPEN_MAIL_CLIENT: 'email:open-mail-client',
  EMAIL_CREATE_WITH_ATTACHMENT: 'email:create-with-attachment',
  EMAIL_SAVE_TO_TEMP: 'email:save-to-temp',
  EMAIL_REVEAL_IN_FOLDER: 'email:reveal-in-folder',

  // Slack integration
  SLACK_CONNECT: 'slack:connect',
  SLACK_DISCONNECT: 'slack:disconnect',
  SLACK_GET_STATUS: 'slack:get-status',
  SLACK_GET_CHANNELS: 'slack:get-channels',
  SLACK_UPLOAD: 'slack:upload',
  SLACK_GET_RECENT_CHANNELS: 'slack:get-recent-channels',
  SLACK_GET_CONFIG: 'slack:get-config',
  SLACK_SET_CLIENT_ID: 'slack:set-client-id',

  // Google Drive integration
  DRIVE_CONNECT: 'drive:connect',
  DRIVE_DISCONNECT: 'drive:disconnect',
  DRIVE_GET_STATUS: 'drive:get-status',
  DRIVE_LIST_FOLDERS: 'drive:list-folders',
  DRIVE_CREATE_FOLDER: 'drive:create-folder',
  DRIVE_UPLOAD: 'drive:upload',
  DRIVE_SET_CREDENTIALS: 'drive:set-credentials',
  DRIVE_GET_CREDENTIALS: 'drive:get-credentials',

  // History
  HISTORY_GET_CAPTURES: 'history:get-captures',
  HISTORY_GET_CAPTURE: 'history:get-capture',
  HISTORY_ADD_CAPTURE: 'history:add-capture',
  HISTORY_UPDATE_CAPTURE: 'history:update-capture',
  HISTORY_DELETE_CAPTURE: 'history:delete-capture',
  HISTORY_DELETE_CAPTURES: 'history:delete-captures',
  HISTORY_TOGGLE_FAVORITE: 'history:toggle-favorite',
  HISTORY_ADD_SHARE: 'history:add-share',
  HISTORY_GET_STATS: 'history:get-stats',
  HISTORY_GET_GROUPED: 'history:get-grouped',
  HISTORY_CLEAR: 'history:clear',
  HISTORY_READ_IMAGE: 'history:read-image',

  // Reports
  REPORT_GENERATE: 'report:generate',
  REPORT_LOAD: 'report:load',
  REPORT_EXPORT: 'report:export',
  REPORT_GET_FOR_IMAGE: 'report:get-for-image',
} as const;

// Email types
export interface EmailOptions {
  to: string;
  subject: string;
  body: string;
}

export interface EmailResult {
  success: boolean;
  method: 'mailto' | 'eml';
  filePath?: string;
  error?: string;
}

// Recent capture for gallery
export interface RecentCapture {
  id: string;
  thumbnailData: string;
  timestamp: number;
  hasRedactions: boolean;
  matchCount: number;
}

// Slack integration types
export interface SlackChannel {
  id: string;
  name: string;
  is_private: boolean;
  is_member: boolean;
}

export interface SlackConfig {
  accessToken: string;
  teamId?: string;
  teamName?: string;
  userId?: string;
  userName?: string;
  clientId?: string;
}

export interface SlackConnectionStatus {
  connected: boolean;
  teamName?: string;
  userId?: string;
  userName?: string;
}

export interface SlackShareOptions {
  channelId: string;
  message?: string;
  filename?: string;
}

export interface SlackShareResult {
  success: boolean;
  fileUrl?: string;
  permalink?: string;
  error?: string;
}

// History capture types
export interface ShareRecord {
  platform: string;
  timestamp: number;
}

export interface HistoryCapture {
  id: string;
  filepath: string;
  thumbnail: string;
  timestamp: number;
  width: number;
  height: number;
  filesize?: number;
  redacted: boolean;
  redactionCount: number;
  patternsUsed: string[];
  sharedTo: ShareRecord[];
  favorite: boolean;
  createdAt?: number;
}

export interface HistoryFilter {
  search?: string;
  redactedOnly?: boolean;
  sharedOnly?: boolean;
  favoritesOnly?: boolean;
  startDate?: number;
  endDate?: number;
  limit?: number;
  offset?: number;
}

export interface HistoryStats {
  totalCaptures: number;
  redactedCaptures: number;
  sharedCaptures: number;
  favoriteCaptures: number;
  totalSize: number;
}

export type HistoryViewMode = 'grid' | 'list';

export type HistoryFilterType = 'all' | 'redacted' | 'shared' | 'favorites';

// Google Drive integration types
export interface DriveCredentials {
  clientId: string;
  clientSecret: string;
}

export interface DriveStoredTokens {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expiry_date?: number;
  scope: string;
}

export interface DriveFolder {
  id: string;
  name: string;
  parents?: string[];
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  webContentLink?: string;
  createdTime?: string;
}

export interface DriveUploadResult {
  success: boolean;
  file?: DriveFile;
  shareableLink?: string;
  error?: string;
}

export interface DriveConnectionStatus {
  connected: boolean;
  email?: string;
  error?: string;
}

export interface DriveShareOptions {
  folderId?: string;
  fileName?: string;
  createShareableLink?: boolean;
}

// Ecosystem integration types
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

export interface SharedPatterns {
  version: string;
  lastUpdated: string;
  patterns: SharedPattern[];
  sources: string[];
}

export interface SharedPattern {
  id: string;
  name: string;
  type: SensitiveDataType;
  regex: string;
  description?: string;
  source: string;
  enabled: boolean;
}

export interface SharedConfig {
  version: string;
  ecosystem: {
    name: string;
    apps: string[];
  };
  sharedSettings: {
    autoSyncPatterns: boolean;
    notifyOnSecretDetection: boolean;
    logSecurityEvents: boolean;
  };
}

// Ecosystem IPC channels
export const ECOSYSTEM_CHANNELS = {
  // Ecosystem status
  GET_ECOSYSTEM_STATUS: 'ecosystem:get-status',
  REFRESH_ECOSYSTEM_STATUS: 'ecosystem:refresh-status',

  // ClipboardGuard integration
  CLIPBOARD_GUARD_NOTIFY: 'ecosystem:clipboard-guard-notify',
  CLIPBOARD_GUARD_SYNC_PATTERNS: 'ecosystem:clipboard-guard-sync',
  CLIPBOARD_GUARD_LAUNCH: 'ecosystem:clipboard-guard-launch',

  // EnvGuard integration
  ENVGUARD_IMPORT_PATTERNS: 'ecosystem:envguard-import',
  ENVGUARD_SCAN: 'ecosystem:envguard-scan',
  ENVGUARD_SYNC_PATTERNS: 'ecosystem:envguard-sync',

  // Shared patterns
  GET_SHARED_PATTERNS: 'ecosystem:get-shared-patterns',
  SET_SHARED_PATTERNS: 'ecosystem:set-shared-patterns',
  SYNC_ALL_PATTERNS: 'ecosystem:sync-all-patterns',

  // Events from ClipboardGuard
  ON_CLIPBOARD_SECRET_DETECTED: 'ecosystem:on-clipboard-secret',
} as const;
