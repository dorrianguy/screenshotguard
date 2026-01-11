import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_CHANNELS,
  ECOSYSTEM_CHANNELS,
  CaptureRegion,
  DetectionMatch,
  RedactionOptions,
  AppSettings,
  SecretPattern,
  EmailOptions,
  EmailResult,
  DriveCredentials,
  DriveShareOptions,
  DriveConnectionStatus,
  DriveFolder,
  DriveUploadResult,
  HistoryCapture,
  HistoryFilter,
  HistoryStats,
  EcosystemStatus,
  SlackShareOptions,
  SlackShareResult,
  SlackConnectionStatus,
  SlackChannel,
} from '../shared/types';
import {
  SHARE_IPC_CHANNELS,
  ShareService,
  ShareResult,
  ShareOptions,
  ShareToEmailOptions,
  ShareServiceId,
} from '../shared/shareTypes';
import { AI_IPC_CHANNELS, AIResponse, OllamaStatus } from '../shared/aiTypes';
import {
  CLOUD_AI_IPC_CHANNELS,
  CloudAIProvider,
  CloudAISettings,
  CloudAIModel,
} from '../shared/cloudAiTypes';
import {
  JIRA_IPC_CHANNELS,
  JiraProject,
  JiraIssue,
  JiraIssueType,
  JiraConnectionInfo,
  JiraAttachmentResult,
  JiraCreateIssueOptions,
  JiraCreateIssueResult,
} from '../shared/jiraTypes';
import {
  WATCHER_IPC_CHANNELS,
  WatcherConfig,
  WatchedFolder,
  WatcherStatus,
  WatcherActivity,
} from './watcher/watcherTypes';
import {
  LICENSE_IPC_CHANNELS,
  LicenseFeature,
  LicenseTier,
  TrialLimits,
  LicenseActivationResult,
} from '../shared/licenseTypes';

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Capture
  captureFullscreen: () => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_FULLSCREEN),
  captureRegion: (region: CaptureRegion) => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_REGION, region),
  captureWindow: (windowId?: string) => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_WINDOW, windowId),
  getAvailableWindows: () => ipcRenderer.invoke('capture:get-windows'),

  // Selection
  completeSelection: (region: CaptureRegion | null) =>
    ipcRenderer.send(IPC_CHANNELS.CAPTURE_SELECTION_COMPLETE, region),

  // Detection
  detectSecrets: (captureId: string, imageData: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DETECT_SECRETS, captureId, imageData),

  // Redaction
  applyRedaction: (imageData: string, matches: DetectionMatch[], options: RedactionOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.APPLY_REDACTION, imageData, matches, options),

  // Settings
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
  setSettings: (settings: Partial<AppSettings>) => ipcRenderer.invoke(IPC_CHANNELS.SET_SETTINGS, settings),

  // Patterns
  getPatterns: () => ipcRenderer.invoke(IPC_CHANNELS.GET_PATTERNS),
  setPatterns: (patterns: SecretPattern[]) => ipcRenderer.invoke(IPC_CHANNELS.SET_PATTERNS, patterns),
  addPattern: (pattern: SecretPattern) => ipcRenderer.invoke(IPC_CHANNELS.ADD_PATTERN, pattern),
  deletePattern: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_PATTERN, id),
  importPatterns: () => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_PATTERNS),
  exportPatterns: (data: string) => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_PATTERNS, data),

  // Files
  saveImage: (imageData: string, filePath?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAVE_IMAGE, imageData, filePath),
  copyToClipboard: (imageData: string) => ipcRenderer.invoke(IPC_CHANNELS.COPY_TO_CLIPBOARD, imageData),
  openSaveDialog: () => ipcRenderer.invoke(IPC_CHANNELS.OPEN_SAVE_DIALOG),

  // Recent captures
  getRecentCaptures: () => ipcRenderer.invoke(IPC_CHANNELS.GET_RECENT_CAPTURES),
  addRecentCapture: (capture: any) => ipcRenderer.invoke('captures:add', capture),
  deleteRecentCapture: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_CAPTURE, id),

  // Window controls
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),

  // App
  getAppVersion: () => ipcRenderer.invoke(IPC_CHANNELS.GET_APP_VERSION),
  quitApp: () => ipcRenderer.send(IPC_CHANNELS.QUIT_APP),
  openExternal: (url: string) => ipcRenderer.send('open-external', url),

  // Event listeners
  onCaptureResult: (callback: (result: any) => void) => {
    ipcRenderer.on(IPC_CHANNELS.CAPTURE_RESULT, (_, result) => callback(result));
    return () => ipcRenderer.removeAllListeners(IPC_CHANNELS.CAPTURE_RESULT);
  },

  onNavigate: (callback: (path: string) => void) => {
    ipcRenderer.on('navigate', (_, path) => callback(path));
    return () => ipcRenderer.removeAllListeners('navigate');
  },

  onCaptureWindow: (callback: () => void) => {
    ipcRenderer.on(IPC_CHANNELS.CAPTURE_WINDOW, () => callback());
    return () => ipcRenderer.removeAllListeners(IPC_CHANNELS.CAPTURE_WINDOW);
  },

  // Onboarding
  getOnboardingState: () => ipcRenderer.invoke('onboarding:get-state'),
  completeOnboarding: (bundle: string | null) => ipcRenderer.invoke('onboarding:complete', bundle),
  resetOnboarding: () => ipcRenderer.invoke('onboarding:reset'),

  // Email sharing
  openMailClient: (options: EmailOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.EMAIL_OPEN_MAIL_CLIENT, options),
  createEmailWithAttachment: (imageData: string, options: EmailOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.EMAIL_CREATE_WITH_ATTACHMENT, imageData, options),
  saveImageToTemp: (imageData: string, filename?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.EMAIL_SAVE_TO_TEMP, imageData, filename),
  revealImageInFolder: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.EMAIL_REVEAL_IN_FOLDER, filePath),

  // Share infrastructure
  shareToClipboard: (imageData: string) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.SHARE_TO_CLIPBOARD, imageData),
  shareToFile: (imageData: string, destination?: string, filename?: string) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.SHARE_TO_FILE, imageData, destination, filename),
  shareToEmail: (imageData: string, options: ShareToEmailOptions) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.SHARE_TO_EMAIL, imageData, options),
  shareToService: (imageData: string, serviceId: string, options: ShareOptions) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.SHARE_TO_SERVICE, imageData, serviceId, options),
  getConnectedServices: () =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.GET_CONNECTED_SERVICES),
  connectService: (serviceId: string) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.CONNECT_SERVICE, serviceId),
  disconnectService: (serviceId: string) =>
    ipcRenderer.invoke(SHARE_IPC_CHANNELS.DISCONNECT_SERVICE, serviceId),

  // AI Assistant (100% local - Ollama or rule-based fallback)
  queryAI: (query: string, currentView: string) =>
    ipcRenderer.invoke(AI_IPC_CHANNELS.AI_QUERY, query, currentView),
  checkOllamaStatus: () =>
    ipcRenderer.invoke(AI_IPC_CHANNELS.AI_CHECK_OLLAMA),
  getAIGreeting: () =>
    ipcRenderer.invoke('ai:greeting'),
  getAIStatus: () =>
    ipcRenderer.invoke('ai:status'),

  // Cloud AI (BYOK - Bring Your Own Key)
  getCloudAISettings: () =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_GET_CONFIG),
  setCloudAISettings: (settings: Partial<CloudAISettings>) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_SET_CONFIG, settings),
  cloudAIValidateKey: (provider: CloudAIProvider, apiKey: string, endpoint?: string) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_VALIDATE_KEY, provider, apiKey, endpoint),
  cloudAIGetModels: (provider: CloudAIProvider) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_GET_MODELS, provider),
  cloudAIStoreKey: (provider: CloudAIProvider, apiKey: string) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_STORE_KEY, provider, apiKey),
  cloudAIDeleteKey: (provider: CloudAIProvider) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_DELETE_KEY, provider),
  cloudAIHasKey: (provider: CloudAIProvider) =>
    ipcRenderer.invoke(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_HAS_KEY, provider),
  getAzureConfig: () =>
    ipcRenderer.invoke('cloud-ai:get-azure-config'),
  setAzureConfig: (endpoint: string, deploymentName: string) =>
    ipcRenderer.invoke('cloud-ai:set-azure-config', endpoint, deploymentName),

  // Google Drive integration
  driveGetCredentials: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_GET_CREDENTIALS),
  driveSetCredentials: (credentials: DriveCredentials) =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_SET_CREDENTIALS, credentials),
  driveConnect: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_CONNECT),
  driveDisconnect: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_DISCONNECT),
  driveGetStatus: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_GET_STATUS),
  driveListFolders: (parentId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_LIST_FOLDERS, parentId),
  driveCreateFolder: (name: string, parentId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_CREATE_FOLDER, name, parentId),
  driveUpload: (imageData: string, options: DriveShareOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.DRIVE_UPLOAD, imageData, options),

  // History
  historyGetCaptures: (filter?: HistoryFilter) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_GET_CAPTURES, filter),
  historyGetCapture: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_GET_CAPTURE, id),
  historyAddCapture: (capture: Omit<HistoryCapture, 'createdAt'>) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_ADD_CAPTURE, capture),
  historyUpdateCapture: (id: string, updates: Partial<HistoryCapture>) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_UPDATE_CAPTURE, id, updates),
  historyDeleteCapture: (id: string, deleteFile?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE_CAPTURE, id, deleteFile),
  historyDeleteCaptures: (ids: string[], deleteFiles?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE_CAPTURES, ids, deleteFiles),
  historyToggleFavorite: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_TOGGLE_FAVORITE, id),
  historyAddShare: (id: string, platform: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_ADD_SHARE, id, platform),
  historyGetStats: () =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_GET_STATS),
  historyGetGrouped: () =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_GET_GROUPED),
  historyClear: (deleteFiles?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR, deleteFiles),
  historyReadImage: (filepath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_READ_IMAGE, filepath),

  // Ecosystem integration (SecurityGuard Suite)
  getEcosystemStatus: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.GET_ECOSYSTEM_STATUS),
  refreshEcosystemStatus: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.REFRESH_ECOSYSTEM_STATUS),
  launchClipboardGuard: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.CLIPBOARD_GUARD_LAUNCH),
  syncPatternsWithClipboardGuard: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.CLIPBOARD_GUARD_SYNC_PATTERNS),
  importEnvGuardPatterns: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.ENVGUARD_IMPORT_PATTERNS),
  syncAllPatterns: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.SYNC_ALL_PATTERNS),
  getSharedPatterns: () =>
    ipcRenderer.invoke(ECOSYSTEM_CHANNELS.GET_SHARED_PATTERNS),

  // Ecosystem event listeners
  onClipboardSecretDetected: (callback: (data: any) => void) => {
    ipcRenderer.on(ECOSYSTEM_CHANNELS.ON_CLIPBOARD_SECRET_DETECTED, (_, data) => callback(data));
    return () => ipcRenderer.removeAllListeners(ECOSYSTEM_CHANNELS.ON_CLIPBOARD_SECRET_DETECTED);
  },

  // Jira integration
  jiraConnect: () =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_CONNECT),
  jiraDisconnect: () =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_DISCONNECT),
  jiraGetConnectionInfo: () =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_GET_CONNECTION_INFO),
  jiraSetClientId: (clientId: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_SET_CLIENT_ID, clientId),
  jiraListProjects: () =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_LIST_PROJECTS),
  jiraGetIssueTypes: (projectId: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_GET_ISSUE_TYPES, projectId),
  jiraSearchIssues: (query: string, projectKey?: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_SEARCH_ISSUES, query, projectKey),
  jiraAttachImage: (issueKey: string, imageData: string, filename?: string, comment?: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_ATTACH_IMAGE, issueKey, imageData, filename, comment),
  jiraCreateIssue: (options: JiraCreateIssueOptions, imageData?: string, imageFilename?: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_CREATE_ISSUE, options, imageData, imageFilename),
  jiraOpenIssue: (issueKey: string) =>
    ipcRenderer.invoke(JIRA_IPC_CHANNELS.JIRA_OPEN_ISSUE, issueKey),

  // Slack integration
  slackConnect: (clientId: string, clientSecret: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_CONNECT, clientId, clientSecret),
  slackDisconnect: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_DISCONNECT),
  slackGetStatus: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_GET_STATUS),
  slackGetChannels: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_GET_CHANNELS),
  slackGetRecentChannels: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_GET_RECENT_CHANNELS),
  slackUpload: (imageData: string, options: SlackShareOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_UPLOAD, imageData, options),
  slackGetConfig: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SLACK_GET_CONFIG),

  // File watcher
  watcherGetConfig: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.GET_CONFIG),
  watcherSetConfig: (config: WatcherConfig) =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.SET_CONFIG, config),
  watcherStart: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.START_WATCHING),
  watcherStop: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.STOP_WATCHING),
  watcherGetStatus: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.GET_STATUS),
  watcherAddFolder: (folder: WatchedFolder) =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.ADD_FOLDER, folder),
  watcherRemoveFolder: (folderId: string) =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.REMOVE_FOLDER, folderId),
  watcherUpdateFolder: (folderId: string, updates: Partial<WatchedFolder>) =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.UPDATE_FOLDER, folderId, updates),
  watcherBrowseFolder: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.BROWSE_FOLDER),
  watcherGetActivity: (limit?: number) =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.GET_ACTIVITY, limit),
  watcherClearActivity: () =>
    ipcRenderer.invoke(WATCHER_IPC_CHANNELS.CLEAR_ACTIVITY),

  // Watcher event listeners
  onWatcherStatusChange: (callback: (status: WatcherStatus) => void) => {
    ipcRenderer.on(WATCHER_IPC_CHANNELS.ON_STATUS_CHANGE, (_, status) => callback(status));
    return () => ipcRenderer.removeAllListeners(WATCHER_IPC_CHANNELS.ON_STATUS_CHANGE);
  },
  onWatcherNewImage: (callback: (filePath: string) => void) => {
    ipcRenderer.on(WATCHER_IPC_CHANNELS.ON_NEW_IMAGE, (_, filePath) => callback(filePath));
    return () => ipcRenderer.removeAllListeners(WATCHER_IPC_CHANNELS.ON_NEW_IMAGE);
  },
  onWatcherActivity: (callback: (activity: WatcherActivity) => void) => {
    ipcRenderer.on(WATCHER_IPC_CHANNELS.ON_ACTIVITY, (_, activity) => callback(activity));
    return () => ipcRenderer.removeAllListeners(WATCHER_IPC_CHANNELS.ON_ACTIVITY);
  },
  onWatcherProcessingComplete: (callback: (job: any) => void) => {
    ipcRenderer.on(WATCHER_IPC_CHANNELS.ON_PROCESSING_COMPLETE, (_, job) => callback(job));
    return () => ipcRenderer.removeAllListeners(WATCHER_IPC_CHANNELS.ON_PROCESSING_COMPLETE);
  },

  // License management
  getLicenseInfo: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_GET_INFO),
  validateLicense: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_VALIDATE),
  activateLicense: (key: string) =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_ACTIVATE, key),
  deactivateLicense: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_DEACTIVATE),
  activateLicenseFromFile: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_LOAD_FILE),

  // Trial management
  getTrialStatus: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.TRIAL_GET_STATUS),
  incrementTrialUsage: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.TRIAL_INCREMENT_USAGE),
  getNagLevel: () =>
    ipcRenderer.invoke('license:get-nag-level'),

  // Feature gates
  canUseFeature: (feature: LicenseFeature) =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_CAN_USE_FEATURE, feature),
  getAvailableFeatures: () =>
    ipcRenderer.invoke(LICENSE_IPC_CHANNELS.LICENSE_GET_FEATURES),
  canPerformRedaction: () =>
    ipcRenderer.invoke('license:can-redact'),
});

// Types for the exposed API
export interface ElectronAPI {
  captureFullscreen: () => Promise<any>;
  captureRegion: (region: CaptureRegion) => Promise<any>;
  captureWindow: (windowId?: string) => Promise<any>;
  getAvailableWindows: () => Promise<Array<{ id: string; name: string; thumbnail: string }>>;
  completeSelection: (region: CaptureRegion | null) => void;
  detectSecrets: (captureId: string, imageData: string) => Promise<any>;
  applyRedaction: (imageData: string, matches: DetectionMatch[], options: RedactionOptions) => Promise<string>;
  getSettings: () => Promise<AppSettings>;
  setSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  getPatterns: () => Promise<SecretPattern[]>;
  setPatterns: (patterns: SecretPattern[]) => Promise<SecretPattern[]>;
  addPattern: (pattern: SecretPattern) => Promise<SecretPattern[]>;
  deletePattern: (id: string) => Promise<SecretPattern[]>;
  importPatterns: () => Promise<{ success: boolean; data?: unknown; filePath?: string; reason?: string }>;
  exportPatterns: (data: string) => Promise<{ success: boolean; filePath?: string; reason?: string }>;
  saveImage: (imageData: string, filePath?: string) => Promise<{ success: boolean; filePath?: string; reason?: string }>;
  copyToClipboard: (imageData: string) => Promise<{ success: boolean; reason?: string }>;
  openSaveDialog: () => Promise<string | null>;
  getRecentCaptures: () => Promise<any[]>;
  addRecentCapture: (capture: any) => Promise<any[]>;
  deleteRecentCapture: (id: string) => Promise<any[]>;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  isMaximized: () => Promise<boolean>;
  getAppVersion: () => Promise<string>;
  quitApp: () => void;
  openExternal: (url: string) => void;
  onCaptureResult: (callback: (result: any) => void) => () => void;
  onNavigate: (callback: (path: string) => void) => () => void;
  onCaptureWindow: (callback: () => void) => () => void;
  getOnboardingState: () => Promise<{ completed: boolean; completedAt: number | null; selectedBundle: string | null }>;
  completeOnboarding: (bundle: string | null) => Promise<{ completed: boolean; completedAt: number | null; selectedBundle: string | null }>;
  resetOnboarding: () => Promise<{ completed: boolean; completedAt: number | null; selectedBundle: string | null }>;
  // Email sharing
  openMailClient: (options: EmailOptions) => Promise<EmailResult>;
  createEmailWithAttachment: (imageData: string, options: EmailOptions) => Promise<EmailResult>;
  saveImageToTemp: (imageData: string, filename?: string) => Promise<string>;
  revealImageInFolder: (filePath: string) => Promise<{ success: boolean }>;
  // Share infrastructure
  shareToClipboard: (imageData: string) => Promise<ShareResult>;
  shareToFile: (imageData: string, destination?: string, filename?: string) => Promise<ShareResult>;
  shareToEmail: (imageData: string, options: ShareToEmailOptions) => Promise<ShareResult>;
  shareToService: (imageData: string, serviceId: string, options: ShareOptions) => Promise<ShareResult>;
  getConnectedServices: () => Promise<ShareService[]>;
  connectService: (serviceId: string) => Promise<ShareResult>;
  disconnectService: (serviceId: string) => Promise<ShareResult>;
  // AI Assistant
  queryAI: (query: string, currentView: string) => Promise<AIResponse>;
  checkOllamaStatus: () => Promise<OllamaStatus>;
  getAIGreeting: () => Promise<AIResponse>;
  getAIStatus: () => Promise<{
    ollama: OllamaStatus;
    cloud: { enabled: boolean; configured: boolean; provider?: CloudAIProvider; model?: string };
    preference: string;
  }>;
  // Cloud AI (BYOK)
  getCloudAISettings: () => Promise<CloudAISettings>;
  setCloudAISettings: (settings: Partial<CloudAISettings>) => Promise<CloudAISettings>;
  cloudAIValidateKey: (provider: CloudAIProvider, apiKey: string, endpoint?: string) => Promise<{ valid: boolean; error?: string }>;
  cloudAIGetModels: (provider: CloudAIProvider) => Promise<CloudAIModel[]>;
  cloudAIStoreKey: (provider: CloudAIProvider, apiKey: string) => Promise<boolean>;
  cloudAIDeleteKey: (provider: CloudAIProvider) => Promise<boolean>;
  cloudAIHasKey: (provider: CloudAIProvider) => Promise<boolean>;
  getAzureConfig: () => Promise<{ endpoint?: string; deploymentName?: string }>;
  setAzureConfig: (endpoint: string, deploymentName: string) => Promise<void>;
  // Google Drive integration
  driveGetCredentials: () => Promise<{ clientId: string; hasSecret: boolean } | null>;
  driveSetCredentials: (credentials: DriveCredentials) => Promise<{ success: boolean; error?: string }>;
  driveConnect: () => Promise<{ success: boolean; tokens?: any; error?: string }>;
  driveDisconnect: () => Promise<{ success: boolean; error?: string }>;
  driveGetStatus: () => Promise<DriveConnectionStatus>;
  driveListFolders: (parentId?: string) => Promise<{ success: boolean; folders: DriveFolder[]; error?: string }>;
  driveCreateFolder: (name: string, parentId?: string) => Promise<{ success: boolean; folder?: DriveFolder; error?: string }>;
  driveUpload: (imageData: string, options: DriveShareOptions) => Promise<DriveUploadResult>;
  // History
  historyGetCaptures: (filter?: HistoryFilter) => Promise<HistoryCapture[]>;
  historyGetCapture: (id: string) => Promise<HistoryCapture | null>;
  historyAddCapture: (capture: Omit<HistoryCapture, 'createdAt'>) => Promise<HistoryCapture>;
  historyUpdateCapture: (id: string, updates: Partial<HistoryCapture>) => Promise<boolean>;
  historyDeleteCapture: (id: string, deleteFile?: boolean) => Promise<boolean>;
  historyDeleteCaptures: (ids: string[], deleteFiles?: boolean) => Promise<number>;
  historyToggleFavorite: (id: string) => Promise<boolean>;
  historyAddShare: (id: string, platform: string) => Promise<boolean>;
  historyGetStats: () => Promise<HistoryStats>;
  historyGetGrouped: () => Promise<Record<string, HistoryCapture[]>>;
  historyClear: (deleteFiles?: boolean) => Promise<{ success: boolean }>;
  historyReadImage: (filepath: string) => Promise<{ success: boolean; imageData?: string; error?: string }>;
  // Ecosystem integration (SecurityGuard Suite)
  getEcosystemStatus: () => Promise<EcosystemStatus>;
  refreshEcosystemStatus: () => Promise<EcosystemStatus>;
  launchClipboardGuard: () => Promise<boolean>;
  syncPatternsWithClipboardGuard: () => Promise<boolean>;
  importEnvGuardPatterns: () => Promise<SecretPattern[]>;
  syncAllPatterns: () => Promise<{ clipboardGuard: boolean; envGuard: boolean; sharedFile: boolean }>;
  getSharedPatterns: () => Promise<any>;
  onClipboardSecretDetected: (callback: (data: any) => void) => () => void;
  // Jira integration
  jiraConnect: () => Promise<{ success: boolean; tokens?: any; error?: string }>;
  jiraDisconnect: () => Promise<{ success: boolean; error?: string }>;
  jiraGetConnectionInfo: () => Promise<JiraConnectionInfo>;
  jiraSetClientId: (clientId: string) => Promise<{ success: boolean; error?: string }>;
  jiraListProjects: () => Promise<JiraProject[]>;
  jiraGetIssueTypes: (projectId: string) => Promise<JiraIssueType[]>;
  jiraSearchIssues: (query: string, projectKey?: string) => Promise<JiraIssue[]>;
  jiraAttachImage: (issueKey: string, imageData: string, filename?: string, comment?: string) => Promise<JiraAttachmentResult>;
  jiraCreateIssue: (options: JiraCreateIssueOptions, imageData?: string, imageFilename?: string) => Promise<JiraCreateIssueResult>;
  jiraOpenIssue: (issueKey: string) => Promise<{ success: boolean; error?: string }>;
  // Slack integration
  slackConnect: (clientId: string, clientSecret: string) => Promise<{ success: boolean; error?: string }>;
  slackDisconnect: () => Promise<{ success: boolean; error?: string }>;
  slackGetStatus: () => Promise<SlackConnectionStatus>;
  slackGetChannels: () => Promise<SlackChannel[]>;
  slackGetRecentChannels: () => Promise<SlackChannel[]>;
  slackUpload: (imageData: string, options: SlackShareOptions) => Promise<SlackShareResult>;
  slackGetConfig: () => Promise<{ clientId?: string; hasToken: boolean } | null>;
  // File watcher
  watcherGetConfig: () => Promise<WatcherConfig>;
  watcherSetConfig: (config: WatcherConfig) => Promise<WatcherConfig>;
  watcherStart: () => Promise<WatcherStatus>;
  watcherStop: () => Promise<WatcherStatus>;
  watcherGetStatus: () => Promise<WatcherStatus>;
  watcherAddFolder: (folder: WatchedFolder) => Promise<{ success: boolean; config: WatcherConfig }>;
  watcherRemoveFolder: (folderId: string) => Promise<{ success: boolean; config: WatcherConfig }>;
  watcherUpdateFolder: (folderId: string, updates: Partial<WatchedFolder>) => Promise<{ success: boolean; config: WatcherConfig }>;
  watcherBrowseFolder: () => Promise<WatchedFolder | null>;
  watcherGetActivity: (limit?: number) => Promise<WatcherActivity[]>;
  watcherClearActivity: () => Promise<{ success: boolean }>;
  onWatcherStatusChange: (callback: (status: WatcherStatus) => void) => () => void;
  onWatcherNewImage: (callback: (filePath: string) => void) => () => void;
  onWatcherActivity: (callback: (activity: WatcherActivity) => void) => () => void;
  onWatcherProcessingComplete: (callback: (job: any) => void) => () => void;
  // License management
  getLicenseInfo: () => Promise<{
    tier: LicenseTier;
    email?: string;
    expiresAt?: number;
    daysUntilExpiry?: number;
    isValid: boolean;
    isTrial: boolean;
    organization?: string;
  }>;
  validateLicense: () => Promise<{
    valid: boolean;
    tier: LicenseTier;
    error?: string;
  }>;
  activateLicense: (key: string) => Promise<LicenseActivationResult>;
  deactivateLicense: () => Promise<{ success: boolean }>;
  activateLicenseFromFile: () => Promise<LicenseActivationResult>;
  // Trial management
  getTrialStatus: () => Promise<TrialLimits>;
  incrementTrialUsage: () => Promise<TrialLimits>;
  getNagLevel: () => Promise<'none' | 'gentle' | 'urgent' | 'blocked'>;
  // Feature gates
  canUseFeature: (feature: LicenseFeature) => Promise<boolean>;
  getAvailableFeatures: () => Promise<LicenseFeature[]>;
  canPerformRedaction: () => Promise<{
    allowed: boolean;
    reason?: string;
    isGracePeriod?: boolean;
  }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
