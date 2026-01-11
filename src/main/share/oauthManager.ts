import { BrowserWindow, session } from 'electron';
import * as keytar from 'keytar';
import Store from 'electron-store';
import {
  ShareServiceId,
  OAuthToken,
  ShareResult,
  SHARE_SERVICES,
} from '../../shared/shareTypes';

const SERVICE_NAME = 'ScreenshotGuard';
const OAUTH_REDIRECT_URI = 'screenshotguard://oauth/callback';

// Store for non-sensitive OAuth metadata
interface OAuthMetadata {
  lastUsed: Record<string, number>;
  expiresAt: Record<string, number>;
}

// Lazy-initialized store
let _metadataStore: Store<OAuthMetadata> | null = null;

function getMetadataStore(): Store<OAuthMetadata> {
  if (!_metadataStore) {
    _metadataStore = new Store<OAuthMetadata>({
      name: 'oauth-metadata',
      defaults: {
        lastUsed: {},
        expiresAt: {},
      },
    });
  }
  return _metadataStore;
}

// Client IDs and secrets - in production these should be in environment variables
// These are placeholders - users need to register their own OAuth apps
const CLIENT_CREDENTIALS: Record<ShareServiceId, { clientId: string; clientSecret: string }> = {
  google_drive: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  },
  dropbox: {
    clientId: process.env.DROPBOX_CLIENT_ID || '',
    clientSecret: process.env.DROPBOX_CLIENT_SECRET || '',
  },
  onedrive: {
    clientId: process.env.ONEDRIVE_CLIENT_ID || '',
    clientSecret: process.env.ONEDRIVE_CLIENT_SECRET || '',
  },
  slack: {
    clientId: process.env.SLACK_CLIENT_ID || '',
    clientSecret: process.env.SLACK_CLIENT_SECRET || '',
  },
  discord: {
    clientId: process.env.DISCORD_CLIENT_ID || '',
    clientSecret: process.env.DISCORD_CLIENT_SECRET || '',
  },
  imgur: {
    clientId: process.env.IMGUR_CLIENT_ID || '',
    clientSecret: process.env.IMGUR_CLIENT_SECRET || '',
  },
};

export class OAuthManager {
  private pendingAuth: Map<ShareServiceId, { resolve: (value: ShareResult) => void; reject: (error: Error) => void }> = new Map();
  private authWindow: BrowserWindow | null = null;

  /**
   * Store encrypted token using OS keychain
   */
  async storeToken(serviceId: ShareServiceId, token: OAuthToken): Promise<void> {
    const tokenData = JSON.stringify(token);
    await keytar.setPassword(SERVICE_NAME, serviceId, tokenData);

    // Store expiry metadata separately (not sensitive)
    if (token.expiresAt) {
      const expiresAt = getMetadataStore().get('expiresAt', {});
      expiresAt[serviceId] = token.expiresAt;
      getMetadataStore().set('expiresAt', expiresAt);
    }
  }

  /**
   * Retrieve token from OS keychain
   */
  async getToken(serviceId: ShareServiceId): Promise<OAuthToken | null> {
    try {
      const tokenData = await keytar.getPassword(SERVICE_NAME, serviceId);
      if (!tokenData) return null;
      return JSON.parse(tokenData) as OAuthToken;
    } catch {
      return null;
    }
  }

  /**
   * Delete token from keychain
   */
  async deleteToken(serviceId: ShareServiceId): Promise<boolean> {
    try {
      await keytar.deletePassword(SERVICE_NAME, serviceId);

      // Clear metadata
      const expiresAt = getMetadataStore().get('expiresAt', {});
      delete expiresAt[serviceId];
      getMetadataStore().set('expiresAt', expiresAt);

      const lastUsed = getMetadataStore().get('lastUsed', {});
      delete lastUsed[serviceId];
      getMetadataStore().set('lastUsed', lastUsed);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get last used timestamp for a service
   */
  async getLastUsed(serviceId: ShareServiceId): Promise<Date | null> {
    const lastUsed = getMetadataStore().get('lastUsed', {});
    const timestamp = lastUsed[serviceId];
    return timestamp ? new Date(timestamp) : null;
  }

  /**
   * Update last used timestamp
   */
  async updateLastUsed(serviceId: ShareServiceId): Promise<void> {
    const lastUsed = getMetadataStore().get('lastUsed', {});
    lastUsed[serviceId] = Date.now();
    getMetadataStore().set('lastUsed', lastUsed);
  }

  /**
   * Initiate OAuth flow - returns auth URL to open
   */
  initiateOAuth(serviceId: ShareServiceId): { authUrl: string } | { error: string } {
    const serviceConfig = SHARE_SERVICES[serviceId];
    const credentials = CLIENT_CREDENTIALS[serviceId];

    if (!serviceConfig) {
      return { error: `Unknown service: ${serviceId}` };
    }

    if (!credentials.clientId) {
      return { error: `No client ID configured for ${serviceConfig.name}. Please set up OAuth credentials.` };
    }

    // Build OAuth URL
    const params = new URLSearchParams({
      client_id: credentials.clientId,
      redirect_uri: OAUTH_REDIRECT_URI,
      response_type: 'code',
      scope: serviceConfig.scopes.join(' '),
      state: serviceId, // Use service ID as state for routing
    });

    // Service-specific parameters
    if (serviceId === 'google_drive') {
      params.set('access_type', 'offline');
      params.set('prompt', 'consent');
    } else if (serviceId === 'dropbox') {
      params.set('token_access_type', 'offline');
    }

    const authUrl = `${serviceConfig.authUrl}?${params.toString()}`;
    return { authUrl };
  }

  /**
   * Open OAuth window for authentication
   */
  async openAuthWindow(serviceId: ShareServiceId): Promise<ShareResult> {
    return new Promise((resolve, reject) => {
      const authResult = this.initiateOAuth(serviceId);

      if ('error' in authResult) {
        resolve({ success: false, error: authResult.error });
        return;
      }

      // Store pending auth promise
      this.pendingAuth.set(serviceId, { resolve, reject });

      // Create auth window
      this.authWindow = new BrowserWindow({
        width: 600,
        height: 700,
        show: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
        title: `Connect to ${SHARE_SERVICES[serviceId].name}`,
      });

      // Clear existing cookies for fresh auth
      session.defaultSession.clearStorageData({
        storages: ['cookies'],
      });

      // Load auth URL
      this.authWindow.loadURL(authResult.authUrl);

      // Handle redirect to capture auth code
      this.authWindow.webContents.on('will-redirect', async (event, url) => {
        if (url.startsWith(OAUTH_REDIRECT_URI)) {
          event.preventDefault();
          const urlObj = new URL(url);
          const code = urlObj.searchParams.get('code');
          const error = urlObj.searchParams.get('error');
          const state = urlObj.searchParams.get('state') as ShareServiceId;

          this.authWindow?.close();
          this.authWindow = null;

          if (error) {
            resolve({ success: false, error: `OAuth error: ${error}` });
          } else if (code) {
            const result = await this.handleCallback(state || serviceId, code);
            resolve(result);
          } else {
            resolve({ success: false, error: 'No authorization code received' });
          }

          this.pendingAuth.delete(serviceId);
        }
      });

      // Handle window close
      this.authWindow.on('closed', () => {
        this.authWindow = null;
        if (this.pendingAuth.has(serviceId)) {
          resolve({ success: false, error: 'Authentication cancelled' });
          this.pendingAuth.delete(serviceId);
        }
      });
    });
  }

  /**
   * Handle OAuth callback - exchange code for tokens
   */
  async handleCallback(serviceId: ShareServiceId, code: string): Promise<ShareResult> {
    const serviceConfig = SHARE_SERVICES[serviceId];
    const credentials = CLIENT_CREDENTIALS[serviceId];

    if (!serviceConfig || !credentials.clientId) {
      return { success: false, error: 'Invalid service configuration' };
    }

    try {
      const params = new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: OAUTH_REDIRECT_URI,
      });

      const response = await fetch(serviceConfig.tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Token exchange failed: ${error}` };
      }

      const data = await response.json() as Record<string, any>;

      const token: OAuthToken = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
        tokenType: data.token_type || 'Bearer',
        scope: data.scope,
      };

      await this.storeToken(serviceId, token);
      await this.updateLastUsed(serviceId);

      return { success: true, serviceId };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Refresh an expired token
   */
  async refreshToken(serviceId: ShareServiceId): Promise<boolean> {
    const token = await this.getToken(serviceId);
    if (!token?.refreshToken) {
      return false;
    }

    const serviceConfig = SHARE_SERVICES[serviceId];
    const credentials = CLIENT_CREDENTIALS[serviceId];

    if (!serviceConfig || !credentials.clientId) {
      return false;
    }

    try {
      const params = new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: token.refreshToken,
        grant_type: 'refresh_token',
      });

      const response = await fetch(serviceConfig.tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json() as Record<string, any>;

      const newToken: OAuthToken = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || token.refreshToken, // Some services don't return new refresh token
        expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
        tokenType: data.token_type || 'Bearer',
        scope: data.scope,
      };

      await this.storeToken(serviceId, newToken);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Revoke token and disconnect service
   */
  async revokeToken(serviceId: ShareServiceId): Promise<ShareResult> {
    const token = await this.getToken(serviceId);

    if (token) {
      // Attempt to revoke token on provider side
      try {
        switch (serviceId) {
          case 'google_drive':
            await fetch(`https://oauth2.googleapis.com/revoke?token=${token.accessToken}`, {
              method: 'POST',
            });
            break;
          case 'dropbox':
            await fetch('https://api.dropboxapi.com/2/auth/token/revoke', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token.accessToken}`,
              },
            });
            break;
          // Other services may not have revoke endpoints
        }
      } catch {
        // Ignore revocation errors - still delete local token
      }
    }

    // Delete local token
    const deleted = await this.deleteToken(serviceId);
    return { success: deleted };
  }

  /**
   * Check if a service has valid credentials configured
   */
  hasCredentials(serviceId: ShareServiceId): boolean {
    const credentials = CLIENT_CREDENTIALS[serviceId];
    return !!(credentials?.clientId && credentials?.clientSecret);
  }

  /**
   * Get list of services with credentials configured
   */
  getConfiguredServices(): ShareServiceId[] {
    return Object.entries(CLIENT_CREDENTIALS)
      .filter(([_, creds]) => creds.clientId && creds.clientSecret)
      .map(([id]) => id as ShareServiceId);
  }
}
