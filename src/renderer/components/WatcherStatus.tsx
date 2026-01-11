import React, { useState, useEffect } from 'react';

interface WatcherStatus {
  isWatching: boolean;
  watchedFolderCount: number;
  pendingJobs: number;
  processingJob?: string;
}

interface WatcherStatusProps {
  onClick?: () => void;
  compact?: boolean;
}

/**
 * Small status indicator for the file watcher
 * Can be used in the tray, sidebar, or status bar
 */
export function WatcherStatus({ onClick, compact = false }: WatcherStatusProps) {
  const [status, setStatus] = useState<WatcherStatus | null>(null);

  useEffect(() => {
    loadStatus();
    setupListeners();

    // Poll status periodically as a fallback
    const interval = setInterval(loadStatus, 5000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const loadStatus = async () => {
    try {
      const statusData = await window.electronAPI.watcherGetStatus();
      setStatus(statusData);
    } catch (error) {
      console.error('Failed to load watcher status:', error);
    }
  };

  const setupListeners = () => {
    window.electronAPI.onWatcherStatusChange?.((newStatus: WatcherStatus) => {
      setStatus(newStatus);
    });
  };

  const handleClick = async () => {
    if (onClick) {
      onClick();
    } else {
      // Toggle watching state
      try {
        if (status?.isWatching) {
          await window.electronAPI.watcherStop();
        } else {
          await window.electronAPI.watcherStart();
        }
        loadStatus();
      } catch (error) {
        console.error('Failed to toggle watcher:', error);
      }
    }
  };

  const getTooltip = () => {
    if (!status) return 'File watcher loading...';
    if (status.isWatching) {
      let tooltip = `Watching ${status.watchedFolderCount} folder(s)`;
      if (status.pendingJobs > 0) {
        tooltip += ` - ${status.pendingJobs} pending`;
      }
      if (status.processingJob) {
        tooltip += ' - Processing...';
      }
      return tooltip;
    }
    return 'File watcher paused - Click to start';
  };

  if (compact) {
    return (
      <button
        onClick={handleClick}
        title={getTooltip()}
        className="relative p-1.5 rounded hover:bg-dark-700 transition-colors group"
      >
        {/* Eye icon with status indicator */}
        <svg
          className={`w-4 h-4 transition-colors ${
            status?.isWatching ? 'text-primary-400' : 'text-dark-400 group-hover:text-dark-300'
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
          />
        </svg>

        {/* Status dot */}
        <span
          className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-dark-900 ${
            status?.isWatching
              ? status?.processingJob
                ? 'bg-yellow-500 animate-pulse'
                : 'bg-green-500'
              : 'bg-dark-500'
          }`}
        />
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      title={getTooltip()}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
        status?.isWatching
          ? 'bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/30'
          : 'bg-dark-800 hover:bg-dark-700 border border-dark-700'
      }`}
    >
      {/* Status indicator */}
      <div className="relative">
        <div
          className={`w-2.5 h-2.5 rounded-full ${
            status?.isWatching
              ? status?.processingJob
                ? 'bg-yellow-500 animate-pulse'
                : 'bg-green-500'
              : 'bg-dark-500'
          }`}
        />
        {status?.isWatching && !status?.processingJob && (
          <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-green-500 animate-ping opacity-75" />
        )}
      </div>

      {/* Label */}
      <span className={`text-sm font-medium ${status?.isWatching ? 'text-primary-400' : 'text-dark-400'}`}>
        {status?.isWatching ? 'Watching' : 'Paused'}
      </span>

      {/* Processing indicator */}
      {status?.processingJob && (
        <div className="animate-spin w-3 h-3 border border-primary-400 border-t-transparent rounded-full" />
      )}

      {/* Pending count badge */}
      {status?.pendingJobs && status.pendingJobs > 0 && (
        <span className="px-1.5 py-0.5 text-xs font-medium bg-primary-500/20 text-primary-400 rounded-full">
          {status.pendingJobs}
        </span>
      )}
    </button>
  );
}

/**
 * Minimal icon-only status indicator
 */
export function WatcherStatusIcon({ onClick }: { onClick?: () => void }) {
  const [status, setStatus] = useState<WatcherStatus | null>(null);

  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadStatus = async () => {
    try {
      const statusData = await window.electronAPI.watcherGetStatus();
      setStatus(statusData);
    } catch (error) {
      console.error('Failed to load watcher status:', error);
    }
  };

  return (
    <button
      onClick={onClick}
      className="relative flex items-center justify-center w-6 h-6"
      title={status?.isWatching ? 'File watcher active' : 'File watcher paused'}
    >
      <div
        className={`w-2 h-2 rounded-full transition-colors ${
          status?.isWatching
            ? status?.processingJob
              ? 'bg-yellow-500'
              : 'bg-green-500'
            : 'bg-dark-500'
        }`}
      />
      {status?.isWatching && !status?.processingJob && (
        <div
          className="absolute w-2 h-2 rounded-full bg-green-500 animate-ping"
          style={{ animationDuration: '2s' }}
        />
      )}
    </button>
  );
}

export default WatcherStatus;
