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

interface EcosystemOnboardingProps {
  onDismiss?: () => void;
  onComplete?: () => void;
}

const APP_BENEFITS = {
  clipboardguard: {
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
    title: 'ClipboardGuard',
    tagline: 'Protect Your Clipboard',
    benefits: [
      'Automatically detects secrets copied to clipboard',
      'Warns before pasting sensitive data publicly',
      'Shared pattern detection with ScreenshotGuard',
      'Clipboard history with sensitive data filtering',
    ],
    installCommand: 'Download from GitHub Releases',
  },
  envguard: {
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
    title: 'EnvGuard',
    tagline: 'Secure Your Code',
    benefits: [
      'Scans .env files for exposed secrets',
      'Pre-commit hooks to prevent secret leaks',
      'IDE integration for real-time detection',
      'Share custom patterns with ScreenshotGuard',
    ],
    installCommand: 'npm install -g envguard',
  },
};

function OnboardingStep({
  app,
  isInstalled,
  onInstall,
}: {
  app: 'clipboardguard' | 'envguard';
  isInstalled: boolean;
  onInstall: () => void;
}) {
  const info = APP_BENEFITS[app];

  return (
    <div className={`p-6 rounded-xl border transition-all ${
      isInstalled
        ? 'bg-green-500/5 border-green-500/20'
        : 'bg-dark-800 border-dark-700 hover:border-primary-500/30'
    }`}>
      <div className="flex items-start gap-4">
        <div className={`p-3 rounded-xl ${
          isInstalled
            ? 'bg-green-500/10 text-green-400'
            : 'bg-primary-500/10 text-primary-400'
        }`}>
          {info.icon}
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-lg font-semibold text-dark-100">{info.title}</h3>
            {isInstalled && (
              <span className="px-2 py-0.5 text-xs font-medium bg-green-500/20 text-green-400 rounded-full flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Installed
              </span>
            )}
          </div>

          <p className="text-dark-400 text-sm mb-4">{info.tagline}</p>

          <ul className="space-y-2 mb-4">
            {info.benefits.map((benefit, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-dark-300">
                <svg className="w-4 h-4 mt-0.5 text-primary-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {benefit}
              </li>
            ))}
          </ul>

          {!isInstalled && (
            <div className="flex items-center gap-3">
              <button
                onClick={onInstall}
                className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white font-medium rounded-lg transition-colors flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Install Now
              </button>
              <code className="px-2 py-1 bg-dark-900 text-dark-400 rounded text-xs font-mono">
                {info.installCommand}
              </code>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EcosystemOnboarding({ onDismiss, onComplete }: EcosystemOnboardingProps) {
  const [status, setStatus] = useState<EcosystemStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    loadStatus();

    // Check localStorage for dismissed state
    const isDismissed = localStorage.getItem('ecosystem-onboarding-dismissed');
    if (isDismissed === 'true') {
      setDismissed(true);
    }
  }, []);

  useEffect(() => {
    // Check if all apps are installed
    if (status?.clipboardGuard.installed && status?.envGuard.installed) {
      onComplete?.();
    }
  }, [status, onComplete]);

  const loadStatus = async () => {
    try {
      const ecosystemStatus = await window.electronAPI.getEcosystemStatus();
      setStatus(ecosystemStatus);
    } catch (err) {
      console.error('Failed to load ecosystem status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem('ecosystem-onboarding-dismissed', 'true');
    onDismiss?.();
  };

  const handleInstall = (downloadUrl: string) => {
    window.electronAPI.openExternal(downloadUrl);
  };

  // Don't show if dismissed or all apps installed
  if (dismissed || (status?.clipboardGuard.installed && status?.envGuard.installed)) {
    return null;
  }

  if (loading) {
    return (
      <div className="bg-dark-850 rounded-xl p-8 animate-pulse">
        <div className="h-8 bg-dark-700 rounded w-1/3 mb-4"></div>
        <div className="h-4 bg-dark-700 rounded w-2/3 mb-8"></div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-48 bg-dark-800 rounded-xl"></div>
          <div className="h-48 bg-dark-800 rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (!status) {
    return null;
  }

  return (
    <div className="bg-gradient-to-br from-dark-850 to-dark-900 rounded-xl border border-dark-700 overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-dark-700">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary-500/10 rounded-xl">
              <svg className="w-8 h-8 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-dark-100">Complete Your SecurityGuard Suite</h2>
              <p className="text-dark-400 mt-1">
                Get comprehensive protection across your entire development workflow
              </p>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="p-2 text-dark-400 hover:text-dark-200 hover:bg-dark-700 rounded-lg transition-colors"
            title="Dismiss"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Progress indicator */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-dark-400">Installation Progress</span>
            <span className="text-dark-300">
              {[status.clipboardGuard.installed, status.envGuard.installed].filter(Boolean).length + 1} / 3 apps
            </span>
          </div>
          <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-500 to-primary-400 rounded-full transition-all duration-500"
              style={{
                width: `${((([status.clipboardGuard.installed, status.envGuard.installed].filter(Boolean).length + 1) / 3) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* App Cards */}
      <div className="p-6 space-y-4">
        {!status.clipboardGuard.installed && (
          <OnboardingStep
            app="clipboardguard"
            isInstalled={status.clipboardGuard.installed}
            onInstall={() => handleInstall(status.clipboardGuard.downloadUrl || '')}
          />
        )}

        {!status.envGuard.installed && (
          <OnboardingStep
            app="envguard"
            isInstalled={status.envGuard.installed}
            onInstall={() => handleInstall(status.envGuard.downloadUrl || '')}
          />
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-4 bg-dark-900/50 border-t border-dark-700">
        <div className="flex items-center justify-between">
          <p className="text-sm text-dark-500">
            All apps share detection patterns for consistent protection
          </p>
          <button
            onClick={handleDismiss}
            className="text-sm text-dark-400 hover:text-dark-200 transition-colors"
          >
            Remind me later
          </button>
        </div>
      </div>
    </div>
  );
}

export default EcosystemOnboarding;
