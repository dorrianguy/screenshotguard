/**
 * Jira IPC Handlers for ScreenshotGuard
 *
 * Sets up all IPC handlers for Jira integration.
 * Should be called from the main IPC setup.
 */

import { ipcMain } from 'electron';
import { JIRA_IPC_CHANNELS, JiraCreateIssueOptions } from '../../shared/jiraTypes';
import {
  startJiraAuth,
  disconnectJira,
  getJiraConnectionInfo,
  setJiraClientId,
  listProjects,
  getProjectIssueTypes,
  searchIssues,
  attachImageToIssue,
  createIssueWithAttachment,
  openIssueInBrowser,
} from './jira';

export function setupJiraIpcHandlers(): void {
  // Connect to Jira (start OAuth flow)
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_CONNECT, async () => {
    try {
      const tokens = await startJiraAuth();
      return { success: true, tokens };
    } catch (error: any) {
      console.error('Jira connect error:', error);
      return { success: false, error: error.message || 'Failed to connect to Jira' };
    }
  });

  // Disconnect from Jira
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_DISCONNECT, async () => {
    try {
      disconnectJira();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // Get Jira connection info
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_GET_CONNECTION_INFO, async () => {
    try {
      return getJiraConnectionInfo();
    } catch (error: any) {
      return { connected: false, error: error.message };
    }
  });

  // Set Jira client ID
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_SET_CLIENT_ID, async (_, clientId: string) => {
    try {
      setJiraClientId(clientId);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  // List Jira projects
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_LIST_PROJECTS, async () => {
    try {
      const projects = await listProjects();
      return projects;
    } catch (error: any) {
      console.error('Failed to list projects:', error);
      throw error;
    }
  });

  // Get issue types for a project
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_GET_ISSUE_TYPES, async (_, projectId: string) => {
    try {
      const issueTypes = await getProjectIssueTypes(projectId);
      return issueTypes;
    } catch (error: any) {
      console.error('Failed to get issue types:', error);
      throw error;
    }
  });

  // Search for issues
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_SEARCH_ISSUES, async (_, query: string, projectKey?: string) => {
    try {
      const issues = await searchIssues(query, projectKey);
      return issues;
    } catch (error: any) {
      console.error('Failed to search issues:', error);
      throw error;
    }
  });

  // Attach image to an issue
  ipcMain.handle(
    JIRA_IPC_CHANNELS.JIRA_ATTACH_IMAGE,
    async (_, issueKey: string, imageData: string, filename?: string, comment?: string) => {
      try {
        const result = await attachImageToIssue(issueKey, imageData, filename, comment);
        return result;
      } catch (error: any) {
        console.error('Failed to attach image:', error);
        return { success: false, error: error.message };
      }
    }
  );

  // Create a new issue with attachment
  ipcMain.handle(
    JIRA_IPC_CHANNELS.JIRA_CREATE_ISSUE,
    async (_, options: JiraCreateIssueOptions, imageData?: string, imageFilename?: string) => {
      try {
        const result = await createIssueWithAttachment(options, imageData, imageFilename);
        return result;
      } catch (error: any) {
        console.error('Failed to create issue:', error);
        return { success: false, error: error.message };
      }
    }
  );

  // Open issue in browser
  ipcMain.handle(JIRA_IPC_CHANNELS.JIRA_OPEN_ISSUE, (_, issueKey: string) => {
    try {
      openIssueInBrowser(issueKey);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });
}
