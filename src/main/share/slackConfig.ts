/**
 * Slack OAuth Configuration
 *
 * IMPORTANT: Users need to create their own Slack app for security.
 * Visit https://api.slack.com/apps to create a new app.
 *
 * Required OAuth Scopes:
 * - files:write - Upload files to channels
 * - channels:read - List public channels
 * - groups:read - List private channels
 * - chat:write - Post messages
 *
 * Redirect URI: http://localhost:8765/slack/callback
 */

export interface SlackConfig {
  clientId: string;
  clientSecret?: string; // Not stored - only used during OAuth flow
  scopes: readonly string[];
  redirectUri: string;
  authUrl: string;
  tokenUrl: string;
}

export const SLACK_OAUTH_SCOPES = [
  'files:write',
  'channels:read',
  'groups:read',
  'chat:write',
] as const;

export const SLACK_CONFIG: Omit<SlackConfig, 'clientId' | 'clientSecret'> = {
  scopes: SLACK_OAUTH_SCOPES,
  redirectUri: 'http://localhost:8765/slack/callback',
  authUrl: 'https://slack.com/oauth/v2/authorize',
  tokenUrl: 'https://slack.com/api/oauth.v2.access',
};

export const SLACK_API_BASE = 'https://slack.com/api';

export interface SlackChannel {
  id: string;
  name: string;
  is_private: boolean;
  is_member: boolean;
}

export interface SlackUser {
  id: string;
  name: string;
  team_id: string;
}

export interface SlackTokenResponse {
  ok: boolean;
  access_token?: string;
  token_type?: string;
  scope?: string;
  bot_user_id?: string;
  app_id?: string;
  team?: {
    id: string;
    name: string;
  };
  authed_user?: SlackUser;
  error?: string;
}

export interface SlackFileUploadResponse {
  ok: boolean;
  file?: {
    id: string;
    name: string;
    permalink: string;
    url_private: string;
  };
  error?: string;
}

export interface SlackConversationsResponse {
  ok: boolean;
  channels?: SlackChannel[];
  response_metadata?: {
    next_cursor?: string;
  };
  error?: string;
}

export interface SlackShareOptions {
  channelId: string;
  message?: string;
  filename?: string;
}

export interface SlackShareResult {
  success: boolean;
  fileUrl?: string;
  permalink?: string;
  error?: string;
}

export interface SlackConnectionStatus {
  connected: boolean;
  teamName?: string;
  userId?: string;
  userName?: string;
}

// Instructions for users to create their Slack app
export const SLACK_SETUP_INSTRUCTIONS = `
To use Slack integration, you need to create a Slack app:

1. Go to https://api.slack.com/apps
2. Click "Create New App" > "From scratch"
3. Name your app (e.g., "ScreenshotGuard") and select your workspace
4. Go to "OAuth & Permissions" in the left sidebar
5. Under "Redirect URLs", add: http://localhost:8765/slack/callback
6. Under "Scopes" > "User Token Scopes", add:
   - files:write
   - channels:read
   - groups:read
   - chat:write
7. Go to "Basic Information" and copy your "Client ID"
8. Paste the Client ID in the field above

Note: Your Client Secret is only used during the OAuth flow and is never stored.
`;
