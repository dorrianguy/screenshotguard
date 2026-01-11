import React, { useState, useEffect } from 'react';

interface EcosystemAppStatus {
  name: string;
  displayName: string;
  installed: boolean;
  running: boolean;
  version?: string;
  path?: string;
  downloadUrl?: string;
}

interface EcosystemStatusData {
  clipboardGuard: EcosystemAppStatus;
  envGuard: EcosystemAppStatus;
  screenshotGuard: EcosystemAppStatus;
  sharedPatternsAvailable: boolean;
  sharedConfigAvailable: boolean;
}

interface EcosystemStatusProps {
  compact?: boolean;
  onInstallClick?: (appName: string, downloadUrl: string) => void;
}

function StatusBadge({
  status,
  label
}: {
  status: 'running' | 'installed' | 'not_installed';
  label: string;
}) {
  const colors = {
    running: 'bg-green-500/20 text-green-400 border-green-500/30',
    installed: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    not_installed: 'bg-dark-700 text-dark-400 border-dark-600',
  };

  return (
    <span className={`px-2 py-0.5 text-xs font-medium rounded-full border ${colors[status]}`}>
      {label}
    </span>
  );
}

function AppStatusCard({
  app,
  onInstallClick,
}: {
  app: EcosystemAppStatus;
  onInstallClick?: (downloadUrl: string) => void;
}) {
  const getStatus = (): 'running' | 'installed' | 'not_installed' => {
    if (app.running) return 'running';
    if (app.installed) return 'installed';
    return 'not_installed';
  };

  const getStatusLabel = (): string => {
    if (app.running) return 'Running';
    if (app.installed) return 'Installed';
    return 'Not Installed';
  };

  const getIcon = () => {
    switch (app.name) {
      case 'clipboardguard':
        return (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        );
      case 'envguard':
        return (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        );
      case 'screenshotguard':
        return (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        );
      default:
        return (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        );
    }
  };

  return (
    <div className={`p-4 rounded-lg border ${app.installed ? 'bg-dark-800 border-dark-700' : 'bg-dark-850 border-dark-750 border-dashed'}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${app.installed ? 'bg-primary-500/10 text-primary-400' : 'bg-dark-700 text-dark-400'}`}>
            {getIcon()}
          </div>
          <div>
            <h3 className="font-medium text-dark-100">{app.displayName}</h3>
            {app.version && (
              <span className="text-xs text-dark-500">v{app.version}</span>
            )}
          </div>
        </div>
        <StatusBadge status={getStatus()} label={getStatusLabel()} />
      </div>

      {!app.installed && app.downloadUrl && (
        <button
          onClick={() => onInstallClick?.(app.downloadUrl!)}
          className="w-full mt-2 px-3 py-2 text-sm font-medium text-primary-400 bg-primary-500/10 hover:bg-primary-500/20 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Install
        </button>
      )}

      {app.installed && app.name === 'clipboardguard' && !app.running && (
        <button
          onClick={() => window.electronAPI?.launchClipboardGuard?.()}
          className="w-full mt-2 px-3 py-2 text-sm font-medium text-dark-300 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Launch
        </button>
      )}
    </div>
  );
}

function EcosystemStatus({ compact = false, onInstallClick }: EcosystemStatusProps) {
  const [status, setStatus] = useState<EcosystemStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEcosystemStatus();

    // Refresh status every 30 seconds
    const interval = setInterval(loadEcosystemStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadEcosystemStatus = async () => {
    try {
      const ecosystemStatus = await window.electronAPI.getEcosystemStatus();
      setStatus(ecosystemStatus);
      setError(null);
    } catch (err) {
      console.error('Failed to load ecosystem status:', err);
      setError('Failed to load ecosystem status');
    } finally {
      setLoading(false);
    }
  };

  const handleInstallClick = (appName: string, downloadUrl: string) => {
    if (onInstallClick) {
      onInstallClick(appName, downloadUrl);
    } else {
      window.electronAPI.openExternal(downloadUrl);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-dark-400">
        <p>{error}</p>
        <button
          onClick={loadEcosystemStatus}
          className="mt-2 text-primary-400 hover:text-primary-300"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!status) {
    return null;
  }

  if (compact) {
    const installedCount = [
      status.clipboardGuard.installed,
      status.envGuard.installed,
      status.screenshotGuard.installed,
    ].filter(Boolean).length;

    const runningCount = [
      status.clipboardGuard.running,
      status.screenshotGuard.running,
    ].filter(Boolean).length;

    return (
      <div className="flex items-center gap-2 text-sm">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${runningCount > 0 ? 'bg-green-500' : 'bg-dark-500'}`}></span>
          <span className="text-dark-400">
            SecurityGuard Suite: {installedCount}/3 apps
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-dark-100">SecurityGuard Suite</h2>
          <p className="text-sm text-dark-400">Your complete security toolkit</p>
        </div>
        <div className="flex items-center gap-2">
          {status.sharedPatternsAvailable && (
            <span className="px-2 py-1 text-xs font-medium bg-green-500/10 text-green-400 rounded-full flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Patterns Synced
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AppStatusCard
          app={status.screenshotGuard}
          onInstallClick={() => {}}
        />
        <AppStatusCard
          app={status.clipboardGuard}
          onInstallClick={(url) => handleInstallClick('clipboardguard', url)}
        />
        <AppStatusCard
          app={status.envGuard}
          onInstallClick={(url) => handleInstallClick('envguard', url)}
        />
      </div>

      {(!status.clipboardGuard.installed || !status.envGuard.installed) && (
        <div className="p-4 bg-primary-500/5 border border-primary-500/20 rounded-lg">
          <div className="flex items-start gap-3">
            <div className="p-1.5 bg-primary-500/10 rounded-lg text-primary-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="font-medium text-dark-100">Complete Your Security Suite</h3>
              <p className="text-sm text-dark-400 mt-1">
                Install the missing apps to get complete protection across clipboard, environment files, and screenshots.
              </p>
              <ul className="mt-2 space-y-1 text-sm text-dark-300">
                {!status.clipboardGuard.installed && (
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-primary-400 rounded-full"></span>
                    ClipboardGuard: Protects sensitive data in your clipboard
                  </li>
                )}
                {!status.envGuard.installed && (
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-primary-400 rounded-full"></span>
                    EnvGuard: Scans environment files and code for exposed secrets
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EcosystemStatus;
