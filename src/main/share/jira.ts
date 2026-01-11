/**
 * Jira Integration for ScreenshotGuard
 *
 * Provides OAuth 2.0 authentication and Jira API integration for:
 * - Listing accessible Jira projects
 * - Searching issues by key or text
 * - Attaching images to existing issues
 * - Creating new issues with image attachments
 */

import { BrowserWindow, app, shell } from 'electron';
import * as http from 'http';
import * as crypto from 'crypto';
import * as url from 'url';
import Store from 'electron-store';
import {
  JiraConfig,
  JiraTokens,
  JiraProject,
  JiraIssue,
  JiraIssueType,
  JiraCloudResource,
  JiraAttachmentResult,
  JiraCreateIssueOptions,
  defaultJiraConfig,
  JIRA_SERVICE_NAME,
} from './jiraConfig';

// Store for Jira tokens and config (encrypted)
interface JiraStoreSchema {
  tokens: JiraTokens | null;
  cloudId: string | null;
  cloudName: string | null;
  clientId: string | null;
}

// Lazy-initialized store
let _jiraStore: Store<JiraStoreSchema> | null = null;

function getJiraStore(): Store<JiraStoreSchema> {
  if (!_jiraStore) {
    _jiraStore = new Store<JiraStoreSchema>({
      name: 'jira-integration',
      encryptionKey: 'screenshotguard-jira-secure-key',
      defaults: {
        tokens: null,
        cloudId: null,
        cloudName: null,
        clientId: null,
      },
    });
  }
  return _jiraStore;
}

// OAuth state management
let authServer: http.Server | null = null;
let pendingAuthResolve: ((tokens: JiraTokens) => void) | null = null;
let pendingAuthReject: ((error: Error) => void) | null = null;
let codeVerifier: string | null = null;

/**
 * Generate a cryptographically secure random string for PKCE
 */
function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Generate code challenge from verifier for PKCE
 */
function generateCodeChallenge(verifier: string): string {
  const hash = crypto.createHash('sha256').update(verifier).digest();
  return hash.toString('base64url');
}

/**
 * Generate a random state parameter for OAuth
 */
function generateState(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Get the current Jira configuration
 */
export function getJiraConfig(): JiraConfig {
  const storedClientId = getJiraStore().get('clientId');
  return {
    ...defaultJiraConfig,
    clientId: storedClientId || defaultJiraConfig.clientId,
  };
}

/**
 * Set the Jira client ID
 */
export function setJiraClientId(clientId: string): void {
  getJiraStore().set('clientId', clientId);
}

/**
 * Check if Jira is connected (has valid tokens)
 */
export function isJiraConnected(): boolean {
  const tokens = getJiraStore().get('tokens');
  if (!tokens) return false;

  // Check if token is expired (with 5 min buffer)
  const now = Date.now();
  return tokens.expiresAt > now + 5 * 60 * 1000;
}

/**
 * Get stored Jira connection info
 */
export function getJiraConnectionInfo(): { connected: boolean; cloudName?: string } {
  const connected = isJiraConnected();
  const cloudName = getJiraStore().get('cloudName');
  return { connected, cloudName: cloudName || undefined };
}

/**
 * Start the OAuth 2.0 authorization flow with PKCE
 */
export async function startJiraAuth(): Promise<JiraTokens> {
  const config = getJiraConfig();

  if (!config.clientId) {
    throw new Error('Jira Client ID not configured. Please set up your Atlassian OAuth app.');
  }

  return new Promise((resolve, reject) => {
    pendingAuthResolve = resolve;
    pendingAuthReject = reject;

    // Generate PKCE values
    codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    const state = generateState();

    // Start local HTTP server to receive OAuth callback
    startAuthServer(state);

    // Build authorization URL
    const authParams = new URLSearchParams({
      audience: 'api.atlassian.com',
      client_id: config.clientId,
      scope: config.scopes.join(' '),
      redirect_uri: config.redirectUri,
      state: state,
      response_type: 'code',
      prompt: 'consent',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const authUrl = `${config.authorizationUrl}?${authParams.toString()}`;

    // Open authorization URL in browser
    shell.openExternal(authUrl);
  });
}

/**
 * Start local HTTP server to handle OAuth callback
 */
function startAuthServer(expectedState: string): void {
  if (authServer) {
    authServer.close();
  }

  authServer = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url || '', true);

    if (parsedUrl.pathname === '/callback') {
      const { code, state, error, error_description } = parsedUrl.query;

      // Send response to browser
      res.writeHead(200, { 'Content-Type': 'text/html' });

      if (error) {
        res.end(`
          <html>
            <head><title>Authentication Failed</title></head>
            <body style="font-family: system-ui; padding: 40px; text-align: center;">
              <h1>Authentication Failed</h1>
              <p>${error_description || error}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        if (pendingAuthReject) {
          pendingAuthReject(new Error(String(error_description || error)));
        }
        cleanupAuth();
        return;
      }

      if (state !== expectedState) {
        res.end(`
          <html>
            <head><title>Authentication Failed</title></head>
            <body style="font-family: system-ui; padding: 40px; text-align: center;">
              <h1>Authentication Failed</h1>
              <p>Invalid state parameter. Please try again.</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        if (pendingAuthReject) {
          pendingAuthReject(new Error('Invalid state parameter'));
        }
        cleanupAuth();
        return;
      }

      try {
        // Exchange code for tokens
        const tokens = await exchangeCodeForTokens(String(code));

        res.end(`
          <html>
            <head><title>Authentication Successful</title></head>
            <body style="font-family: system-ui; padding: 40px; text-align: center;">
              <h1>Authentication Successful!</h1>
              <p>ScreenshotGuard is now connected to Jira.</p>
              <p>You can close this window and return to the app.</p>
              <script>setTimeout(() => window.close(), 2000);</script>
            </body>
          </html>
        `);

        if (pendingAuthResolve) {
          pendingAuthResolve(tokens);
        }
      } catch (err) {
        res.end(`
          <html>
            <head><title>Authentication Failed</title></head>
            <body style="font-family: system-ui; padding: 40px; text-align: center;">
              <h1>Authentication Failed</h1>
              <p>${err instanceof Error ? err.message : 'Unknown error'}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        if (pendingAuthReject) {
          pendingAuthReject(err instanceof Error ? err : new Error('Token exchange failed'));
        }
      }

      cleanupAuth();
    }
  });

  // Extract port from redirect URI
  const port = parseInt(new URL(defaultJiraConfig.redirectUri).port) || 49152;
  authServer.listen(port, '127.0.0.1');

  // Set timeout for auth flow
  setTimeout(() => {
    if (pendingAuthReject) {
      pendingAuthReject(new Error('Authentication timed out'));
      cleanupAuth();
    }
  }, 5 * 60 * 1000); // 5 minute timeout
}

/**
 * Exchange authorization code for tokens
 */
async function exchangeCodeForTokens(code: string): Promise<JiraTokens> {
  const config = getJiraConfig();

  if (!codeVerifier) {
    throw new Error('Code verifier not found');
  }

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: config.clientId,
      code: code,
      redirect_uri: config.redirectUri,
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token exchange failed: ${error}`);
  }

  const data = await response.json() as Record<string, any>;

  const tokens: JiraTokens = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  // Get accessible resources to find cloud ID
  const resources = await getAccessibleResources(tokens.accessToken);
  if (resources.length === 0) {
    throw new Error('No accessible Jira sites found. Please ensure you have access to at least one Jira site.');
  }

  // Use the first accessible resource
  const resource = resources[0];
  tokens.cloudId = resource.id;

  // Store tokens and cloud info
  getJiraStore().set('tokens', tokens);
  getJiraStore().set('cloudId', resource.id);
  getJiraStore().set('cloudName', resource.name);

  return tokens;
}

/**
 * Refresh access token using refresh token
 */
async function refreshTokens(): Promise<JiraTokens> {
  const config = getJiraConfig();
  const currentTokens = getJiraStore().get('tokens');

  if (!currentTokens?.refreshToken) {
    throw new Error('No refresh token available');
  }

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: config.clientId,
      refresh_token: currentTokens.refreshToken,
    }),
  });

  if (!response.ok) {
    // Refresh failed, need to re-authenticate
    getJiraStore().set('tokens', null);
    throw new Error('Token refresh failed. Please re-authenticate.');
  }

  const data = await response.json() as Record<string, any>;

  const tokens: JiraTokens = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || currentTokens.refreshToken,
    expiresAt: Date.now() + data.expires_in * 1000,
    cloudId: currentTokens.cloudId,
  };

  getJiraStore().set('tokens', tokens);
  return tokens;
}

/**
 * Get valid access token, refreshing if necessary
 */
async function getValidAccessToken(): Promise<string> {
  let tokens = getJiraStore().get('tokens');

  if (!tokens) {
    throw new Error('Not connected to Jira');
  }

  // Check if token needs refresh (5 min buffer)
  if (tokens.expiresAt < Date.now() + 5 * 60 * 1000) {
    tokens = await refreshTokens();
  }

  return tokens.accessToken;
}

/**
 * Get cloud ID for API calls
 */
function getCloudId(): string {
  const cloudId = getJiraStore().get('cloudId');
  if (!cloudId) {
    throw new Error('No Jira site connected');
  }
  return cloudId;
}

/**
 * Cleanup OAuth flow
 */
function cleanupAuth(): void {
  if (authServer) {
    authServer.close();
    authServer = null;
  }
  pendingAuthResolve = null;
  pendingAuthReject = null;
  codeVerifier = null;
}

/**
 * Disconnect from Jira
 */
export function disconnectJira(): void {
  getJiraStore().set('tokens', null);
  getJiraStore().set('cloudId', null);
  getJiraStore().set('cloudName', null);
}

/**
 * Get accessible Jira cloud resources
 */
async function getAccessibleResources(accessToken: string): Promise<JiraCloudResource[]> {
  const config = getJiraConfig();

  const response = await fetch(config.accessibleResourcesUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get accessible resources');
  }

  return response.json() as Promise<JiraCloudResource[]>;
}

/**
 * Make authenticated API request to Jira
 */
async function jiraApiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const accessToken = await getValidAccessToken();
  const cloudId = getCloudId();
  const config = getJiraConfig();

  const url = `${config.apiBaseUrl}/ex/jira/${cloudId}/rest/api/3${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Jira API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Make authenticated API request with FormData (for file uploads)
 */
async function jiraApiFormRequest<T>(
  endpoint: string,
  formData: FormData
): Promise<T> {
  const accessToken = await getValidAccessToken();
  const cloudId = getCloudId();
  const config = getJiraConfig();

  const url = `${config.apiBaseUrl}/ex/jira/${cloudId}/rest/api/3${endpoint}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'X-Atlassian-Token': 'no-check', // Required for file uploads
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Jira API error: ${response.status} - ${error}`);
  }

  return response.json() as Promise<T>;
}

/**
 * List accessible Jira projects
 */
export async function listProjects(): Promise<JiraProject[]> {
  interface JiraProjectResponse {
    values: Array<{
      id: string;
      key: string;
      name: string;
      avatarUrls?: {
        '48x48'?: string;
      };
    }>;
  }

  const response = await jiraApiRequest<JiraProjectResponse>('/project/search?maxResults=50');

  return response.values.map((project) => ({
    id: project.id,
    key: project.key,
    name: project.name,
    avatarUrl: project.avatarUrls?.['48x48'],
  }));
}

/**
 * Get issue types for a project
 */
export async function getProjectIssueTypes(projectId: string): Promise<JiraIssueType[]> {
  interface JiraProjectMeta {
    issueTypes: Array<{
      id: string;
      name: string;
      description: string;
      iconUrl: string;
      subtask: boolean;
    }>;
  }

  const response = await jiraApiRequest<JiraProjectMeta>(
    `/issue/createmeta/${projectId}/issuetypes`
  );

  return response.issueTypes.map((type) => ({
    id: type.id,
    name: type.name,
    description: type.description,
    iconUrl: type.iconUrl,
    subtask: type.subtask,
  }));
}

/**
 * Search for issues by JQL or text
 */
export async function searchIssues(
  query: string,
  projectKey?: string,
  maxResults: number = 20
): Promise<JiraIssue[]> {
  // Build JQL query
  let jql = '';

  // Check if query looks like an issue key (e.g., "PROJ-123")
  const issueKeyPattern = /^[A-Z]+-\d+$/i;

  if (issueKeyPattern.test(query.trim())) {
    jql = `key = "${query.trim().toUpperCase()}"`;
  } else if (query.trim()) {
    // Text search
    jql = `summary ~ "${query}" OR description ~ "${query}"`;
  }

  if (projectKey) {
    jql = jql ? `project = "${projectKey}" AND (${jql})` : `project = "${projectKey}"`;
  }

  // Add ordering
  jql += ' ORDER BY updated DESC';

  interface JiraSearchResponse {
    issues: Array<{
      id: string;
      key: string;
      fields: {
        summary: string;
        issuetype: {
          name: string;
          iconUrl?: string;
        };
        status: {
          name: string;
          statusCategory: {
            colorName: string;
          };
        };
        assignee?: {
          displayName: string;
          avatarUrls?: {
            '24x24'?: string;
          };
        };
      };
    }>;
  }

  const response = await jiraApiRequest<JiraSearchResponse>(
    `/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=summary,issuetype,status,assignee`
  );

  return response.issues.map((issue) => ({
    id: issue.id,
    key: issue.key,
    summary: issue.fields.summary,
    issueType: {
      name: issue.fields.issuetype.name,
      iconUrl: issue.fields.issuetype.iconUrl,
    },
    status: {
      name: issue.fields.status.name,
      statusCategory: {
        colorName: issue.fields.status.statusCategory.colorName,
      },
    },
    assignee: issue.fields.assignee
      ? {
          displayName: issue.fields.assignee.displayName,
          avatarUrl: issue.fields.assignee.avatarUrls?.['24x24'],
        }
      : undefined,
  }));
}

/**
 * Attach an image to an existing Jira issue
 */
export async function attachImageToIssue(
  issueKey: string,
  imageData: string,
  filename?: string,
  comment?: string
): Promise<JiraAttachmentResult> {
  try {
    // Remove base64 prefix if present
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Detect image type
    let imageType = 'png';
    if (imageData.includes('data:image/jpeg')) {
      imageType = 'jpeg';
    } else if (imageData.includes('data:image/webp')) {
      imageType = 'webp';
    }

    const finalFilename = filename || `screenshot-${Date.now()}.${imageType}`;

    // Create FormData with the file
    const formData = new FormData();
    const blob = new Blob([buffer], { type: `image/${imageType}` });
    formData.append('file', blob, finalFilename);

    interface AttachmentResponse {
      id: string;
      filename: string;
      size: number;
    }

    const attachments = await jiraApiFormRequest<AttachmentResponse[]>(
      `/issue/${issueKey}/attachments`,
      formData
    );

    // Add comment if provided
    if (comment && attachments.length > 0) {
      await addComment(issueKey, comment);
    }

    return {
      success: true,
      attachmentId: attachments[0]?.id,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to attach image',
    };
  }
}

/**
 * Add a comment to an issue
 */
async function addComment(issueKey: string, body: string): Promise<void> {
  await jiraApiRequest(`/issue/${issueKey}/comment`, {
    method: 'POST',
    body: JSON.stringify({
      body: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: body,
              },
            ],
          },
        ],
      },
    }),
  });
}

/**
 * Create a new Jira issue with optional image attachment
 */
export async function createIssueWithAttachment(
  options: JiraCreateIssueOptions,
  imageData?: string,
  imageFilename?: string
): Promise<{ success: boolean; issueKey?: string; error?: string }> {
  try {
    // Create the issue
    interface CreateIssueResponse {
      id: string;
      key: string;
      self: string;
    }

    const issueResponse = await jiraApiRequest<CreateIssueResponse>('/issue', {
      method: 'POST',
      body: JSON.stringify({
        fields: {
          project: {
            id: options.projectId,
          },
          issuetype: {
            id: options.issueTypeId,
          },
          summary: options.summary,
          description: options.description
            ? {
                type: 'doc',
                version: 1,
                content: [
                  {
                    type: 'paragraph',
                    content: [
                      {
                        type: 'text',
                        text: options.description,
                      },
                    ],
                  },
                ],
              }
            : undefined,
        },
      }),
    });

    // Attach image if provided
    if (imageData) {
      const attachResult = await attachImageToIssue(
        issueResponse.key,
        imageData,
        imageFilename
      );

      if (!attachResult.success) {
        console.warn('Issue created but attachment failed:', attachResult.error);
      }
    }

    return {
      success: true,
      issueKey: issueResponse.key,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create issue',
    };
  }
}

/**
 * Get a single issue by key
 */
export async function getIssue(issueKey: string): Promise<JiraIssue | null> {
  try {
    interface JiraIssueResponse {
      id: string;
      key: string;
      fields: {
        summary: string;
        issuetype: {
          name: string;
          iconUrl?: string;
        };
        status: {
          name: string;
          statusCategory: {
            colorName: string;
          };
        };
        assignee?: {
          displayName: string;
          avatarUrls?: {
            '24x24'?: string;
          };
        };
      };
    }

    const response = await jiraApiRequest<JiraIssueResponse>(
      `/issue/${issueKey}?fields=summary,issuetype,status,assignee`
    );

    return {
      id: response.id,
      key: response.key,
      summary: response.fields.summary,
      issueType: {
        name: response.fields.issuetype.name,
        iconUrl: response.fields.issuetype.iconUrl,
      },
      status: {
        name: response.fields.status.name,
        statusCategory: {
          colorName: response.fields.status.statusCategory.colorName,
        },
      },
      assignee: response.fields.assignee
        ? {
            displayName: response.fields.assignee.displayName,
            avatarUrl: response.fields.assignee.avatarUrls?.['24x24'],
          }
        : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Open issue in browser
 */
export function openIssueInBrowser(issueKey: string): void {
  const cloudName = getJiraStore().get('cloudName');
  if (cloudName) {
    // Construct Jira URL - cloudName is typically like "your-domain.atlassian.net"
    shell.openExternal(`https://${cloudName}/browse/${issueKey}`);
  }
}
