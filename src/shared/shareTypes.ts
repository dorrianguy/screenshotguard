// Share service types

export interface ShareService {
  id: string;
  name: string;
  icon: string;
  connected: boolean;
  lastUsed?: Date;
  tokenExpiry?: Date;
}

export type ShareServiceId =
  | 'google_drive'
  | 'dropbox'
  | 'onedrive'
  | 'slack'
  | 'discord'
  | 'imgur';

export interface ShareServiceConfig {
  id: ShareServiceId;
  name: string;
  icon: string;
  authUrl: string;
  tokenUrl: string;
  clientId: string;
  scopes: string[];
  supportsDirectUpload: boolean;
}

export interface OAuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType: string;
  scope?: string;
}

export interface ShareOptions {
  filename?: string;
  folder?: string;
  makePublic?: boolean;
  message?: string;
  channel?: string;
}

export interface ShareResult {
  success: boolean;
  url?: string;
  error?: string;
  serviceId?: string;
}

export interface ShareToEmailOptions {
  to?: string;
  subject?: string;
  body?: string;
}

// IPC Channel names for share operations
export const SHARE_IPC_CHANNELS = {
  // Share operations
  SHARE_TO_CLIPBOARD: 'share:clipboard',
  SHARE_TO_FILE: 'share:file',
  SHARE_TO_SERVICE: 'share:service',
  SHARE_TO_EMAIL: 'share:email',

  // Service management
  GET_CONNECTED_SERVICES: 'share:get-services',
  CONNECT_SERVICE: 'share:connect',
  DISCONNECT_SERVICE: 'share:disconnect',
  REFRESH_SERVICE_TOKEN: 'share:refresh-token',

  // OAuth callbacks
  OAUTH_CALLBACK: 'share:oauth-callback',
} as const;

// Service configurations (client IDs should be replaced with actual values)
export const SHARE_SERVICES: Record<ShareServiceId, Omit<ShareServiceConfig, 'clientId'>> = {
  google_drive: {
    id: 'google_drive',
    name: 'Google Drive',
    icon: 'google-drive',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/drive.file'],
    supportsDirectUpload: true,
  },
  dropbox: {
    id: 'dropbox',
    name: 'Dropbox',
    icon: 'dropbox',
    authUrl: 'https://www.dropbox.com/oauth2/authorize',
    tokenUrl: 'https://api.dropboxapi.com/oauth2/token',
    scopes: ['files.content.write', 'sharing.write'],
    supportsDirectUpload: true,
  },
  onedrive: {
    id: 'onedrive',
    name: 'OneDrive',
    icon: 'onedrive',
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: ['files.readwrite', 'offline_access'],
    supportsDirectUpload: true,
  },
  slack: {
    id: 'slack',
    name: 'Slack',
    icon: 'slack',
    authUrl: 'https://slack.com/oauth/v2/authorize',
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    scopes: ['files:write', 'channels:read'],
    supportsDirectUpload: true,
  },
  discord: {
    id: 'discord',
    name: 'Discord',
    icon: 'discord',
    authUrl: 'https://discord.com/api/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    scopes: ['webhook.incoming'],
    supportsDirectUpload: false,
  },
  imgur: {
    id: 'imgur',
    name: 'Imgur',
    icon: 'imgur',
    authUrl: 'https://api.imgur.com/oauth2/authorize',
    tokenUrl: 'https://api.imgur.com/oauth2/token',
    scopes: [],
    supportsDirectUpload: true,
  },
};

// Service icons as SVG paths for consistent rendering
export const SERVICE_ICONS: Record<string, string> = {
  'google-drive': 'M7.71 3.5L1.15 15l3.43 6h13.7l3.42-6L15.29 3.5H7.71zm.79 1.5h5l5.14 9H3.36l5.14-9zm-2 11l-1.71 3h10.42l-1.71-3H6.5z',
  'dropbox': 'M6 2L0 6l6 4-6 4 6 4 6-4-6-4 6-4-6-4zm12 0l-6 4 6 4-6 4 6 4 6-4-6-4 6-4-6-4zm-6 9l-6 4v2l6 4 6-4v-2l-6-4z',
  'onedrive': 'M12 4C8.22 4 5.15 6.84 4.71 10.51 2.03 11.26 0 13.76 0 16.75 0 20.2 2.8 23 6.25 23h10.5c3.04 0 5.5-2.46 5.5-5.5 0-2.87-2.19-5.22-5-5.48C16.5 8.36 14.42 4 12 4z',
  'slack': 'M6 15a2 2 0 01-2 2 2 2 0 01-2-2 2 2 0 012-2h2v2zm1 0a2 2 0 012-2 2 2 0 012 2v5a2 2 0 01-2 2 2 2 0 01-2-2v-5zm2-8a2 2 0 01-2-2 2 2 0 012-2 2 2 0 012 2v2H9zm0 1a2 2 0 012 2 2 2 0 01-2 2H4a2 2 0 01-2-2 2 2 0 012-2h5zm8 2a2 2 0 012-2 2 2 0 012 2 2 2 0 01-2 2h-2v-2zm-1 0a2 2 0 01-2 2 2 2 0 01-2-2V5a2 2 0 012-2 2 2 0 012 2v5zm-2 8a2 2 0 012 2 2 2 0 01-2 2 2 2 0 01-2-2v-2h2zm0-1a2 2 0 01-2-2 2 2 0 012-2h5a2 2 0 012 2 2 2 0 01-2 2h-5z',
  'discord': 'M20.317 4.369a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.249a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.249.077.077 0 00-.079-.037 19.736 19.736 0 00-4.885 1.515.069.069 0 00-.032.027C.533 9.045-.319 13.579.099 18.057a.082.082 0 00.031.056 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.027c.462-.63.874-1.295 1.226-1.995a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 01.078-.01c3.927 1.793 8.18 1.793 12.061 0a.074.074 0 01.079.009c.12.099.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.994a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028z',
  'imgur': 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h2v-6h-2v6zm0-8h2V7h-2v2z',
  'clipboard': 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
  'save': 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
  'email': 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
};
