import React, { useState, useEffect, useCallback } from 'react';

interface WatchedFolder {
  id: string;
  path: string;
  enabled: boolean;
  recursive: boolean;
}

interface WatcherConfig {
  folders: WatchedFolder[];
  autoProcess: boolean;
  enabled: boolean;
}

interface WatcherActivity {
  id: string;
  type: string;
  message: string;
  timestamp: number;
  filePath?: string;
  success?: boolean;
}

interface WatcherStatus {
  isWatching: boolean;
  watchedFolderCount: number;
  pendingJobs: number;
  processingJob?: string;
  lastActivity?: WatcherActivity;
}

interface WatcherSettingsProps {
  onClose?: () => void;
}

export function WatcherSettings({ onClose }: WatcherSettingsProps) {
  const [config, setConfig] = useState<WatcherConfig | null>(null);
  const [status, setStatus] = useState<WatcherStatus | null>(null);
  const [activityLog, setActivityLog] = useState<WatcherActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingFolder, setAddingFolder] = useState(false);

  // Load initial data
  useEffect(() => {
    loadData();
    setupListeners();

    return () => {
      // Cleanup would go here if listeners returned cleanup functions
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [configData, statusData, activityData] = await Promise.all([
        window.electronAPI.watcherGetConfig(),
        window.electronAPI.watcherGetStatus(),
        window.electronAPI.watcherGetActivity(50),
      ]);
      setConfig(configData);
      setStatus(statusData);
      setActivityLog(activityData);
    } catch (error) {
      console.error('Failed to load watcher data:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupListeners = () => {
    // Listen for status changes
    window.electronAPI.onWatcherStatusChange?.((newStatus: WatcherStatus) => {
      setStatus(newStatus);
    });

    // Listen for new activity
    window.electronAPI.onWatcherActivity?.((activity: WatcherActivity) => {
      setActivityLog((prev) => [activity, ...prev].slice(0, 50));
    });
  };

  const handleToggleWatching = async () => {
    if (!status) return;

    try {
      if (status.isWatching) {
        await window.electronAPI.watcherStop();
      } else {
        await window.electronAPI.watcherStart();
      }
      const newStatus = await window.electronAPI.watcherGetStatus();
      setStatus(newStatus);
    } catch (error) {
      console.error('Failed to toggle watcher:', error);
    }
  };

  const handleAddFolder = async () => {
    try {
      setAddingFolder(true);
      const folder = await window.electronAPI.watcherBrowseFolder();
      if (folder) {
        const result = await window.electronAPI.watcherAddFolder(folder);
        if (result.success) {
          setConfig(result.config);
        }
      }
    } catch (error) {
      console.error('Failed to add folder:', error);
    } finally {
      setAddingFolder(false);
    }
  };

  const handleRemoveFolder = async (folderId: string) => {
    try {
      const result = await window.electronAPI.watcherRemoveFolder(folderId);
      if (result.success) {
        setConfig(result.config);
      }
    } catch (error) {
      console.error('Failed to remove folder:', error);
    }
  };

  const handleToggleFolder = async (folderId: string, enabled: boolean) => {
    try {
      const result = await window.electronAPI.watcherUpdateFolder(folderId, { enabled });
      if (result.success) {
        setConfig(result.config);
      }
    } catch (error) {
      console.error('Failed to toggle folder:', error);
    }
  };

  const handleToggleRecursive = async (folderId: string, recursive: boolean) => {
    try {
      const result = await window.electronAPI.watcherUpdateFolder(folderId, { recursive });
      if (result.success) {
        setConfig(result.config);
      }
    } catch (error) {
      console.error('Failed to toggle recursive:', error);
    }
  };

  const handleToggleAutoProcess = async () => {
    if (!config) return;

    try {
      const newConfig = { ...config, autoProcess: !config.autoProcess };
      await window.electronAPI.watcherSetConfig(newConfig);
      setConfig(newConfig);
    } catch (error) {
      console.error('Failed to toggle auto-process:', error);
    }
  };

  const handleClearActivity = async () => {
    try {
      await window.electronAPI.watcherClearActivity();
      setActivityLog([]);
    } catch (error) {
      console.error('Failed to clear activity:', error);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  const getFileName = (filePath: string) => {
    return filePath.split(/[/\\]/).pop() || filePath;
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">File Watcher</h2>
          <p className="text-sm text-dark-400 mt-1">
            Automatically detect sensitive data in new screenshots
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-dark-700 text-dark-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Status Card */}
      <div className={`p-4 rounded-lg border ${status?.isWatching ? 'bg-green-500/10 border-green-500/30' : 'bg-dark-800 border-dark-700'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${status?.isWatching ? 'bg-green-500 animate-pulse' : 'bg-dark-500'}`} />
            <div>
              <p className="font-medium text-white">
                {status?.isWatching ? 'Watching for new images' : 'Watcher paused'}
              </p>
              <p className="text-sm text-dark-400">
                {status?.watchedFolderCount || 0} folder(s) being monitored
                {status?.pendingJobs ? ` - ${status.pendingJobs} pending` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={handleToggleWatching}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              status?.isWatching
                ? 'bg-dark-700 hover:bg-dark-600 text-white'
                : 'bg-primary-500 hover:bg-primary-600 text-white'
            }`}
          >
            {status?.isWatching ? 'Pause' : 'Start Watching'}
          </button>
        </div>
      </div>

      {/* Auto-process toggle */}
      <div className="flex items-center justify-between p-4 bg-dark-800 rounded-lg border border-dark-700">
        <div>
          <p className="font-medium text-white">Auto-process new images</p>
          <p className="text-sm text-dark-400">
            Automatically scan new screenshots for sensitive data
          </p>
        </div>
        <button
          onClick={handleToggleAutoProcess}
          className={`relative w-12 h-6 rounded-full transition-colors ${
            config?.autoProcess ? 'bg-primary-500' : 'bg-dark-600'
          }`}
        >
          <span
            className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
              config?.autoProcess ? 'left-7' : 'left-1'
            }`}
          />
        </button>
      </div>

      {/* Watched Folders */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-white">Watched Folders</h3>
          <button
            onClick={handleAddFolder}
            disabled={addingFolder}
            className="flex items-center gap-2 px-3 py-1.5 bg-dark-700 hover:bg-dark-600 rounded-lg text-sm text-white transition-colors disabled:opacity-50"
          >
            {addingFolder ? (
              <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            )}
            Add Folder
          </button>
        </div>

        {config?.folders.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-dark-600 rounded-lg">
            <svg className="w-12 h-12 mx-auto text-dark-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <p className="text-dark-400">No folders configured</p>
            <p className="text-sm text-dark-500 mt-1">Add a folder to start watching for new screenshots</p>
          </div>
        ) : (
          <div className="space-y-2">
            {config?.folders.map((folder) => (
              <div
                key={folder.id}
                className={`p-3 rounded-lg border transition-colors ${
                  folder.enabled
                    ? 'bg-dark-800 border-dark-700'
                    : 'bg-dark-850 border-dark-750'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      onClick={() => handleToggleFolder(folder.id, !folder.enabled)}
                      className={`w-5 h-5 rounded border-2 flex-shrink-0 transition-colors ${
                        folder.enabled
                          ? 'bg-primary-500 border-primary-500'
                          : 'border-dark-500 hover:border-dark-400'
                      }`}
                    >
                      {folder.enabled && (
                        <svg className="w-full h-full text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`font-medium truncate ${folder.enabled ? 'text-white' : 'text-dark-400'}`}>
                        {getFileName(folder.path)}
                      </p>
                      <p className="text-xs text-dark-500 truncate">{folder.path}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <label className="flex items-center gap-1.5 text-xs text-dark-400">
                      <input
                        type="checkbox"
                        checked={folder.recursive}
                        onChange={(e) => handleToggleRecursive(folder.id, e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-dark-500 bg-dark-700 text-primary-500 focus:ring-primary-500 focus:ring-offset-0"
                      />
                      Recursive
                    </label>
                    <button
                      onClick={() => handleRemoveFolder(folder.id)}
                      className="p-1.5 rounded hover:bg-dark-700 text-dark-400 hover:text-red-400 transition-colors"
                      title="Remove folder"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity Log */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-white">Recent Activity</h3>
          {activityLog.length > 0 && (
            <button
              onClick={handleClearActivity}
              className="text-xs text-dark-400 hover:text-white transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {activityLog.length === 0 ? (
          <div className="p-4 text-center border border-dashed border-dark-600 rounded-lg">
            <p className="text-dark-400 text-sm">No recent activity</p>
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-1 bg-dark-850 rounded-lg border border-dark-700 p-2">
            {activityLog.map((activity) => (
              <div
                key={activity.id}
                className="flex items-start gap-2 p-2 rounded hover:bg-dark-800 transition-colors"
              >
                <div
                  className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                    activity.success === false
                      ? 'bg-red-500'
                      : activity.success === true
                      ? 'bg-green-500'
                      : 'bg-blue-500'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white truncate">{activity.message}</p>
                  <p className="text-xs text-dark-500">{formatTimestamp(activity.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Processing indicator */}
      {status?.processingJob && (
        <div className="p-3 bg-primary-500/10 border border-primary-500/30 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="animate-spin w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-primary-400 font-medium">Processing...</p>
              <p className="text-xs text-primary-300/70 truncate">{getFileName(status.processingJob)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WatcherSettings;
