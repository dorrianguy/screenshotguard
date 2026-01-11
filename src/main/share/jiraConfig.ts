/**
 * Jira/Atlassian OAuth 2.0 Configuration
 *
 * To use this integration, you need to create an Atlassian OAuth 2.0 app:
 * 1. Go to https://developer.atlassian.com/console/myapps/
 * 2. Click "Create" -> "OAuth 2.0 integration"
 * 3. Name your app (e.g., "ScreenshotGuard")
 * 4. Under "Permissions", add:
 *    - Jira API: read:jira-work, write:jira-work
 * 5. Under "Authorization", set callback URL to: http://localhost:49152/callback
 * 6. Copy the Client ID and configure below
 *
 * Note: Atlassian OAuth 2.0 (3LO) does not require a client secret for
 * public/native clients using PKCE.
 */

export interface JiraConfig {
  clientId: string;
  scopes: readonly string[];
  redirectUri: string;
  authorizationUrl: string;
  tokenUrl: string;
  apiBaseUrl: string;
  accessibleResourcesUrl: string;
}

export interface JiraTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  cloudId?: string;
}

export interface JiraProject {
  id: string;
  key: string;
  name: string;
  avatarUrl?: string;
}

export interface JiraIssue {
  id: string;
  key: string;
  summary: string;
  issueType: {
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
    avatarUrl?: string;
  };
}

export interface JiraIssueType {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  subtask: boolean;
}

export interface JiraCloudResource {
  id: string;
  name: string;
  url: string;
  scopes: string[];
  avatarUrl?: string;
}

export interface JiraAttachmentResult {
  success: boolean;
  attachmentId?: string;
  error?: string;
}

export interface JiraCreateIssueOptions {
  projectId: string;
  issueTypeId: string;
  summary: string;
  description?: string;
}

// Default configuration
// Users should replace the clientId with their own Atlassian app client ID
export const defaultJiraConfig: JiraConfig = {
  // Replace with your Atlassian OAuth 2.0 app Client ID
  clientId: '',
  scopes: [
    'read:jira-work',
    'write:jira-work',
    'read:jira-user',
    'offline_access', // Required for refresh tokens
  ],
  redirectUri: 'http://localhost:49152/callback',
  authorizationUrl: 'https://auth.atlassian.com/authorize',
  tokenUrl: 'https://auth.atlassian.com/oauth/token',
  apiBaseUrl: 'https://api.atlassian.com',
  accessibleResourcesUrl: 'https://api.atlassian.com/oauth/token/accessible-resources',
};

// Service name for secure credential storage
export const JIRA_SERVICE_NAME = 'ScreenshotGuard-Jira';
export const JIRA_ACCOUNT_NAME = 'jira-oauth-tokens';
export const JIRA_CONFIG_ACCOUNT = 'jira-config';
