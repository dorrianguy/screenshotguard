/**
 * Jira Integration Types for ScreenshotGuard
 */

// Jira project representation
export interface JiraProject {
  id: string;
  key: string;
  name: string;
  avatarUrl?: string;
}

// Jira issue representation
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

// Jira issue type (for creating new issues)
export interface JiraIssueType {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  subtask: boolean;
}

// Jira connection status
export interface JiraConnectionInfo {
  connected: boolean;
  cloudName?: string;
}

// Result of attaching an image to Jira
export interface JiraAttachmentResult {
  success: boolean;
  attachmentId?: string;
  error?: string;
}

// Options for creating a new Jira issue
export interface JiraCreateIssueOptions {
  projectId: string;
  issueTypeId: string;
  summary: string;
  description?: string;
}

// Result of creating a new Jira issue
export interface JiraCreateIssueResult {
  success: boolean;
  issueKey?: string;
  error?: string;
}

// IPC Channel names for Jira operations
export const JIRA_IPC_CHANNELS = {
  JIRA_CONNECT: 'jira:connect',
  JIRA_DISCONNECT: 'jira:disconnect',
  JIRA_GET_CONNECTION_INFO: 'jira:get-connection-info',
  JIRA_SET_CLIENT_ID: 'jira:set-client-id',
  JIRA_LIST_PROJECTS: 'jira:list-projects',
  JIRA_GET_ISSUE_TYPES: 'jira:get-issue-types',
  JIRA_SEARCH_ISSUES: 'jira:search-issues',
  JIRA_ATTACH_IMAGE: 'jira:attach-image',
  JIRA_CREATE_ISSUE: 'jira:create-issue',
  JIRA_OPEN_ISSUE: 'jira:open-issue',
} as const;
