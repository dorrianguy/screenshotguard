# Google Drive Integration Setup

This guide explains how to set up Google Drive integration for ScreenshotGuard.

## Prerequisites

- A Google account
- Access to Google Cloud Console

## Step-by-Step Setup

### 1. Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click the project dropdown at the top of the page
3. Click "New Project"
4. Enter a project name (e.g., "ScreenshotGuard")
5. Click "Create"

### 2. Enable the Google Drive API

1. In your new project, go to **APIs & Services** > **Library**
2. Search for "Google Drive API"
3. Click on "Google Drive API"
4. Click **Enable**

### 3. Configure OAuth Consent Screen

1. Go to **APIs & Services** > **OAuth consent screen**
2. Select **External** user type (unless you have a Google Workspace organization)
3. Click **Create**
4. Fill in the required fields:
   - **App name**: ScreenshotGuard
   - **User support email**: Your email
   - **Developer contact information**: Your email
5. Click **Save and Continue**
6. On the Scopes page, click **Add or Remove Scopes**
7. Add these scopes:
   - `https://www.googleapis.com/auth/drive.file` (See, edit, create files)
   - `https://www.googleapis.com/auth/userinfo.email` (View email address)
8. Click **Update** and then **Save and Continue**
9. On the Test users page, add your Google account email
10. Click **Save and Continue**

### 4. Create OAuth 2.0 Credentials

1. Go to **APIs & Services** > **Credentials**
2. Click **Create Credentials** > **OAuth client ID**
3. Select **Desktop app** as the application type
4. Enter a name (e.g., "ScreenshotGuard Desktop")
5. Click **Create**
6. You'll see your **Client ID** and **Client Secret**
7. **Copy both values** - you'll need them in ScreenshotGuard

### 5. Configure ScreenshotGuard

1. Open ScreenshotGuard
2. Take a screenshot or open an existing one
3. Click the **Share** button
4. Click **Google Drive**
5. Enter your **Client ID** and **Client Secret** from step 4
6. Click **Save Credentials**
7. Click **Connect to Google Drive**
8. A browser window will open - sign in with your Google account
9. Authorize ScreenshotGuard to access your Drive

## Security Notes

- Your OAuth credentials are stored securely on your local machine
- ScreenshotGuard only requests access to files it creates (not your entire Drive)
- You can revoke access at any time from [Google Account Security](https://myaccount.google.com/permissions)

## Troubleshooting

### "Access Blocked" Error
If you see an "Access Blocked" error during authorization:
1. Make sure your email is added as a test user (Step 3.9)
2. Or publish your app (APIs & Services > OAuth consent screen > Publish App)

### "Redirect URI Mismatch" Error
1. Go to **APIs & Services** > **Credentials**
2. Click on your OAuth client ID
3. Under "Authorized redirect URIs", add:
   ```
   http://localhost:8089/oauth2callback
   ```
4. Click **Save**

### Connection Times Out
- Check your firewall settings
- Make sure port 8089 is not blocked
- Try disconnecting and reconnecting

## Revoking Access

To remove ScreenshotGuard's access to your Google Drive:
1. Go to [Google Account Permissions](https://myaccount.google.com/permissions)
2. Find "ScreenshotGuard" in the list
3. Click on it and select **Remove Access**

## Data Stored

When you use Google Drive integration, ScreenshotGuard stores:
- Your OAuth Client ID (visible in settings)
- Your OAuth Client Secret (encrypted)
- OAuth access and refresh tokens (encrypted)

All data is stored locally on your machine. No data is sent to any servers other than Google's APIs.
