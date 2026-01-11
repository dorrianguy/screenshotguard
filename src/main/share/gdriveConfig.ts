/**
 * Google Drive OAuth 2.0 Configuration
 *
 * Setup Instructions:
 * 1. Go to Google Cloud Console: https://console.cloud.google.com/
 * 2. Create a new project or select existing
 * 3. Enable Google Drive API: APIs & Services > Library > Search "Google Drive API" > Enable
 * 4. Create OAuth credentials: APIs & Services > Credentials > Create Credentials > OAuth client ID
 * 5. Select "Desktop app" as application type
 * 6. Download the credentials JSON or copy Client ID and Client Secret
 * 7. Add to settings in ScreenshotGuard
 */

export interface DriveConfig {
  clientId: string;
  clientSecret: string;
  scopes: readonly string[];
  redirectUri: string;
}

export interface DriveTokens {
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

// Default configuration
export const DEFAULT_DRIVE_CONFIG: Omit<DriveConfig, 'clientId' | 'clientSecret'> = {
  scopes: [
    'https://www.googleapis.com/auth/drive.file', // Access files created by this app
    'https://www.googleapis.com/auth/userinfo.email', // Get user email for display
  ],
  redirectUri: 'http://localhost:8089/oauth2callback',
};

// OAuth local server port
export const OAUTH_PORT = 8089;

// Default folder name for ScreenshotGuard uploads
export const DEFAULT_FOLDER_NAME = 'ScreenshotGuard';

// Keytar service name for secure credential storage
export const KEYTAR_SERVICE = 'com.screenshotguard.gdrive';
export const KEYTAR_ACCOUNT_TOKEN = 'tokens';
export const KEYTAR_ACCOUNT_CREDENTIALS = 'credentials';
