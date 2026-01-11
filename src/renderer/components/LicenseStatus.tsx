import React, { useEffect, useState } from 'react';
import { LicenseTier, TrialLimits, TIER_INFO } from '../../shared/licenseTypes';

interface LicenseStatusProps {
  onUpgradeClick?: () => void;
  onActivateClick?: () => void;
  compact?: boolean;
}

interface LicenseDisplayInfo {
  tier: LicenseTier;
  email?: string;
  expiresAt?: number;
  daysUntilExpiry?: number;
  isValid: boolean;
  isTrial: boolean;
  organization?: string;
}

function LicenseStatus({ onUpgradeClick, onActivateClick, compact = false }: LicenseStatusProps) {
  const [licenseInfo, setLicenseInfo] = useState<LicenseDisplayInfo | null>(null);
  const [trialStatus, setTrialStatus] = useState<TrialLimits | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLicenseInfo();
  }, []);

  const loadLicenseInfo = async () => {
    try {
      const [info, trial] = await Promise.all([
        window.electronAPI.getLicenseInfo(),
        window.electronAPI.getTrialStatus(),
      ]);
      setLicenseInfo(info);
      setTrialStatus(trial);
    } catch (error) {
      console.error('Failed to load license info:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={`animate-pulse ${compact ? 'h-6' : 'h-12'} bg-dark-700 rounded`} />
    );
  }

  const tierInfo = licenseInfo ? TIER_INFO[licenseInfo.tier] : TIER_INFO.trial;
  const isTrial = licenseInfo?.isTrial ?? true;
  const isValid = licenseInfo?.isValid ?? (trialStatus ? !trialStatus.isExpired : false);

  // Compact version for sidebar/header
  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <span
          className={`px-2 py-0.5 text-xs font-medium rounded ${
            isTrial
              ? isValid
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-red-500/20 text-red-400'
              : 'bg-emerald-500/20 text-emerald-400'
          }`}
        >
          {tierInfo.name}
        </span>
        {isTrial && trialStatus && isValid && (
          <span className="text-xs text-dark-400">
            {trialStatus.daysRemaining}d / {trialStatus.redactionsRemaining}r left
          </span>
        )}
      </div>
    );
  }

  // Full version
  return (
    <div className="bg-dark-800 rounded-xl border border-dark-700 p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              isTrial
                ? isValid
                  ? 'bg-amber-500/20'
                  : 'bg-red-500/20'
                : 'bg-emerald-500/20'
            }`}
          >
            {isTrial ? (
              <svg
                className={`w-5 h-5 ${isValid ? 'text-amber-400' : 'text-red-400'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 text-emerald-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-white font-medium">{tierInfo.name}</h3>
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded ${
                  isValid
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-red-500/20 text-red-400'
                }`}
              >
                {isValid ? 'Active' : 'Expired'}
              </span>
            </div>
            <p className="text-sm text-dark-400">{tierInfo.description}</p>
          </div>
        </div>
      </div>

      {/* Trial Status */}
      {isTrial && trialStatus && (
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-dark-400">Trial Progress</span>
            {trialStatus.isGracePeriod && (
              <span className="text-amber-400 text-xs">Grace Period</span>
            )}
          </div>

          {/* Days Progress */}
          <div className="mb-2">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-dark-500">Days</span>
              <span className="text-dark-400">
                {trialStatus.daysRemaining} / 7 remaining
              </span>
            </div>
            <div className="h-1.5 bg-dark-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  trialStatus.daysRemaining <= 1
                    ? 'bg-red-500'
                    : trialStatus.daysRemaining <= 3
                    ? 'bg-amber-500'
                    : 'bg-primary-500'
                }`}
                style={{ width: `${(trialStatus.daysRemaining / 7) * 100}%` }}
              />
            </div>
          </div>

          {/* Redactions Progress */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-dark-500">Redactions</span>
              <span className="text-dark-400">
                {trialStatus.redactionsRemaining} / 50 remaining
              </span>
            </div>
            <div className="h-1.5 bg-dark-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  trialStatus.redactionsRemaining <= 5
                    ? 'bg-red-500'
                    : trialStatus.redactionsRemaining <= 15
                    ? 'bg-amber-500'
                    : 'bg-primary-500'
                }`}
                style={{ width: `${(trialStatus.redactionsRemaining / 50) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* License Info (for paid licenses) */}
      {!isTrial && licenseInfo && (
        <div className="mb-4 space-y-2 text-sm">
          {licenseInfo.email && (
            <div className="flex items-center justify-between">
              <span className="text-dark-400">Licensed to</span>
              <span className="text-dark-200">{licenseInfo.email}</span>
            </div>
          )}
          {licenseInfo.organization && (
            <div className="flex items-center justify-between">
              <span className="text-dark-400">Organization</span>
              <span className="text-dark-200">{licenseInfo.organization}</span>
            </div>
          )}
          {licenseInfo.daysUntilExpiry && (
            <div className="flex items-center justify-between">
              <span className="text-dark-400">Expires in</span>
              <span
                className={
                  licenseInfo.daysUntilExpiry <= 30
                    ? 'text-amber-400'
                    : 'text-dark-200'
                }
              >
                {licenseInfo.daysUntilExpiry} days
              </span>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2">
        {isTrial || !isValid ? (
          <>
            <button
              onClick={onUpgradeClick}
              className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Upgrade Now
            </button>
            <button
              onClick={onActivateClick}
              className="px-4 py-2 bg-dark-700 hover:bg-dark-600 text-dark-200 text-sm font-medium rounded-lg transition-colors"
            >
              Enter Key
            </button>
          </>
        ) : (
          <button
            onClick={onActivateClick}
            className="px-4 py-2 bg-dark-700 hover:bg-dark-600 text-dark-200 text-sm font-medium rounded-lg transition-colors"
          >
            Manage License
          </button>
        )}
      </div>
    </div>
  );
}

export default LicenseStatus;
