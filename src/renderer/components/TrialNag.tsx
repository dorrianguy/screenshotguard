import React, { useEffect, useState } from 'react';
import { TrialLimits, TIER_INFO } from '../../shared/licenseTypes';

type NagLevel = 'none' | 'gentle' | 'urgent' | 'blocked';

interface TrialNagProps {
  onUpgradeClick?: () => void;
  onActivateClick?: () => void;
  onDismiss?: () => void;
}

function TrialNag({ onUpgradeClick, onActivateClick, onDismiss }: TrialNagProps) {
  const [trialStatus, setTrialStatus] = useState<TrialLimits | null>(null);
  const [nagLevel, setNagLevel] = useState<NagLevel>('none');
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTrialStatus();
  }, []);

  const loadTrialStatus = async () => {
    try {
      const [status, level] = await Promise.all([
        window.electronAPI.getTrialStatus(),
        window.electronAPI.getNagLevel(),
      ]);
      setTrialStatus(status);
      setNagLevel(level);
    } catch (error) {
      console.error('Failed to load trial status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    // Only allow dismissing gentle reminders
    if (nagLevel === 'gentle') {
      setDismissed(true);
      onDismiss?.();
    }
  };

  if (loading || nagLevel === 'none' || dismissed) {
    return null;
  }

  // Blocked state - cannot be dismissed
  if (nagLevel === 'blocked') {
    return (
      <div className="fixed inset-0 bg-dark-900/95 z-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-dark-800 rounded-2xl border border-dark-700 p-6 shadow-2xl">
          {/* Icon */}
          <div className="w-16 h-16 bg-red-500/20 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>

          {/* Title */}
          <h2 className="text-xl font-bold text-white text-center mb-2">
            Trial Expired
          </h2>

          {/* Description */}
          <p className="text-dark-400 text-center mb-6">
            Your trial has ended. Upgrade to continue protecting your screenshots with ScreenshotGuard.
          </p>

          {/* Stats */}
          {trialStatus && (
            <div className="bg-dark-700/50 rounded-lg p-4 mb-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-dark-400">Total redactions used</span>
                <span className="text-white font-medium">
                  {trialStatus.totalRedactions}
                </span>
              </div>
            </div>
          )}

          {/* Pricing */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-dark-700/50 rounded-lg p-3 text-center">
              <div className="text-sm text-dark-400 mb-1">{TIER_INFO.personal.name}</div>
              <div className="text-lg font-bold text-white">{TIER_INFO.personal.price}</div>
            </div>
            <div className="bg-primary-500/10 border border-primary-500/30 rounded-lg p-3 text-center">
              <div className="text-sm text-primary-400 mb-1">{TIER_INFO.team.name}</div>
              <div className="text-lg font-bold text-white">{TIER_INFO.team.price}</div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2">
            <button
              onClick={onUpgradeClick}
              className="w-full px-4 py-3 bg-primary-600 hover:bg-primary-500 text-white font-medium rounded-lg transition-colors"
            >
              Upgrade Now
            </button>
            <button
              onClick={onActivateClick}
              className="w-full px-4 py-2 text-dark-300 hover:text-white text-sm transition-colors"
            >
              I have a license key
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Urgent state - prominent banner, cannot easily dismiss
  if (nagLevel === 'urgent') {
    return (
      <div className="bg-gradient-to-r from-amber-500/20 to-red-500/20 border-b border-amber-500/30">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-amber-500/30 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg
                  className="w-4 h-4 text-amber-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-amber-200">
                  {trialStatus?.isGracePeriod ? (
                    <>Grace period: Only {trialStatus.redactionsRemaining} redaction{trialStatus.redactionsRemaining !== 1 ? 's' : ''} left!</>
                  ) : trialStatus?.daysRemaining === 0 ? (
                    <>Trial expires today!</>
                  ) : trialStatus?.daysRemaining === 1 ? (
                    <>Trial expires tomorrow!</>
                  ) : (
                    <>Only {trialStatus?.redactionsRemaining} redaction{trialStatus?.redactionsRemaining !== 1 ? 's' : ''} remaining!</>
                  )}
                </p>
                <p className="text-xs text-amber-300/70">
                  Upgrade now to continue protecting your screenshots
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onActivateClick}
                className="px-3 py-1.5 text-xs text-amber-200 hover:text-white transition-colors"
              >
                Enter Key
              </button>
              <button
                onClick={onUpgradeClick}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-dark-900 text-sm font-medium rounded-lg transition-colors"
              >
                Upgrade
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Gentle reminder - dismissible
  return (
    <div className="bg-dark-800/80 border-b border-dark-700">
      <div className="max-w-4xl mx-auto px-4 py-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 text-primary-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-sm text-dark-300">
              {trialStatus?.daysRemaining} day{trialStatus?.daysRemaining !== 1 ? 's' : ''} and{' '}
              {trialStatus?.redactionsRemaining} redaction{trialStatus?.redactionsRemaining !== 1 ? 's' : ''} left in your trial
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onUpgradeClick}
              className="px-3 py-1 text-xs text-primary-400 hover:text-primary-300 transition-colors"
            >
              See plans
            </button>
            <button
              onClick={handleDismiss}
              className="p-1 text-dark-500 hover:text-dark-300 transition-colors"
              aria-label="Dismiss"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrialNag;
