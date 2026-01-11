import React, { useState, useEffect, useCallback, useRef } from 'react';

interface JiraProject {
  id: string;
  key: string;
  name: string;
  avatarUrl?: string;
}

interface JiraIssue {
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

interface JiraIssueType {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  subtask: boolean;
}

interface JiraShareProps {
  imageData: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

type ViewMode = 'attach' | 'create';

function JiraShare({ imageData, onClose, onSuccess, onError }: JiraShareProps) {
  // Connection state
  const [isConnected, setIsConnected] = useState(false);
  const [cloudName, setCloudName] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [clientId, setClientId] = useState('');
  const [showClientIdInput, setShowClientIdInput] = useState(false);

  // UI state
  const [viewMode, setViewMode] = useState<ViewMode>('attach');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Project selection
  const [projects, setProjects] = useState<JiraProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<JiraProject | null>(null);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);

  // Issue search/selection (for attach mode)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<JiraIssue[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<JiraIssue | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // New issue fields (for create mode)
  const [issueTypes, setIssueTypes] = useState<JiraIssueType[]>([]);
  const [selectedIssueType, setSelectedIssueType] = useState<JiraIssueType | null>(null);
  const [issueSummary, setIssueSummary] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [showIssueTypeDropdown, setShowIssueTypeDropdown] = useState(false);

  // Comment (for attach mode)
  const [comment, setComment] = useState('');

  // Check connection on mount
  useEffect(() => {
    checkConnection();
  }, []);

  // Load projects when connected
  useEffect(() => {
    if (isConnected) {
      loadProjects();
    }
  }, [isConnected]);

  // Load issue types when project selected and in create mode
  useEffect(() => {
    if (selectedProject && viewMode === 'create') {
      loadIssueTypes(selectedProject.id);
    }
  }, [selectedProject, viewMode]);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchQuery.trim() && selectedProject) {
      searchTimeoutRef.current = setTimeout(() => {
        performSearch();
      }, 300);
    } else {
      setSearchResults([]);
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, selectedProject]);

  const checkConnection = async () => {
    try {
      const info = await window.electronAPI.jiraGetConnectionInfo();
      setIsConnected(info.connected);
      setCloudName(info.cloudName || null);
    } catch (e) {
      setIsConnected(false);
    }
  };

  const loadProjects = async () => {
    setIsLoading(true);
    try {
      const projectList = await window.electronAPI.jiraListProjects();
      setProjects(projectList);
      if (projectList.length === 1) {
        setSelectedProject(projectList[0]);
      }
    } catch (e) {
      onError('Failed to load projects');
    } finally {
      setIsLoading(false);
    }
  };

  const loadIssueTypes = async (projectId: string) => {
    try {
      const types = await window.electronAPI.jiraGetIssueTypes(projectId);
      // Filter out subtasks
      const mainTypes = types.filter((t: JiraIssueType) => !t.subtask);
      setIssueTypes(mainTypes);
      // Select first non-subtask type (usually "Task" or "Story")
      if (mainTypes.length > 0) {
        const defaultType = mainTypes.find((t: JiraIssueType) =>
          t.name.toLowerCase() === 'task' || t.name.toLowerCase() === 'bug'
        ) || mainTypes[0];
        setSelectedIssueType(defaultType);
      }
    } catch (e) {
      console.error('Failed to load issue types:', e);
    }
  };

  const performSearch = async () => {
    if (!selectedProject) return;

    setIsSearching(true);
    try {
      const results = await window.electronAPI.jiraSearchIssues(
        searchQuery,
        selectedProject.key
      );
      setSearchResults(results);
    } catch (e) {
      console.error('Search failed:', e);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleConnect = async () => {
    if (!clientId.trim()) {
      setShowClientIdInput(true);
      return;
    }

    setIsConnecting(true);
    try {
      await window.electronAPI.jiraSetClientId(clientId);
      await window.electronAPI.jiraConnect();
      await checkConnection();
      setShowClientIdInput(false);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to connect to Jira');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await window.electronAPI.jiraDisconnect();
    setIsConnected(false);
    setCloudName(null);
    setProjects([]);
    setSelectedProject(null);
  };

  const handleAttach = async () => {
    if (!selectedIssue) {
      onError('Please select an issue');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await window.electronAPI.jiraAttachImage(
        selectedIssue.key,
        imageData,
        undefined,
        comment || undefined
      );

      if (result.success) {
        onSuccess(`Screenshot attached to ${selectedIssue.key}`);
        // Open issue in browser
        window.electronAPI.jiraOpenIssue(selectedIssue.key);
        onClose();
      } else {
        onError(result.error || 'Failed to attach screenshot');
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to attach screenshot');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateIssue = async () => {
    if (!selectedProject || !selectedIssueType) {
      onError('Please select a project and issue type');
      return;
    }

    if (!issueSummary.trim()) {
      onError('Please enter an issue summary');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await window.electronAPI.jiraCreateIssue(
        {
          projectId: selectedProject.id,
          issueTypeId: selectedIssueType.id,
          summary: issueSummary,
          description: issueDescription || undefined,
        },
        imageData
      );

      if (result.success && result.issueKey) {
        onSuccess(`Issue ${result.issueKey} created with screenshot`);
        // Open issue in browser
        window.electronAPI.jiraOpenIssue(result.issueKey);
        onClose();
      } else {
        onError(result.error || 'Failed to create issue');
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to create issue');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (colorName: string): string => {
    switch (colorName.toLowerCase()) {
      case 'blue-gray':
      case 'default':
        return 'bg-gray-500';
      case 'blue':
        return 'bg-blue-500';
      case 'yellow':
        return 'bg-yellow-500';
      case 'green':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Not connected view
  if (!isConnected) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-dark-900 rounded-xl w-[480px] max-h-[80vh] overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-dark-700">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.75 3a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0V12H4.25a.75.75 0 010-1.5h6.75V3.75a.75.75 0 01.75-.75z" />
              </svg>
              <h2 className="text-lg font-semibold text-white">Connect to Jira</h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-dark-700 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            <p className="text-dark-300 mb-4">
              Connect your Atlassian account to share screenshots directly to Jira issues.
            </p>

            {showClientIdInput && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-dark-300 mb-2">
                  Atlassian OAuth Client ID
                </label>
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Enter your OAuth 2.0 Client ID"
                  className="w-full px-4 py-2 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
                />
                <p className="mt-2 text-xs text-dark-500">
                  Create an OAuth 2.0 app at{' '}
                  <button
                    onClick={() => window.electronAPI.openExternal('https://developer.atlassian.com/console/myapps/')}
                    className="text-primary-400 hover:underline"
                  >
                    developer.atlassian.com
                  </button>
                </p>
              </div>
            )}

            <button
              onClick={handleConnect}
              disabled={isConnecting}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              {isConnecting ? (
                <>
                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Connecting...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.005 1.005 0 0 0 23.013 0z"/>
                  </svg>
                  {showClientIdInput ? 'Connect with Atlassian' : 'Connect to Jira'}
                </>
              )}
            </button>

            {!showClientIdInput && (
              <button
                onClick={() => setShowClientIdInput(true)}
                className="w-full mt-3 text-sm text-dark-400 hover:text-dark-300 transition-colors"
              >
                Enter Client ID manually
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Connected view
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-dark-900 rounded-xl w-[520px] max-h-[85vh] overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-700 flex-shrink-0">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.005 1.005 0 0 0 23.013 0z"/>
            </svg>
            <div>
              <h2 className="text-lg font-semibold text-white">Share to Jira</h2>
              {cloudName && (
                <p className="text-xs text-dark-400">{cloudName}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDisconnect}
              className="px-3 py-1.5 text-xs text-dark-400 hover:text-red-400 hover:bg-dark-700 rounded transition-colors"
            >
              Disconnect
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-dark-700 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex border-b border-dark-700 flex-shrink-0">
          <button
            onClick={() => setViewMode('attach')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              viewMode === 'attach'
                ? 'text-primary-400 border-b-2 border-primary-400 bg-dark-800/50'
                : 'text-dark-400 hover:text-dark-300'
            }`}
          >
            Attach to Issue
          </button>
          <button
            onClick={() => setViewMode('create')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              viewMode === 'create'
                ? 'text-primary-400 border-b-2 border-primary-400 bg-dark-800/50'
                : 'text-dark-400 hover:text-dark-300'
            }`}
          >
            Create New Issue
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <svg className="w-8 h-8 animate-spin text-primary-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : (
            <>
              {/* Project Selector */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-dark-300 mb-2">
                  Project
                </label>
                <div className="relative">
                  <button
                    onClick={() => setShowProjectDropdown(!showProjectDropdown)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-dark-800 border border-dark-600 rounded-lg text-white hover:border-dark-500 transition-colors"
                  >
                    {selectedProject ? (
                      <div className="flex items-center gap-3">
                        {selectedProject.avatarUrl && (
                          <img
                            src={selectedProject.avatarUrl}
                            alt=""
                            className="w-6 h-6 rounded"
                          />
                        )}
                        <span>{selectedProject.name}</span>
                        <span className="text-dark-500 text-sm">({selectedProject.key})</span>
                      </div>
                    ) : (
                      <span className="text-dark-500">Select a project</span>
                    )}
                    <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {showProjectDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-dark-800 border border-dark-600 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                      {projects.map((project) => (
                        <button
                          key={project.id}
                          onClick={() => {
                            setSelectedProject(project);
                            setShowProjectDropdown(false);
                            setSelectedIssue(null);
                            setSearchQuery('');
                            setSearchResults([]);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-dark-700 transition-colors"
                        >
                          {project.avatarUrl && (
                            <img
                              src={project.avatarUrl}
                              alt=""
                              className="w-6 h-6 rounded"
                            />
                          )}
                          <span className="text-white">{project.name}</span>
                          <span className="text-dark-500 text-sm">({project.key})</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {viewMode === 'attach' ? (
                <>
                  {/* Issue Search */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-dark-300 mb-2">
                      Search Issues
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by key (PROJ-123) or text..."
                        disabled={!selectedProject}
                        className="w-full px-4 py-2.5 pl-10 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 disabled:opacity-50"
                      />
                      <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      {isSearching && (
                        <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-primary-500 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      )}
                    </div>
                  </div>

                  {/* Search Results / Selected Issue */}
                  {selectedIssue ? (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-dark-300 mb-2">
                        Selected Issue
                      </label>
                      <div className="flex items-center justify-between p-3 bg-dark-800 border border-primary-500/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          {selectedIssue.issueType.iconUrl && (
                            <img
                              src={selectedIssue.issueType.iconUrl}
                              alt=""
                              className="w-4 h-4"
                            />
                          )}
                          <span className="text-primary-400 font-medium">{selectedIssue.key}</span>
                          <span className="text-white">{selectedIssue.summary}</span>
                        </div>
                        <button
                          onClick={() => setSelectedIssue(null)}
                          className="p-1 hover:bg-dark-700 rounded transition-colors"
                        >
                          <svg className="w-4 h-4 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-dark-300 mb-2">
                        Results ({searchResults.length})
                      </label>
                      <div className="bg-dark-800 border border-dark-600 rounded-lg max-h-48 overflow-y-auto">
                        {searchResults.map((issue) => (
                          <button
                            key={issue.id}
                            onClick={() => {
                              setSelectedIssue(issue);
                              setSearchQuery('');
                              setSearchResults([]);
                            }}
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-dark-700 transition-colors border-b border-dark-700 last:border-0"
                          >
                            {issue.issueType.iconUrl && (
                              <img
                                src={issue.issueType.iconUrl}
                                alt=""
                                className="w-4 h-4 flex-shrink-0"
                              />
                            )}
                            <span className="text-primary-400 font-medium flex-shrink-0">{issue.key}</span>
                            <span className="text-white truncate">{issue.summary}</span>
                            <span className={`ml-auto px-2 py-0.5 text-xs rounded text-white flex-shrink-0 ${getStatusColor(issue.status.statusCategory.colorName)}`}>
                              {issue.status.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Comment */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-dark-300 mb-2">
                      Comment (optional)
                    </label>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Add a comment with the attachment..."
                      rows={3}
                      className="w-full px-4 py-2.5 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 resize-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* Issue Type Selector */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-dark-300 mb-2">
                      Issue Type
                    </label>
                    <div className="relative">
                      <button
                        onClick={() => setShowIssueTypeDropdown(!showIssueTypeDropdown)}
                        disabled={!selectedProject}
                        className="w-full flex items-center justify-between px-4 py-2.5 bg-dark-800 border border-dark-600 rounded-lg text-white hover:border-dark-500 transition-colors disabled:opacity-50"
                      >
                        {selectedIssueType ? (
                          <div className="flex items-center gap-3">
                            {selectedIssueType.iconUrl && (
                              <img
                                src={selectedIssueType.iconUrl}
                                alt=""
                                className="w-4 h-4"
                              />
                            )}
                            <span>{selectedIssueType.name}</span>
                          </div>
                        ) : (
                          <span className="text-dark-500">Select issue type</span>
                        )}
                        <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {showIssueTypeDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-dark-800 border border-dark-600 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                          {issueTypes.map((type) => (
                            <button
                              key={type.id}
                              onClick={() => {
                                setSelectedIssueType(type);
                                setShowIssueTypeDropdown(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-dark-700 transition-colors"
                            >
                              {type.iconUrl && (
                                <img
                                  src={type.iconUrl}
                                  alt=""
                                  className="w-4 h-4"
                                />
                              )}
                              <span className="text-white">{type.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-dark-300 mb-2">
                      Summary *
                    </label>
                    <input
                      type="text"
                      value={issueSummary}
                      onChange={(e) => setIssueSummary(e.target.value)}
                      placeholder="Enter issue summary..."
                      className="w-full px-4 py-2.5 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
                    />
                  </div>

                  {/* Description */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-dark-300 mb-2">
                      Description (optional)
                    </label>
                    <textarea
                      value={issueDescription}
                      onChange={(e) => setIssueDescription(e.target.value)}
                      placeholder="Enter issue description..."
                      rows={4}
                      className="w-full px-4 py-2.5 bg-dark-800 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 resize-none"
                    />
                  </div>
                </>
              )}

              {/* Image Preview */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-dark-300 mb-2">
                  Screenshot Preview
                </label>
                <div className="bg-dark-800 border border-dark-600 rounded-lg p-2">
                  <img
                    src={imageData}
                    alt="Screenshot to attach"
                    className="max-h-32 rounded object-contain mx-auto"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-dark-700 bg-dark-800/50 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-dark-300 hover:text-white hover:bg-dark-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={viewMode === 'attach' ? handleAttach : handleCreateIssue}
            disabled={
              isSubmitting ||
              isLoading ||
              (viewMode === 'attach' && !selectedIssue) ||
              (viewMode === 'create' && (!selectedProject || !selectedIssueType || !issueSummary.trim()))
            }
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {isSubmitting ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {viewMode === 'attach' ? 'Attaching...' : 'Creating...'}
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  {viewMode === 'attach' ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  )}
                </svg>
                {viewMode === 'attach' ? 'Attach Screenshot' : 'Create Issue'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default JiraShare;
