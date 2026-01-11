import { clipboard, nativeImage, shell, dialog, app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { OAuthManager } from './oauthManager';
import {
  ShareService,
  ShareServiceId,
  ShareOptions,
  ShareResult,
  ShareToEmailOptions,
  SHARE_SERVICES,
} from '../../shared/shareTypes';

export class ShareManager {
  private oauthManager: OAuthManager;

  constructor() {
    this.oauthManager = new OAuthManager();
  }

  /**
   * Copy image to system clipboard
   */
  async shareToClipboard(imageData: string): Promise<ShareResult> {
    try {
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const image = nativeImage.createFromBuffer(buffer);

      if (image.isEmpty()) {
        return { success: false, error: 'Failed to create image from data' };
      }

      clipboard.writeImage(image);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Save image to file system
   */
  async shareToFile(
    imageData: string,
    destination?: string,
    filename?: string
  ): Promise<ShareResult> {
    try {
      let filePath = destination;

      if (!filePath) {
        const defaultName = filename || `screenshot-${Date.now()}.png`;
        const result = await dialog.showSaveDialog({
          defaultPath: path.join(app.getPath('pictures'), defaultName),
          filters: [{ name: 'Images', extensions: ['png', 'jpg', 'webp'] }],
        });

        if (result.canceled || !result.filePath) {
          return { success: false, error: 'Save cancelled' };
        }

        filePath = result.filePath;
      }

      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(filePath, buffer);

      return { success: true, url: filePath };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Share image via email (opens default mail client)
   */
  async shareToEmail(
    imageData: string,
    options: ShareToEmailOptions = {}
  ): Promise<ShareResult> {
    try {
      // First, save the image to a temporary file
      const tempDir = app.getPath('temp');
      const tempFile = path.join(tempDir, `screenshotguard-${Date.now()}.png`);
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(tempFile, buffer);

      // Build mailto URL
      const params = new URLSearchParams();
      if (options.subject) params.set('subject', options.subject);
      if (options.body) params.set('body', options.body);

      // Note: mailto doesn't support attachments directly
      // The user will need to attach the file manually
      const mailtoUrl = `mailto:${options.to || ''}?${params.toString()}`;

      // Open the default mail client
      await shell.openExternal(mailtoUrl);

      // Open file explorer to the temp file so user can attach it
      shell.showItemInFolder(tempFile);

      return {
        success: true,
        url: tempFile,
      };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Share image to a connected service (Google Drive, Dropbox, etc.)
   */
  async shareToService(
    imageData: string,
    serviceId: ShareServiceId,
    options: ShareOptions = {}
  ): Promise<ShareResult> {
    const serviceConfig = SHARE_SERVICES[serviceId];
    if (!serviceConfig) {
      return { success: false, error: `Unknown service: ${serviceId}` };
    }

    const token = await this.oauthManager.getToken(serviceId);
    if (!token) {
      return { success: false, error: 'Service not connected. Please connect first.' };
    }

    try {
      // Refresh token if expired
      if (token.expiresAt && token.expiresAt < Date.now()) {
        const refreshed = await this.oauthManager.refreshToken(serviceId);
        if (!refreshed) {
          return { success: false, error: 'Token expired and refresh failed. Please reconnect.' };
        }
      }

      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const filename = options.filename || `screenshot-${Date.now()}.png`;

      // Route to appropriate service uploader
      switch (serviceId) {
        case 'google_drive':
          return await this.uploadToGoogleDrive(buffer, filename, options, token.accessToken);
        case 'dropbox':
          return await this.uploadToDropbox(buffer, filename, options, token.accessToken);
        case 'onedrive':
          return await this.uploadToOneDrive(buffer, filename, options, token.accessToken);
        case 'slack':
          return await this.uploadToSlack(buffer, filename, options, token.accessToken);
        case 'imgur':
          return await this.uploadToImgur(buffer, filename, options, token.accessToken);
        default:
          return { success: false, error: `Upload not implemented for ${serviceId}` };
      }
    } catch (error) {
      return { success: false, error: String(error), serviceId };
    }
  }

  /**
   * Get list of connected services with their status
   */
  async getConnectedServices(): Promise<ShareService[]> {
    const services: ShareService[] = [];

    for (const [id, config] of Object.entries(SHARE_SERVICES)) {
      const token = await this.oauthManager.getToken(id as ShareServiceId);
      const lastUsed = await this.oauthManager.getLastUsed(id as ShareServiceId);

      services.push({
        id,
        name: config.name,
        icon: config.icon,
        connected: !!token,
        lastUsed: lastUsed || undefined,
        tokenExpiry: token?.expiresAt ? new Date(token.expiresAt) : undefined,
      });
    }

    return services;
  }

  /**
   * Initiate OAuth flow for a service
   */
  async connectService(serviceId: ShareServiceId): Promise<{ authUrl: string } | { error: string }> {
    return this.oauthManager.initiateOAuth(serviceId);
  }

  /**
   * Handle OAuth callback
   */
  async handleOAuthCallback(
    serviceId: ShareServiceId,
    code: string
  ): Promise<ShareResult> {
    return this.oauthManager.handleCallback(serviceId, code);
  }

  /**
   * Disconnect a service
   */
  async disconnectService(serviceId: ShareServiceId): Promise<ShareResult> {
    return this.oauthManager.revokeToken(serviceId);
  }

  // Service-specific upload implementations

  private async uploadToGoogleDrive(
    buffer: Buffer,
    filename: string,
    options: ShareOptions,
    accessToken: string
  ): Promise<ShareResult> {
    const metadata = {
      name: filename,
      mimeType: 'image/png',
      parents: options.folder ? [options.folder] : undefined,
    };

    // Create multipart form data
    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const body =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: image/png\r\n' +
      'Content-Transfer-Encoding: base64\r\n\r\n' +
      buffer.toString('base64') +
      closeDelimiter;

    const response = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Google Drive upload failed: ${error}`, serviceId: 'google_drive' };
    }

    const data = await response.json() as Record<string, any>;

    // Make file public if requested
    if (options.makePublic) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${data.id}/permissions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      });
    }

    await this.oauthManager.updateLastUsed('google_drive');

    return {
      success: true,
      url: `https://drive.google.com/file/d/${data.id}/view`,
      serviceId: 'google_drive',
    };
  }

  private async uploadToDropbox(
    buffer: Buffer,
    filename: string,
    options: ShareOptions,
    accessToken: string
  ): Promise<ShareResult> {
    const path = `/${options.folder || ''}/${filename}`.replace(/\/+/g, '/');

    const response = await fetch('https://content.dropboxapi.com/2/files/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify({
          path,
          mode: 'add',
          autorename: true,
        }),
      },
      body: buffer,
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Dropbox upload failed: ${error}`, serviceId: 'dropbox' };
    }

    const data = await response.json() as Record<string, any>;

    // Create shared link if requested
    let shareUrl = data.path_display;
    if (options.makePublic) {
      const shareResponse = await fetch(
        'https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            path: data.path_display,
          }),
        }
      );

      if (shareResponse.ok) {
        const shareData = await shareResponse.json() as Record<string, any>;
        shareUrl = shareData.url;
      }
    }

    await this.oauthManager.updateLastUsed('dropbox');

    return {
      success: true,
      url: shareUrl,
      serviceId: 'dropbox',
    };
  }

  private async uploadToOneDrive(
    buffer: Buffer,
    filename: string,
    options: ShareOptions,
    accessToken: string
  ): Promise<ShareResult> {
    const folderPath = options.folder || 'ScreenshotGuard';
    const uploadPath = `/me/drive/root:/${folderPath}/${filename}:/content`;

    const response = await fetch(`https://graph.microsoft.com/v1.0${uploadPath}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'image/png',
      },
      body: buffer,
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `OneDrive upload failed: ${error}`, serviceId: 'onedrive' };
    }

    const data = await response.json() as Record<string, any>;

    // Create share link if requested
    let shareUrl = data.webUrl;
    if (options.makePublic) {
      const shareResponse = await fetch(
        `https://graph.microsoft.com/v1.0/me/drive/items/${data.id}/createLink`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'view',
            scope: 'anonymous',
          }),
        }
      );

      if (shareResponse.ok) {
        const shareData = await shareResponse.json() as Record<string, any>;
        shareUrl = shareData.link.webUrl;
      }
    }

    await this.oauthManager.updateLastUsed('onedrive');

    return {
      success: true,
      url: shareUrl,
      serviceId: 'onedrive',
    };
  }

  private async uploadToSlack(
    buffer: Buffer,
    filename: string,
    options: ShareOptions,
    accessToken: string
  ): Promise<ShareResult> {
    const formData = new FormData();
    const blob = new Blob([buffer], { type: 'image/png' });
    formData.append('file', blob, filename);
    if (options.channel) {
      formData.append('channels', options.channel);
    }
    if (options.message) {
      formData.append('initial_comment', options.message);
    }

    const response = await fetch('https://slack.com/api/files.upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Slack upload failed: ${error}`, serviceId: 'slack' };
    }

    const data = await response.json() as Record<string, any>;
    if (!data.ok) {
      return { success: false, error: data.error || 'Slack upload failed', serviceId: 'slack' };
    }

    await this.oauthManager.updateLastUsed('slack');

    return {
      success: true,
      url: data.file?.permalink,
      serviceId: 'slack',
    };
  }

  private async uploadToImgur(
    buffer: Buffer,
    _filename: string,
    _options: ShareOptions,
    accessToken: string
  ): Promise<ShareResult> {
    const formData = new FormData();
    formData.append('image', buffer.toString('base64'));
    formData.append('type', 'base64');

    const response = await fetch('https://api.imgur.com/3/image', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Imgur upload failed: ${error}`, serviceId: 'imgur' };
    }

    const data = await response.json() as Record<string, any>;
    if (!data.success) {
      return { success: false, error: data.data?.error || 'Imgur upload failed', serviceId: 'imgur' };
    }

    await this.oauthManager.updateLastUsed('imgur');

    return {
      success: true,
      url: data.data.link,
      serviceId: 'imgur',
    };
  }
}

// Singleton instance
let shareManagerInstance: ShareManager | null = null;

export function getShareManager(): ShareManager {
  if (!shareManagerInstance) {
    shareManagerInstance = new ShareManager();
  }
  return shareManagerInstance;
}
