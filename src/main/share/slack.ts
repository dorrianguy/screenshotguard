import { BrowserWindow, shell } from 'electron';
import * as http from 'http';
import * as url from 'url';
import * as https from 'https';
import * as querystring from 'querystring';
import {
  SLACK_CONFIG,
  SLACK_API_BASE,
  SlackChannel,
  SlackTokenResponse,
  SlackFileUploadResponse,
  SlackConversationsResponse,
  SlackShareOptions,
  SlackShareResult,
  SlackConnectionStatus,
} from './slackConfig';
import { getSlackConfig, setSlackConfig, clearSlackConfig, getRecentSlackChannels, addRecentSlackChannel } from '../store';

let oauthServer: http.Server | null = null;
let oauthWindow: BrowserWindow | null = null;

/**
 * Start the OAuth flow for Slack authentication.
 * Opens a browser window for the user to authorize the app.
 */
export async function startSlackOAuth(clientId: string, clientSecret: string): Promise<SlackTokenResponse> {
  return new Promise((resolve, reject) => {
    // Clean up any existing OAuth session
    stopOAuthServer();

    const redirectUri = SLACK_CONFIG.redirectUri;
    const scopes = SLACK_CONFIG.scopes.join(',');

    // Create local server to receive the callback
    oauthServer = http.createServer(async (req, res) => {
      const parsedUrl = url.parse(req.url || '', true);

      if (parsedUrl.pathname === '/slack/callback') {
        const code = parsedUrl.query.code as string;
        const error = parsedUrl.query.error as string;

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(getErrorPage(error));
          stopOAuthServer();
          reject(new Error(error));
          return;
        }

        if (code) {
          try {
            // Exchange code for token
            const tokenResponse = await exchangeCodeForToken(code, clientId, clientSecret, redirectUri);

            if (tokenResponse.ok && tokenResponse.access_token) {
              // Store the token securely
              await setSlackConfig({
                accessToken: tokenResponse.access_token,
                teamId: tokenResponse.team?.id,
                teamName: tokenResponse.team?.name,
                userId: tokenResponse.authed_user?.id,
                userName: tokenResponse.authed_user?.name,
                clientId: clientId,
              });

              res.writeHead(200, { 'Content-Type': 'text/html' });
              res.end(getSuccessPage(tokenResponse.team?.name || 'Slack'));
              stopOAuthServer();
              resolve(tokenResponse);
            } else {
              res.writeHead(200, { 'Content-Type': 'text/html' });
              res.end(getErrorPage(tokenResponse.error || 'Unknown error'));
              stopOAuthServer();
              reject(new Error(tokenResponse.error || 'Failed to get access token'));
            }
          } catch (err) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(getErrorPage(String(err)));
            stopOAuthServer();
            reject(err);
          }
        }
      }
    });

    oauthServer.listen(8765, 'localhost', () => {
      // Build authorization URL
      const authUrl = `${SLACK_CONFIG.authUrl}?${querystring.stringify({
        client_id: clientId,
        scope: scopes,
        redirect_uri: redirectUri,
        user_scope: scopes,
      })}`;

      // Open in external browser for better UX
      shell.openExternal(authUrl);
    });

    oauthServer.on('error', (err) => {
      reject(err);
    });

    // Timeout after 5 minutes
    setTimeout(() => {
      if (oauthServer) {
        stopOAuthServer();
        reject(new Error('OAuth timeout'));
      }
    }, 5 * 60 * 1000);
  });
}

/**
 * Exchange authorization code for access token.
 */
async function exchangeCodeForToken(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<SlackTokenResponse> {
  return new Promise((resolve, reject) => {
    const postData = querystring.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code: code,
      redirect_uri: redirectUri,
    });

    const options = {
      hostname: 'slack.com',
      port: 443,
      path: '/api/oauth.v2.access',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data) as SlackTokenResponse;
          resolve(response);
        } catch (err) {
          reject(new Error('Failed to parse token response'));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * Stop the OAuth callback server.
 */
function stopOAuthServer(): void {
  if (oauthServer) {
    oauthServer.close();
    oauthServer = null;
  }
  if (oauthWindow) {
    oauthWindow.close();
    oauthWindow = null;
  }
}

/**
 * Get the current Slack connection status.
 */
export async function getSlackConnectionStatus(): Promise<SlackConnectionStatus> {
  const config = getSlackConfig();

  if (!config?.accessToken) {
    return { connected: false };
  }

  // Test the connection by calling auth.test
  try {
    const response = await slackApiCall<{ ok: boolean; user?: string; team?: string; error?: string }>(
      'auth.test',
      {},
      config.accessToken
    );

    if (response.ok) {
      return {
        connected: true,
        teamName: config.teamName || response.team,
        userId: config.userId,
        userName: config.userName || response.user,
      };
    }
  } catch (err) {
    console.error('Failed to verify Slack connection:', err);
  }

  return { connected: false };
}

/**
 * Disconnect from Slack (clear stored credentials).
 */
export async function disconnectSlack(): Promise<void> {
  clearSlackConfig();
}

/**
 * Get list of channels the user can post to.
 */
export async function getSlackChannels(): Promise<SlackChannel[]> {
  const config = getSlackConfig();

  if (!config?.accessToken) {
    throw new Error('Not connected to Slack');
  }

  const channels: SlackChannel[] = [];
  let cursor: string | undefined;

  // Fetch public channels
  do {
    const response = await slackApiCall<SlackConversationsResponse>(
      'conversations.list',
      {
        types: 'public_channel,private_channel',
        exclude_archived: 'true',
        limit: '200',
        ...(cursor ? { cursor } : {}),
      },
      config.accessToken
    );

    if (!response.ok) {
      throw new Error(response.error || 'Failed to fetch channels');
    }

    if (response.channels) {
      channels.push(
        ...response.channels.filter((c) => c.is_member).map((c) => ({
          id: c.id,
          name: c.name,
          is_private: c.is_private,
          is_member: c.is_member,
        }))
      );
    }

    cursor = response.response_metadata?.next_cursor;
  } while (cursor);

  // Sort: recent channels first, then alphabetically
  const recentChannels = getRecentSlackChannels();
  const recentIds = new Set(recentChannels.map((c) => c.id));

  channels.sort((a, b) => {
    const aRecent = recentIds.has(a.id);
    const bRecent = recentIds.has(b.id);

    if (aRecent && !bRecent) return -1;
    if (!aRecent && bRecent) return 1;
    return a.name.localeCompare(b.name);
  });

  return channels;
}

/**
 * Upload an image to a Slack channel.
 */
export async function uploadToSlack(
  imageData: string,
  options: SlackShareOptions
): Promise<SlackShareResult> {
  const config = getSlackConfig();

  if (!config?.accessToken) {
    return { success: false, error: 'Not connected to Slack' };
  }

  try {
    // Remove base64 prefix if present
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Detect image type
    let imageType = 'png';
    if (imageData.includes('data:image/jpeg')) {
      imageType = 'jpg';
    } else if (imageData.includes('data:image/webp')) {
      imageType = 'webp';
    }

    const filename = options.filename || `screenshot-${Date.now()}.${imageType}`;

    // Use files.upload API
    const response = await uploadFile(
      buffer,
      filename,
      options.channelId,
      options.message || '',
      config.accessToken
    );

    if (response.ok && response.file) {
      // Store as recent channel
      const channels = await getSlackChannels();
      const channel = channels.find((c) => c.id === options.channelId);
      if (channel) {
        addRecentSlackChannel(channel);
      }

      return {
        success: true,
        fileUrl: response.file.url_private,
        permalink: response.file.permalink,
      };
    }

    return { success: false, error: response.error || 'Upload failed' };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

/**
 * Upload a file to Slack using multipart form data.
 */
async function uploadFile(
  buffer: Buffer,
  filename: string,
  channelId: string,
  initialComment: string,
  accessToken: string
): Promise<SlackFileUploadResponse> {
  return new Promise((resolve, reject) => {
    const boundary = `----WebKitFormBoundary${Date.now().toString(16)}`;

    // Build multipart form data
    const parts: Buffer[] = [];

    // Add channels field
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="channels"\r\n\r\n` +
          `${channelId}\r\n`
      )
    );

    // Add initial_comment field if provided
    if (initialComment) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="initial_comment"\r\n\r\n` +
            `${initialComment}\r\n`
        )
      );
    }

    // Add filename field
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="filename"\r\n\r\n` +
          `${filename}\r\n`
      )
    );

    // Add file field
    const mimeType = filename.endsWith('.jpg') || filename.endsWith('.jpeg')
      ? 'image/jpeg'
      : filename.endsWith('.webp')
      ? 'image/webp'
      : 'image/png';

    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
          `Content-Type: ${mimeType}\r\n\r\n`
      )
    );
    parts.push(buffer);
    parts.push(Buffer.from('\r\n'));

    // End boundary
    parts.push(Buffer.from(`--${boundary}--\r\n`));

    const body = Buffer.concat(parts);

    const options = {
      hostname: 'slack.com',
      port: 443,
      path: '/api/files.upload',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
      },
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data) as SlackFileUploadResponse;
          resolve(response);
        } catch (err) {
          reject(new Error('Failed to parse upload response'));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * Generic Slack API call helper.
 */
async function slackApiCall<T>(
  method: string,
  params: Record<string, string>,
  accessToken: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    const query = querystring.stringify(params);
    const path = `/api/${method}${query ? `?${query}` : ''}`;

    const options = {
      hostname: 'slack.com',
      port: 443,
      path,
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          resolve(JSON.parse(data) as T);
        } catch (err) {
          reject(new Error('Failed to parse API response'));
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

/**
 * Generate success HTML page for OAuth callback.
 */
function getSuccessPage(teamName: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Connected to Slack</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      margin: 0;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: white;
    }
    .container {
      text-align: center;
      padding: 40px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      backdrop-filter: blur(10px);
    }
    .icon {
      font-size: 64px;
      margin-bottom: 20px;
    }
    h1 { margin: 0 0 10px; font-size: 24px; }
    p { margin: 0; opacity: 0.8; }
    .team { color: #4CAF50; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">&#10004;</div>
    <h1>Connected to Slack!</h1>
    <p>Successfully connected to <span class="team">${teamName}</span></p>
    <p style="margin-top: 20px; font-size: 14px;">You can close this window and return to ScreenshotGuard.</p>
  </div>
</body>
</html>
  `;
}

/**
 * Generate error HTML page for OAuth callback.
 */
function getErrorPage(error: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Slack Connection Failed</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      margin: 0;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: white;
    }
    .container {
      text-align: center;
      padding: 40px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      backdrop-filter: blur(10px);
    }
    .icon {
      font-size: 64px;
      margin-bottom: 20px;
    }
    h1 { margin: 0 0 10px; font-size: 24px; }
    p { margin: 0; opacity: 0.8; }
    .error { color: #f44336; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">&#10060;</div>
    <h1>Connection Failed</h1>
    <p>Error: <span class="error">${error}</span></p>
    <p style="margin-top: 20px; font-size: 14px;">Please close this window and try again.</p>
  </div>
</body>
</html>
  `;
}
