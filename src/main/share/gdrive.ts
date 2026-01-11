/**
 * Google Drive Integration for ScreenshotGuard
 *
 * Handles OAuth 2.0 authentication and file operations with Google Drive.
 */

import { google, drive_v3 } from 'googleapis';
import { OAuth2Client, Credentials } from 'google-auth-library';
import * as http from 'http';
import * as url from 'url';
import { shell } from 'electron';
import {
  DEFAULT_DRIVE_CONFIG,
  OAUTH_PORT,
  DEFAULT_FOLDER_NAME,
} from './gdriveConfig';
import { DriveStoredTokens, DriveFolder, DriveFile, DriveUploadResult, DriveConnectionStatus } from '../../shared/types';
import { getDriveTokens, setDriveTokens, getDriveCredentials, clearDriveTokens } from '../store';
import { Readable } from 'stream';

let oauth2Client: OAuth2Client | null = null;
let driveClient: drive_v3.Drive | null = null;
let authServer: http.Server | null = null;

/**
 * Initialize OAuth2 client with stored or provided credentials
 */
export function initializeOAuthClient(clientId?: string, clientSecret?: string): OAuth2Client | null {
  // Try to get credentials from storage if not provided
  const storedCredentials = getDriveCredentials();
  const id = clientId || storedCredentials?.clientId;
  const secret = clientSecret || storedCredentials?.clientSecret;

  if (!id || !secret) {
    console.log('Google Drive: No credentials available');
    return null;
  }

  oauth2Client = new google.auth.OAuth2(
    id,
    secret,
    DEFAULT_DRIVE_CONFIG.redirectUri
  );

  // Try to restore existing tokens
  const tokens = getDriveTokens();
  if (tokens) {
    oauth2Client.setCredentials(tokens as Credentials);

    // Set up token refresh handler
    oauth2Client.on('tokens', (newTokens) => {
      const currentTokens = getDriveTokens();
      const updatedTokens = {
        ...currentTokens,
        ...newTokens,
      };
      setDriveTokens(updatedTokens as DriveStoredTokens);
    });

    driveClient = google.drive({ version: 'v3', auth: oauth2Client });
  }

  return oauth2Client;
}

/**
 * Start OAuth flow to authenticate with Google Drive
 */
export async function startOAuthFlow(clientId: string, clientSecret: string): Promise<DriveStoredTokens> {
  return new Promise((resolve, reject) => {
    // Initialize client with provided credentials
    oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      DEFAULT_DRIVE_CONFIG.redirectUri
    );

    // Generate the auth URL
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: DEFAULT_DRIVE_CONFIG.scopes as string[],
      prompt: 'consent', // Force consent to get refresh token
    });

    // Start local server to receive the callback
    authServer = http.createServer(async (req, res) => {
      try {
        const parsedUrl = url.parse(req.url || '', true);

        if (parsedUrl.pathname === '/oauth2callback') {
          const code = parsedUrl.query.code as string;

          if (code) {
            // Exchange code for tokens
            const { tokens } = await oauth2Client!.getToken(code);
            oauth2Client!.setCredentials(tokens);

            // Store tokens securely
            const driveTokens: DriveStoredTokens = {
              access_token: tokens.access_token!,
              refresh_token: tokens.refresh_token || undefined,
              token_type: tokens.token_type || 'Bearer',
              expiry_date: tokens.expiry_date || undefined,
              scope: tokens.scope || DEFAULT_DRIVE_CONFIG.scopes.join(' '),
            };

            setDriveTokens(driveTokens);

            // Set up token refresh handler
            oauth2Client!.on('tokens', (newTokens) => {
              const currentTokens = getDriveTokens();
              const updatedTokens = {
                ...currentTokens,
                ...newTokens,
              };
              setDriveTokens(updatedTokens as DriveStoredTokens);
            });

            // Initialize Drive client
            driveClient = google.drive({ version: 'v3', auth: oauth2Client! });

            // Send success response
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head>
                <title>ScreenshotGuard - Connected</title>
                <style>
                  body {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    height: 100vh;
                    margin: 0;
                    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
                    color: white;
                  }
                  .container {
                    text-align: center;
                    padding: 40px;
                  }
                  .checkmark {
                    width: 80px;
                    height: 80px;
                    border-radius: 50%;
                    background: #10b981;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    margin: 0 auto 20px;
                  }
                  .checkmark svg {
                    width: 40px;
                    height: 40px;
                    fill: white;
                  }
                  h1 { margin: 0 0 10px; font-size: 24px; }
                  p { margin: 0; opacity: 0.8; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="checkmark">
                    <svg viewBox="0 0 24 24">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                  </div>
                  <h1>Connected to Google Drive!</h1>
                  <p>You can close this window and return to ScreenshotGuard.</p>
                </div>
                <script>setTimeout(() => window.close(), 3000);</script>
              </body>
              </html>
            `);

            // Close server and resolve
            authServer?.close();
            authServer = null;
            resolve(driveTokens);
          } else {
            throw new Error('No authorization code received');
          }
        }
      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>ScreenshotGuard - Error</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100vh;
                margin: 0;
                background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
                color: white;
              }
              .container { text-align: center; padding: 40px; }
              .error-icon {
                width: 80px;
                height: 80px;
                border-radius: 50%;
                background: #ef4444;
                display: flex;
                justify-content: center;
                align-items: center;
                margin: 0 auto 20px;
                font-size: 40px;
              }
              h1 { margin: 0 0 10px; font-size: 24px; }
              p { margin: 0; opacity: 0.8; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="error-icon">!</div>
              <h1>Authentication Failed</h1>
              <p>Please try again in ScreenshotGuard.</p>
            </div>
          </body>
          </html>
        `);
        authServer?.close();
        authServer = null;
        reject(error);
      }
    });

    authServer.listen(OAUTH_PORT, () => {
      console.log(`OAuth server listening on port ${OAUTH_PORT}`);
      // Open the auth URL in the default browser
      shell.openExternal(authUrl);
    });

    // Timeout after 5 minutes
    setTimeout(() => {
      if (authServer) {
        authServer.close();
        authServer = null;
        reject(new Error('Authentication timed out'));
      }
    }, 5 * 60 * 1000);
  });
}

/**
 * Check if connected to Google Drive
 */
export async function getConnectionStatus(): Promise<DriveConnectionStatus> {
  try {
    if (!oauth2Client || !driveClient) {
      // Try to initialize with stored credentials
      initializeOAuthClient();
    }

    if (!oauth2Client || !driveClient) {
      return { connected: false };
    }

    // Test the connection by getting user info
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();

    return {
      connected: true,
      email: userInfo.data.email || undefined,
    };
  } catch (error: any) {
    console.error('Drive connection check failed:', error);
    return {
      connected: false,
      error: error.message,
    };
  }
}

/**
 * Disconnect from Google Drive
 */
export async function disconnect(): Promise<void> {
  try {
    if (oauth2Client) {
      // Revoke the token
      const tokens = getDriveTokens();
      if (tokens?.access_token) {
        try {
          await oauth2Client.revokeToken(tokens.access_token);
        } catch (e) {
          // Token might already be invalid
          console.log('Could not revoke token:', e);
        }
      }
    }
  } catch (error) {
    console.error('Error during disconnect:', error);
  } finally {
    // Clear stored tokens
    clearDriveTokens();
    oauth2Client = null;
    driveClient = null;
  }
}

/**
 * List folders in Google Drive
 */
export async function listFolders(parentId?: string): Promise<DriveFolder[]> {
  if (!driveClient) {
    throw new Error('Not connected to Google Drive');
  }

  try {
    let query = "mimeType='application/vnd.google-apps.folder' and trashed=false";
    if (parentId) {
      query += ` and '${parentId}' in parents`;
    } else {
      query += " and 'root' in parents";
    }

    const response = await driveClient.files.list({
      q: query,
      fields: 'files(id, name, parents)',
      orderBy: 'name',
      pageSize: 100,
    });

    return (response.data.files || []).map((file) => ({
      id: file.id!,
      name: file.name!,
      parents: file.parents || undefined,
    }));
  } catch (error: any) {
    console.error('Failed to list folders:', error);
    throw new Error(`Failed to list folders: ${error.message}`);
  }
}

/**
 * Create a folder in Google Drive
 */
export async function createFolder(name: string, parentId?: string): Promise<DriveFolder> {
  if (!driveClient) {
    throw new Error('Not connected to Google Drive');
  }

  try {
    const fileMetadata: drive_v3.Schema$File = {
      name,
      mimeType: 'application/vnd.google-apps.folder',
    };

    if (parentId) {
      fileMetadata.parents = [parentId];
    }

    const response = await driveClient.files.create({
      requestBody: fileMetadata,
      fields: 'id, name, parents',
    });

    return {
      id: response.data.id!,
      name: response.data.name!,
      parents: response.data.parents || undefined,
    };
  } catch (error: any) {
    console.error('Failed to create folder:', error);
    throw new Error(`Failed to create folder: ${error.message}`);
  }
}

/**
 * Get or create the default ScreenshotGuard folder
 */
export async function getOrCreateDefaultFolder(): Promise<DriveFolder> {
  if (!driveClient) {
    throw new Error('Not connected to Google Drive');
  }

  try {
    // Search for existing folder
    const response = await driveClient.files.list({
      q: `name='${DEFAULT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false and 'root' in parents`,
      fields: 'files(id, name)',
      pageSize: 1,
    });

    if (response.data.files && response.data.files.length > 0) {
      const folder = response.data.files[0];
      return {
        id: folder.id!,
        name: folder.name!,
      };
    }

    // Create new folder
    return await createFolder(DEFAULT_FOLDER_NAME);
  } catch (error: any) {
    console.error('Failed to get/create default folder:', error);
    throw new Error(`Failed to get/create default folder: ${error.message}`);
  }
}

/**
 * Upload an image to Google Drive
 */
export async function uploadImage(
  imageData: string,
  fileName: string,
  folderId?: string
): Promise<DriveUploadResult> {
  if (!driveClient) {
    return { success: false, error: 'Not connected to Google Drive' };
  }

  try {
    // Use default folder if none specified
    let targetFolderId = folderId;
    if (!targetFolderId) {
      const defaultFolder = await getOrCreateDefaultFolder();
      targetFolderId = defaultFolder.id;
    }

    // Convert base64 to buffer
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Determine mime type
    let mimeType = 'image/png';
    if (imageData.includes('data:image/jpeg')) {
      mimeType = 'image/jpeg';
    } else if (imageData.includes('data:image/webp')) {
      mimeType = 'image/webp';
    }

    // Create readable stream from buffer
    const stream = new Readable();
    stream.push(buffer);
    stream.push(null);

    // Upload file
    const response = await driveClient.files.create({
      requestBody: {
        name: fileName,
        parents: [targetFolderId],
      },
      media: {
        mimeType,
        body: stream,
      },
      fields: 'id, name, mimeType, webViewLink, webContentLink, createdTime',
    });

    const file: DriveFile = {
      id: response.data.id!,
      name: response.data.name!,
      mimeType: response.data.mimeType!,
      webViewLink: response.data.webViewLink || undefined,
      webContentLink: response.data.webContentLink || undefined,
      createdTime: response.data.createdTime || undefined,
    };

    // Create shareable link
    await driveClient.permissions.create({
      fileId: file.id,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    // Get updated file with shareable link
    const updatedFile = await driveClient.files.get({
      fileId: file.id,
      fields: 'webViewLink, webContentLink',
    });

    return {
      success: true,
      file: {
        ...file,
        webViewLink: updatedFile.data.webViewLink || file.webViewLink,
        webContentLink: updatedFile.data.webContentLink || file.webContentLink,
      },
      shareableLink: updatedFile.data.webViewLink || undefined,
    };
  } catch (error: any) {
    console.error('Failed to upload image:', error);
    return {
      success: false,
      error: error.message || 'Failed to upload image',
    };
  }
}

/**
 * Clean up resources
 */
export function cleanup(): void {
  if (authServer) {
    authServer.close();
    authServer = null;
  }
}
