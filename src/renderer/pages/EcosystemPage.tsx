import React, { useState, useEffect } from 'react';
import EcosystemStatus from '../components/EcosystemStatus';
import EcosystemOnboarding from '../components/EcosystemOnboarding';

interface EcosystemPageProps {
  onPatternImport?: (patterns: any[]) => void;
}

function EcosystemPage({ onPatternImport }: EcosystemPageProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    clipboardGuard: boolean;
    envGuard: boolean;
    sharedFile: boolean;
  } | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [importedPatterns, setImportedPatterns] = useState<any[]>([]);

  const handleSyncPatterns = async () => {
    setIsSyncing(true);
    setSyncResult(null);

    try {
      const result = await window.electronAPI.syncAllPatterns();
      setSyncResult(result);

      // Show result for a few seconds
      setTimeout(() => {
        setSyncResult(null);
      }, 5000);
    } catch (error) {
      console.error('Failed to sync patterns:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportEnvGuardPatterns = async () => {
    try {
      const patterns = await window.electronAPI.importEnvGuardPatterns();
      setImportedPatterns(patterns);
      onPatternImport?.(patterns);
    } catch (error) {
      console.error('Failed to import EnvGuard patterns:', error);
    }
  };

  const handleViewSharedPatterns = async () => {
    try {
      const patterns = await window.electronAPI.getSharedPatterns();
      console.log('Shared patterns:', patterns);
      // Could open a modal here to display shared patterns
    } catch (error) {
      console.error('Failed to get shared patterns:', error);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-dark-100">SecurityGuard Suite</h1>
          <p className="text-dark-400 mt-1">
            Manage your complete security toolkit across clipboard, environment files, and screenshots
          </p>
        </div>

        {/* Onboarding Banner */}
        {showOnboarding && (
          <EcosystemOnboarding
            onDismiss={() => setShowOnboarding(false)}
            onComplete={() => setShowOnboarding(false)}
          />
        )}

        {/* Ecosystem Status */}
        <div className="bg-dark-850 rounded-xl border border-dark-700 p-6">
          <EcosystemStatus />
        </div>

        {/* Pattern Sync Section */}
        <div className="bg-dark-850 rounded-xl border border-dark-700 p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-dark-100">Pattern Synchronization</h2>
              <p className="text-sm text-dark-400 mt-1">
                Share detection patterns across all SecurityGuard Suite apps
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Sync All Patterns */}
            <button
              onClick={handleSyncPatterns}
              disabled={isSyncing}
              className="p-4 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded-lg text-left transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary-500/10 rounded-lg text-primary-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <span className="font-medium text-dark-100">
                  {isSyncing ? 'Syncing...' : 'Sync All Patterns'}
                </span>
              </div>
              <p className="text-xs text-dark-400 ml-12">
                Share your ScreenshotGuard patterns with ClipboardGuard and EnvGuard
              </p>
            </button>

            {/* Import from EnvGuard */}
            <button
              onClick={handleImportEnvGuardPatterns}
              className="p-4 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded-lg text-left transition-colors"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                </div>
                <span className="font-medium text-dark-100">Import EnvGuard Patterns</span>
              </div>
              <p className="text-xs text-dark-400 ml-12">
                Import pattern definitions from EnvGuard configuration
              </p>
            </button>

            {/* View Shared Patterns */}
            <button
              onClick={handleViewSharedPatterns}
              className="p-4 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded-lg text-left transition-colors"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-green-500/10 rounded-lg text-green-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <span className="font-medium text-dark-100">View Shared Patterns</span>
              </div>
              <p className="text-xs text-dark-400 ml-12">
                View patterns shared across the SecurityGuard Suite
              </p>
            </button>

            {/* Sync with ClipboardGuard */}
            <button
              onClick={async () => {
                await window.electronAPI.syncPatternsWithClipboardGuard();
              }}
              className="p-4 bg-dark-800 hover:bg-dark-700 border border-dark-600 rounded-lg text-left transition-colors"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-yellow-500/10 rounded-lg text-yellow-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <span className="font-medium text-dark-100">Sync to ClipboardGuard</span>
              </div>
              <p className="text-xs text-dark-400 ml-12">
                Push patterns to ClipboardGuard for clipboard protection
              </p>
            </button>
          </div>

          {/* Sync Result */}
          {syncResult && (
            <div className="mt-4 p-4 bg-dark-900 rounded-lg border border-dark-600">
              <h3 className="font-medium text-dark-100 mb-2">Sync Results</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  {syncResult.clipboardGuard ? (
                    <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                  <span className={syncResult.clipboardGuard ? 'text-dark-200' : 'text-dark-500'}>
                    ClipboardGuard: {syncResult.clipboardGuard ? 'Synced' : 'Not available'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {syncResult.envGuard ? (
                    <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                  <span className={syncResult.envGuard ? 'text-dark-200' : 'text-dark-500'}>
                    EnvGuard: {syncResult.envGuard ? 'Synced' : 'Not available'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {syncResult.sharedFile ? (
                    <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                  <span className={syncResult.sharedFile ? 'text-dark-200' : 'text-dark-500'}>
                    Shared patterns file: {syncResult.sharedFile ? 'Updated' : 'Failed'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Imported Patterns */}
          {importedPatterns.length > 0 && (
            <div className="mt-4 p-4 bg-dark-900 rounded-lg border border-dark-600">
              <h3 className="font-medium text-dark-100 mb-2">
                Imported {importedPatterns.length} patterns from EnvGuard
              </h3>
              <ul className="space-y-1 text-sm text-dark-400">
                {importedPatterns.slice(0, 5).map((pattern, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-primary-400 rounded-full"></span>
                    {pattern.name}
                  </li>
                ))}
                {importedPatterns.length > 5 && (
                  <li className="text-dark-500">
                    ...and {importedPatterns.length - 5} more
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Shared Data Location */}
        <div className="bg-dark-850 rounded-xl border border-dark-700 p-6">
          <h2 className="text-lg font-semibold text-dark-100 mb-4">Shared Data Location</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg">
              <div>
                <p className="text-sm font-medium text-dark-200">Ecosystem Directory</p>
                <p className="text-xs text-dark-500 font-mono">~/.securityguard/</p>
              </div>
              <button
                onClick={() => window.electronAPI.openExternal('file://' + (process.env.HOME || process.env.USERPROFILE) + '/.securityguard')}
                className="px-3 py-1.5 text-xs font-medium text-dark-300 bg-dark-700 hover:bg-dark-600 rounded transition-colors"
              >
                Open Folder
              </button>
            </div>
            <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg">
              <div>
                <p className="text-sm font-medium text-dark-200">Shared Patterns</p>
                <p className="text-xs text-dark-500 font-mono">~/.securityguard/patterns.json</p>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg">
              <div>
                <p className="text-sm font-medium text-dark-200">Shared Config</p>
                <p className="text-xs text-dark-500 font-mono">~/.securityguard/config.json</p>
              </div>
            </div>
          </div>
        </div>

        {/* About SecurityGuard Suite */}
        <div className="bg-gradient-to-br from-primary-500/5 to-dark-850 rounded-xl border border-primary-500/20 p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary-500/10 rounded-xl">
              <svg className="w-8 h-8 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark-100">About SecurityGuard Suite</h2>
              <p className="text-sm text-dark-400 mt-2">
                SecurityGuard Suite is a comprehensive security toolkit that protects your sensitive data
                across your entire development workflow. The suite includes:
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li className="flex items-start gap-2 text-dark-300">
                  <span className="w-1.5 h-1.5 bg-primary-400 rounded-full mt-2"></span>
                  <span><strong>ScreenshotGuard</strong> - Automatically detects and redacts secrets in screenshots</span>
                </li>
                <li className="flex items-start gap-2 text-dark-300">
                  <span className="w-1.5 h-1.5 bg-primary-400 rounded-full mt-2"></span>
                  <span><strong>ClipboardGuard</strong> - Monitors your clipboard for sensitive data leaks</span>
                </li>
                <li className="flex items-start gap-2 text-dark-300">
                  <span className="w-1.5 h-1.5 bg-primary-400 rounded-full mt-2"></span>
                  <span><strong>EnvGuard</strong> - Scans code and config files for exposed secrets</span>
                </li>
              </ul>
              <p className="text-sm text-dark-400 mt-3">
                All apps share detection patterns and configuration for consistent protection across your workflow.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EcosystemPage;
