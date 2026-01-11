import { ipcMain, dialog, clipboard, nativeImage, shell, BrowserWindow } from 'electron';
import { IPC_CHANNELS, CaptureRegion, RedactionOptions, DetectionMatch, AppSettings, EmailOptions, DriveCredentials, DriveShareOptions, HistoryFilter, HistoryCapture, SlackShareOptions } from '../shared/types';
import { LICENSE_IPC_CHANNELS, LicenseFeature } from '../shared/licenseTypes';
import {
  openDefaultMailClient,
  createAndOpenEml,
  saveImageToTemp,
  revealInFolder,
  cleanupTempFiles,
} from './share/email';
import { AI_IPC_CHANNELS } from '../shared/aiTypes';
import { CLOUD_AI_IPC_CHANNELS, CloudAIProvider, CloudAISettings } from '../shared/cloudAiTypes';
import { queryAssistant, checkOllamaStatus, getGreeting } from './ai/localAssistant';
import { routeAIQuery, getAIStatus, getAIGreeting as getRoutedGreeting } from './ai/aiRouter';
import {
  getCloudAISettings,
  setCloudAISettings,
  storeApiKey,
  deleteApiKey,
  hasApiKey,
  validateApiKey,
  getAvailableModels,
  getAzureConfig,
  setAzureConfig,
} from './ai/cloudAiManager';
import {
  initHistoryDatabase,
  addCapture as addHistoryCapture,
  getCaptures,
  getCaptureById,
  updateCapture,
  deleteCapture as deleteHistoryCapture,
  deleteCaptures,
  toggleFavorite,
  addShareRecord,
  getHistoryStats,
  getCapturesGroupedByDate,
  clearHistory,
  closeHistoryDatabase,
} from './history/historyManager';
import {
  SHARE_IPC_CHANNELS,
  ShareServiceId,
  ShareOptions,
  ShareToEmailOptions,
} from '../shared/shareTypes';
import { getShareManager } from './share/shareManager';
import { captureFullscreen, captureRegion, captureWindow, getAvailableWindows, createThumbnail } from './capture';
import { detectSecrets } from './detector';
import { applyRedaction } from './redactor';
import {
  getSettings,
  setSettings,
  getPatterns,
  setPatterns,
  addPattern,
  deletePattern,
  getRecentCaptures,
  addRecentCapture,
  deleteRecentCapture,
  getOnboardingState,
  completeOnboarding,
  resetOnboarding,
  getDriveCredentials,
  setDriveCredentials,
  clearDriveCredentials,
  getSlackConfig,
  getRecentSlackChannels,
} from './store';
import {
  startSlackOAuth,
  getSlackConnectionStatus,
  disconnectSlack,
  getSlackChannels,
  uploadToSlack,
} from './share/slack';
import {
  initializeOAuthClient,
  startOAuthFlow,
  getConnectionStatus as getDriveConnectionStatus,
  disconnect as driveDisconnect,
  listFolders as driveListFolders,
  createFolder as driveCreateFolder,
  uploadImage as driveUploadImage,
  cleanup as driveCleanup,
} from './share/gdrive';
import { setupJiraIpcHandlers } from './share/jiraIpc';
import { setupHotkeys } from './hotkeys';
import { getMainWindow, getSelectionWindow, setSelectionWindow } from './windowManager';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import {
  getLicenseInfo,
  activateLicenseKey,
  activateLicenseFromDialog,
  deactivateLicense,
  getLicenseForDisplay,
  getTrialStatus,
  incrementRedactionCount,
  getNagLevel,
  canUseFeature,
  getAvailableFeatures,
  canPerformRedaction,
} from './license';

export function setupIpcHandlers(): void {
  // Capture handlers
  ipcMain.handle(IPC_CHANNELS.CAPTURE_FULLSCREEN, async () => {
    return await captureFullscreen();
  });

  ipcMain.handle(IPC_CHANNELS.CAPTURE_REGION, async (_, region: CaptureRegion) => {
    return await captureRegion(region);
  });

  ipcMain.handle(IPC_CHANNELS.CAPTURE_WINDOW, async (_, windowId?: string) => {
    return await captureWindow(windowId);
  });

  ipcMain.handle('capture:get-windows', async () => {
    return await getAvailableWindows();
  });

  // Selection window handlers
  ipcMain.on(IPC_CHANNELS.CAPTURE_SELECTION_COMPLETE, async (event, region: CaptureRegion | null) => {
    const selectionWindow = getSelectionWindow();
    if (selectionWindow) {
      selectionWindow.close();
      setSelectionWindow(null);
    }

    if (region) {
      try {
        const result = await captureRegion(region);
        const mainWindow = getMainWindow();
        if (mainWindow) {
          mainWindow.webContents.send(IPC_CHANNELS.CAPTURE_RESULT, result);
          mainWindow.show();
          mainWindow.focus();
        }
      } catch (e) {
        console.error('Failed to capture region:', e);
      }
    }
  });

  // Detection handlers
  ipcMain.handle(IPC_CHANNELS.DETECT_SECRETS, async (_, captureId: string, imageData: string) => {
    const settings = getSettings();
    return await detectSecrets(captureId, imageData, settings.sensitivityLevel);
  });

  // Redaction handlers
  ipcMain.handle(
    IPC_CHANNELS.APPLY_REDACTION,
    async (_, imageData: string, matches: DetectionMatch[], options: RedactionOptions) => {
      return await applyRedaction(imageData, matches, options);
    }
  );

  // Settings handlers
  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, () => {
    return getSettings();
  });

  ipcMain.handle(IPC_CHANNELS.SET_SETTINGS, (_, settings: Partial<AppSettings>) => {
    const updated = setSettings(settings);

    // Re-register hotkeys if they changed
    const mainWindow = getMainWindow();
    if (mainWindow) {
      setupHotkeys(updated, mainWindow);
    }

    return updated;
  });

  // Pattern handlers
  ipcMain.handle(IPC_CHANNELS.GET_PATTERNS, () => {
    return getPatterns();
  });

  ipcMain.handle(IPC_CHANNELS.SET_PATTERNS, (_, patterns) => {
    setPatterns(patterns);
    return getPatterns();
  });

  ipcMain.handle(IPC_CHANNELS.ADD_PATTERN, (_, pattern) => {
    return addPattern(pattern);
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_PATTERN, (_, id) => {
    return deletePattern(id);
  });

  // Pattern import/export handlers
  ipcMain.handle(IPC_CHANNELS.IMPORT_PATTERNS, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'ScreenshotGuard Patterns', extensions: ['sgpatterns', 'json'] },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, reason: 'canceled' };
    }

    try {
      const content = fs.readFileSync(result.filePaths[0], 'utf-8');
      return { success: true, data: JSON.parse(content), filePath: result.filePaths[0] };
    } catch (e) {
      return { success: false, reason: String(e) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_PATTERNS, async (_, data: string) => {
    const result = await dialog.showSaveDialog({
      defaultPath: `screenshotguard-patterns-${Date.now()}.sgpatterns`,
      filters: [
        { name: 'ScreenshotGuard Patterns', extensions: ['sgpatterns'] },
        { name: 'JSON', extensions: ['json'] },
      ],
    });

    if (result.canceled || !result.filePath) {
      return { success: false, reason: 'canceled' };
    }

    try {
      fs.writeFileSync(result.filePath, data, 'utf-8');
      return { success: true, filePath: result.filePath };
    } catch (e) {
      return { success: false, reason: String(e) };
    }
  });

  // File handlers
  ipcMain.handle(IPC_CHANNELS.SAVE_IMAGE, async (_, imageData: string, filePath?: string) => {
    const settings = getSettings();

    if (!filePath) {
      const result = await dialog.showSaveDialog({
        defaultPath: path.join(
          settings.defaultSaveLocation || app.getPath('pictures'),
          `screenshot-${Date.now()}.${settings.imageFormat}`
        ),
        filters: [
          { name: 'Images', extensions: ['png', 'jpg', 'webp'] },
        ],
      });

      if (result.canceled || !result.filePath) {
        return { success: false, reason: 'canceled' };
      }

      filePath = result.filePath;
    }

    try {
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(filePath, buffer);

      return { success: true, filePath };
    } catch (e) {
      return { success: false, reason: String(e) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.COPY_TO_CLIPBOARD, async (_, imageData: string) => {
    try {
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const image = nativeImage.createFromBuffer(buffer);
      clipboard.writeImage(image);
      return { success: true };
    } catch (e) {
      return { success: false, reason: String(e) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_SAVE_DIALOG, async () => {
    const settings = getSettings();
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      defaultPath: settings.defaultSaveLocation || app.getPath('pictures'),
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  // Recent captures
  ipcMain.handle(IPC_CHANNELS.GET_RECENT_CAPTURES, () => {
    return getRecentCaptures();
  });

  ipcMain.handle('captures:add', async (_, capture) => {
    const thumbnail = await createThumbnail(capture.imageData);
    return addRecentCapture({
      id: capture.id,
      thumbnailData: thumbnail,
      timestamp: capture.timestamp,
      hasRedactions: capture.hasRedactions || false,
      matchCount: capture.matchCount || 0,
    });
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_CAPTURE, (_, id: string) => {
    return deleteRecentCapture(id);
  });

  // Window controls
  ipcMain.on('window:minimize', () => {
    const mainWindow = getMainWindow();
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window:maximize', () => {
    const mainWindow = getMainWindow();
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on('window:close', () => {
    const mainWindow = getMainWindow();
    if (mainWindow) mainWindow.hide();
  });

  ipcMain.handle('window:is-maximized', () => {
    const mainWindow = getMainWindow();
    return mainWindow ? mainWindow.isMaximized() : false;
  });

  // App info
  ipcMain.handle(IPC_CHANNELS.GET_APP_VERSION, () => {
    return app.getVersion();
  });

  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    app.quit();
  });

  // Open external links
  ipcMain.on('open-external', (_, url: string) => {
    shell.openExternal(url);
  });

  // Onboarding handlers
  ipcMain.handle('onboarding:get-state', () => {
    return getOnboardingState();
  });

  ipcMain.handle('onboarding:complete', (_, bundle: string | null) => {
    return completeOnboarding(bundle);
  });

  ipcMain.handle('onboarding:reset', () => {
    return resetOnboarding();
  });

  // Share infrastructure handlers
  const shareManager = getShareManager();

  // Share to clipboard
  ipcMain.handle(SHARE_IPC_CHANNELS.SHARE_TO_CLIPBOARD, async (_, imageData: string) => {
    return await shareManager.shareToClipboard(imageData);
  });

  // Share to file
  ipcMain.handle(SHARE_IPC_CHANNELS.SHARE_TO_FILE, async (_, imageData: string, destination?: string, filename?: string) => {
    return await shareManager.shareToFile(imageData, destination, filename);
  });

  // Share to email
  ipcMain.handle(SHARE_IPC_CHANNELS.SHARE_TO_EMAIL, async (_, imageData: string, options: ShareToEmailOptions) => {
    return await shareManager.shareToEmail(imageData, options);
  });

  // Share to service (Google Drive, Dropbox, etc.)
  ipcMain.handle(SHARE_IPC_CHANNELS.SHARE_TO_SERVICE, async (_, imageData: string, serviceId: ShareServiceId, options: ShareOptions) => {
    return await shareManager.shareToService(imageData, serviceId, options);
  });

  // Get connected services
  ipcMain.handle(SHARE_IPC_CHANNELS.GET_CONNECTED_SERVICES, async () => {
    return await shareManager.getConnectedServices();
  });

  // Connect to a service (initiates OAuth flow)
  ipcMain.handle(SHARE_IPC_CHANNELS.CONNECT_SERVICE, async (_, serviceId: ShareServiceId) => {
    return await shareManager.connectService(serviceId);
  });

  // Disconnect from a service
  ipcMain.handle(SHARE_IPC_CHANNELS.DISCONNECT_SERVICE, async (_, serviceId: ShareServiceId) => {
    return await shareManager.disconnectService(serviceId);
  });

  // Handle OAuth callback
  ipcMain.handle(SHARE_IPC_CHANNELS.OAUTH_CALLBACK, async (_, serviceId: ShareServiceId, code: string) => {
    return await shareManager.handleOAuthCallback(serviceId, code);
  });

  // Google Drive integration handlers

  // Get stored Drive credentials
  ipcMain.handle(IPC_CHANNELS.DRIVE_GET_CREDENTIALS, () => {
    const creds = getDriveCredentials();
    // Don't return the secret to the renderer - just indicate if configured
    return creds ? { clientId: creds.clientId, hasSecret: true } : null;
  });

  // Set Drive credentials
  ipcMain.handle(IPC_CHANNELS.DRIVE_SET_CREDENTIALS, async (_, credentials: DriveCredentials) => {
    try {
      setDriveCredentials(credentials);
      // Initialize the OAuth client with new credentials
      initializeOAuthClient(credentials.clientId, credentials.clientSecret);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // Connect to Google Drive (start OAuth flow)
  ipcMain.handle(IPC_CHANNELS.DRIVE_CONNECT, async () => {
    try {
      const credentials = getDriveCredentials();
      if (!credentials) {
        return { success: false, error: 'No credentials configured. Please add your Google Cloud OAuth credentials first.' };
      }

      const tokens = await startOAuthFlow(credentials.clientId, credentials.clientSecret);
      return { success: true, tokens };
    } catch (error: any) {
      console.error('Drive connect error:', error);
      return { success: false, error: error.message || 'Failed to connect to Google Drive' };
    }
  });

  // Disconnect from Google Drive
  ipcMain.handle(IPC_CHANNELS.DRIVE_DISCONNECT, async () => {
    try {
      await driveDisconnect();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // Get Drive connection status
  ipcMain.handle(IPC_CHANNELS.DRIVE_GET_STATUS, async () => {
    try {
      // Try to initialize with stored credentials first
      initializeOAuthClient();
      return await getDriveConnectionStatus();
    } catch (error: any) {
      return { connected: false, error: error.message };
    }
  });

  // List folders in Drive
  ipcMain.handle(IPC_CHANNELS.DRIVE_LIST_FOLDERS, async (_, parentId?: string) => {
    try {
      const folders = await driveListFolders(parentId);
      return { success: true, folders };
    } catch (error: any) {
      return { success: false, error: error.message, folders: [] };
    }
  });

  // Create a folder in Drive
  ipcMain.handle(IPC_CHANNELS.DRIVE_CREATE_FOLDER, async (_, name: string, parentId?: string) => {
    try {
      const folder = await driveCreateFolder(name, parentId);
      return { success: true, folder };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // Upload image to Drive
  ipcMain.handle(IPC_CHANNELS.DRIVE_UPLOAD, async (_, imageData: string, options: DriveShareOptions) => {
    try {
      const fileName = options.fileName || `screenshot-${Date.now()}.png`;
      const result = await driveUploadImage(imageData, fileName, options.folderId);
      return result;
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // History handlers
  // Initialize history database on startup
  initHistoryDatabase();

  // Get captures with optional filtering
  ipcMain.handle(IPC_CHANNELS.HISTORY_GET_CAPTURES, (_, filter?: HistoryFilter) => {
    return getCaptures(filter);
  });

  // Get single capture by ID
  ipcMain.handle(IPC_CHANNELS.HISTORY_GET_CAPTURE, (_, id: string) => {
    return getCaptureById(id);
  });

  // Add a new capture to history
  ipcMain.handle(IPC_CHANNELS.HISTORY_ADD_CAPTURE, (_, capture: Omit<HistoryCapture, 'createdAt'>) => {
    return addHistoryCapture(capture);
  });

  // Update a capture
  ipcMain.handle(IPC_CHANNELS.HISTORY_UPDATE_CAPTURE, (_, id: string, updates: Partial<HistoryCapture>) => {
    return updateCapture(id, updates);
  });

  // Delete a single capture
  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE_CAPTURE, (_, id: string, deleteFile: boolean = false) => {
    return deleteHistoryCapture(id, deleteFile);
  });

  // Delete multiple captures
  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE_CAPTURES, (_, ids: string[], deleteFiles: boolean = false) => {
    return deleteCaptures(ids, deleteFiles);
  });

  // Toggle favorite status
  ipcMain.handle(IPC_CHANNELS.HISTORY_TOGGLE_FAVORITE, (_, id: string) => {
    return toggleFavorite(id);
  });

  // Add share record
  ipcMain.handle(IPC_CHANNELS.HISTORY_ADD_SHARE, (_, id: string, platform: string) => {
    return addShareRecord(id, platform);
  });

  // Get history statistics
  ipcMain.handle(IPC_CHANNELS.HISTORY_GET_STATS, () => {
    return getHistoryStats();
  });

  // Get captures grouped by date
  ipcMain.handle(IPC_CHANNELS.HISTORY_GET_GROUPED, () => {
    return getCapturesGroupedByDate();
  });

  // Clear all history
  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, (_, deleteFiles: boolean = false) => {
    clearHistory(deleteFiles);
    return { success: true };
  });

  // Read image file from filesystem
  ipcMain.handle(IPC_CHANNELS.HISTORY_READ_IMAGE, async (_, filepath: string) => {
    try {
      if (!fs.existsSync(filepath)) {
        return { success: false, error: 'File not found' };
      }
      const buffer = fs.readFileSync(filepath);
      const ext = path.extname(filepath).toLowerCase();
      const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
        : ext === '.webp' ? 'image/webp'
        : 'image/png';
      const base64 = `data:${mimeType};base64,${buffer.toString('base64')}`;
      return { success: true, imageData: base64 };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // AI Assistant handlers (100% local - Ollama or rule-based fallback)
  ipcMain.handle(AI_IPC_CHANNELS.AI_QUERY, async (_, query: string, currentView: string) => {
    try {
      return await queryAssistant(query, currentView);
    } catch (error: any) {
      console.error('AI query error:', error);
      return {
        content: 'Sorry, I encountered an error processing your request. Please try again.',
        source: 'fallback' as const,
      };
    }
  });

  ipcMain.handle(AI_IPC_CHANNELS.AI_CHECK_OLLAMA, async () => {
    try {
      return await checkOllamaStatus();
    } catch (error: any) {
      console.error('Ollama status check error:', error);
      return { available: false, error: error.message };
    }
  });

  ipcMain.handle('ai:greeting', () => {
    return getGreeting();
  });

  // AI Status (includes both local and cloud)
  ipcMain.handle('ai:status', async () => {
    try {
      return await getAIStatus();
    } catch (error: any) {
      console.error('AI status error:', error);
      return {
        ollama: { available: false, error: error.message },
        cloud: { enabled: false, configured: false },
        preference: 'local-only',
      };
    }
  });

  // Cloud AI handlers (BYOK - Bring Your Own Key)
  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_GET_CONFIG, () => {
    return getCloudAISettings();
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_SET_CONFIG, (_, settings: Partial<CloudAISettings>) => {
    return setCloudAISettings(settings);
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_VALIDATE_KEY, async (_, provider: CloudAIProvider, apiKey: string, endpoint?: string) => {
    try {
      return await validateApiKey(provider, apiKey, endpoint);
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_GET_MODELS, (_, provider: CloudAIProvider) => {
    return getAvailableModels(provider);
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_STORE_KEY, (_, provider: CloudAIProvider, apiKey: string) => {
    return storeApiKey(provider, apiKey);
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_DELETE_KEY, (_, provider: CloudAIProvider) => {
    return deleteApiKey(provider);
  });

  ipcMain.handle(CLOUD_AI_IPC_CHANNELS.CLOUD_AI_HAS_KEY, (_, provider: CloudAIProvider) => {
    return hasApiKey(provider);
  });

  ipcMain.handle('cloud-ai:get-azure-config', () => {
    return getAzureConfig();
  });

  ipcMain.handle('cloud-ai:set-azure-config', (_, endpoint: string, deploymentName: string) => {
    setAzureConfig(endpoint, deploymentName);
  });

  // Email sharing handlers (EML-based approach with auto-attachment)
  ipcMain.handle(IPC_CHANNELS.EMAIL_OPEN_MAIL_CLIENT, async (_, options: EmailOptions) => {
    return await openDefaultMailClient(options);
  });

  ipcMain.handle(IPC_CHANNELS.EMAIL_CREATE_WITH_ATTACHMENT, async (_, imageData: string, options: EmailOptions) => {
    return await createAndOpenEml(imageData, options);
  });

  ipcMain.handle(IPC_CHANNELS.EMAIL_SAVE_TO_TEMP, async (_, imageData: string, filename?: string) => {
    return await saveImageToTemp(imageData, filename);
  });

  ipcMain.handle(IPC_CHANNELS.EMAIL_REVEAL_IN_FOLDER, async (_, filePath: string) => {
    await revealInFolder(filePath);
    return { success: true };
  });

  // Slack integration handlers

  // Connect to Slack (start OAuth flow)
  ipcMain.handle(IPC_CHANNELS.SLACK_CONNECT, async (_, clientId: string, clientSecret: string) => {
    try {
      const result = await startSlackOAuth(clientId, clientSecret);
      if (result.ok && result.access_token) {
        return { success: true };
      }
      return { success: false, error: result.error || 'Failed to connect' };
    } catch (error: any) {
      console.error('Slack connect error:', error);
      return { success: false, error: error.message || 'Failed to connect to Slack' };
    }
  });

  // Disconnect from Slack
  ipcMain.handle(IPC_CHANNELS.SLACK_DISCONNECT, async () => {
    try {
      await disconnectSlack();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // Get Slack connection status
  ipcMain.handle(IPC_CHANNELS.SLACK_GET_STATUS, async () => {
    try {
      return await getSlackConnectionStatus();
    } catch (error: any) {
      return { connected: false, error: error.message };
    }
  });

  // Get available Slack channels
  ipcMain.handle(IPC_CHANNELS.SLACK_GET_CHANNELS, async () => {
    try {
      const channels = await getSlackChannels();
      return channels;
    } catch (error: any) {
      console.error('Failed to get Slack channels:', error);
      return [];
    }
  });

  // Get recent Slack channels
  ipcMain.handle(IPC_CHANNELS.SLACK_GET_RECENT_CHANNELS, () => {
    return getRecentSlackChannels();
  });

  // Upload to Slack
  ipcMain.handle(IPC_CHANNELS.SLACK_UPLOAD, async (_, imageData: string, options: SlackShareOptions) => {
    try {
      const result = await uploadToSlack(imageData, options);
      return result;
    } catch (error: any) {
      console.error('Slack upload error:', error);
      return { success: false, error: error.message || 'Upload failed' };
    }
  });

  // Get Slack config (for UI to know if configured)
  ipcMain.handle(IPC_CHANNELS.SLACK_GET_CONFIG, () => {
    const config = getSlackConfig();
    return config ? { clientId: config.clientId, hasToken: !!config.accessToken } : null;
  });

  // Setup Jira IPC handlers
  setupJiraIpcHandlers();

  // License management handlers
  // Get license info for display
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_GET_INFO, async () => {
    return getLicenseForDisplay();
  });

  // Validate current license
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_VALIDATE, async () => {
    return getLicenseInfo();
  });

  // Activate license with a key
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_ACTIVATE, async (_, key: string) => {
    return activateLicenseKey(key);
  });

  // Deactivate current license
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_DEACTIVATE, async () => {
    deactivateLicense();
    return { success: true };
  });

  // Load license from file dialog
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_LOAD_FILE, async () => {
    return activateLicenseFromDialog();
  });

  // Trial management handlers
  // Get trial status
  ipcMain.handle(LICENSE_IPC_CHANNELS.TRIAL_GET_STATUS, () => {
    return getTrialStatus();
  });

  // Increment redaction usage (called after each redaction)
  ipcMain.handle(LICENSE_IPC_CHANNELS.TRIAL_INCREMENT_USAGE, () => {
    return incrementRedactionCount();
  });

  // Get nag level for trial notifications
  ipcMain.handle('license:get-nag-level', () => {
    return getNagLevel();
  });

  // Feature gate handlers
  // Check if a feature can be used
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_CAN_USE_FEATURE, async (_, feature: LicenseFeature) => {
    return canUseFeature(feature);
  });

  // Get all available features
  ipcMain.handle(LICENSE_IPC_CHANNELS.LICENSE_GET_FEATURES, async () => {
    return getAvailableFeatures();
  });

  // Check if redaction is allowed (license + trial check)
  ipcMain.handle('license:can-redact', async () => {
    return canPerformRedaction();
  });

  // Cleanup temp files on app start (files older than 24 hours)
  cleanupTempFiles();
}
