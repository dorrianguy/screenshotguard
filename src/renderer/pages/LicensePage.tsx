import React, { useEffect, useState } from 'react';
import {
  LicenseTier,
  TrialLimits,
  LicenseFeature,
  TIER_INFO,
  TIER_FEATURES,
} from '../../shared/licenseTypes';

interface LicenseDisplayInfo {
  tier: LicenseTier;
  email?: string;
  expiresAt?: number;
  daysUntilExpiry?: number;
  isValid: boolean;
  isTrial: boolean;
  organization?: string;
}

function LicensePage() {
  const [licenseInfo, setLicenseInfo] = useState<LicenseDisplayInfo | null>(null);
  const [trialStatus, setTrialStatus] = useState<TrialLimits | null>(null);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);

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

  const handleActivateLicenseKey = async () => {
    if (!licenseKey.trim()) {
      setError('Please enter a license key');
      return;
    }

    setActivating(true);
    setError(null);

    try {
      const result = await window.electronAPI.activateLicense(licenseKey.trim());
      if (result.success) {
        await loadLicenseInfo();
        setLicenseKey('');
        setShowKeyInput(false);
      } else {
        setError(result.error || 'Failed to activate license');
      }
    } catch (error) {
      setError('An error occurred while activating the license');
    } finally {
      setActivating(false);
    }
  };

  const handleLoadLicenseFile = async () => {
    setActivating(true);
    setError(null);

    try {
      const result = await window.electronAPI.activateLicenseFromFile();
      if (result.success) {
        await loadLicenseInfo();
        setShowKeyInput(false);
      } else {
        setError(result.error || 'Failed to load license file');
      }
    } catch (error) {
      setError('An error occurred while loading the license file');
    } finally {
      setActivating(false);
    }
  };

  const handleDeactivate = async () => {
    if (!confirm('Are you sure you want to deactivate your license? You will return to trial mode.')) {
      return;
    }

    try {
      await window.electronAPI.deactivateLicense();
      await loadLicenseInfo();
    } catch (error) {
      console.error('Failed to deactivate license:', error);
    }
  };

  const handlePurchase = (tier: LicenseTier) => {
    // Open purchase page in browser
    const urls: Record<LicenseTier, string> = {
      trial: '',
      personal: 'https://screenshotguard.com/buy/personal',
      team: 'https://screenshotguard.com/buy/team',
      enterprise: 'https://screenshotguard.com/contact',
    };
    if (urls[tier]) {
      window.electronAPI.openExternal(urls[tier]);
    }
  };

  const FeatureCheck = ({ available }: { available: boolean }) => (
    <span className={available ? 'text-emerald-400' : 'text-dark-600'}>
      {available ? (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      )}
    </span>
  );

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const tierInfo = licenseInfo ? TIER_INFO[licenseInfo.tier] : TIER_INFO.trial;
  const isTrial = licenseInfo?.isTrial ?? true;
  const isValid = licenseInfo?.isValid ?? (trialStatus ? !trialStatus.isExpired : false);

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-4xl mx-auto p-6 pb-24">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white mb-2">License Management</h1>
          <p className="text-dark-400">
            Manage your ScreenshotGuard license and subscription
          </p>
        </div>

        {/* Current License Status */}
        <div className="bg-dark-800 rounded-xl border border-dark-700 p-6 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                  isTrial
                    ? isValid
                      ? 'bg-amber-500/20'
                      : 'bg-red-500/20'
                    : 'bg-emerald-500/20'
                }`}
              >
                {isTrial ? (
                  <svg
                    className={`w-7 h-7 ${isValid ? 'text-amber-400' : 'text-red-400'}`}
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
                    className="w-7 h-7 text-emerald-400"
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
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white">{tierInfo.name}</h2>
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
                <p className="text-dark-400">{tierInfo.description}</p>
              </div>
            </div>

            {!isTrial && isValid && (
              <button
                onClick={handleDeactivate}
                className="text-sm text-dark-500 hover:text-red-400 transition-colors"
              >
                Deactivate
              </button>
            )}
          </div>

          {/* License Details */}
          {!isTrial && licenseInfo && (
            <div className="grid grid-cols-2 gap-4 mb-6">
              {licenseInfo.email && (
                <div>
                  <div className="text-xs text-dark-500 mb-1">Licensed To</div>
                  <div className="text-sm text-dark-200">{licenseInfo.email}</div>
                </div>
              )}
              {licenseInfo.organization && (
                <div>
                  <div className="text-xs text-dark-500 mb-1">Organization</div>
                  <div className="text-sm text-dark-200">{licenseInfo.organization}</div>
                </div>
              )}
              {licenseInfo.expiresAt && (
                <div>
                  <div className="text-xs text-dark-500 mb-1">Expires</div>
                  <div className="text-sm text-dark-200">
                    {new Date(licenseInfo.expiresAt).toLocaleDateString()}
                    {licenseInfo.daysUntilExpiry && (
                      <span className={`ml-2 ${licenseInfo.daysUntilExpiry <= 30 ? 'text-amber-400' : 'text-dark-400'}`}>
                        ({licenseInfo.daysUntilExpiry} days)
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Trial Status */}
          {isTrial && trialStatus && (
            <div className="bg-dark-700/50 rounded-lg p-4 mb-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-dark-500 mb-1">Days Remaining</div>
                  <div className="flex items-center gap-2">
                    <span className={`text-2xl font-bold ${trialStatus.daysRemaining <= 1 ? 'text-red-400' : trialStatus.daysRemaining <= 3 ? 'text-amber-400' : 'text-white'}`}>
                      {trialStatus.daysRemaining}
                    </span>
                    <span className="text-dark-500">/ 7</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-dark-500 mb-1">Redactions Remaining</div>
                  <div className="flex items-center gap-2">
                    <span className={`text-2xl font-bold ${trialStatus.redactionsRemaining <= 5 ? 'text-red-400' : trialStatus.redactionsRemaining <= 15 ? 'text-amber-400' : 'text-white'}`}>
                      {trialStatus.redactionsRemaining}
                    </span>
                    <span className="text-dark-500">/ 50</span>
                  </div>
                </div>
              </div>
              {trialStatus.isGracePeriod && (
                <div className="mt-3 pt-3 border-t border-dark-600">
                  <span className="text-amber-400 text-sm">You are in the grace period</span>
                </div>
              )}
            </div>
          )}

          {/* Activate License */}
          {(isTrial || !isValid) && (
            <div>
              {!showKeyInput ? (
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowKeyInput(true)}
                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 text-dark-200 text-sm font-medium rounded-lg transition-colors"
                  >
                    Enter License Key
                  </button>
                  <button
                    onClick={handleLoadLicenseFile}
                    disabled={activating}
                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 text-dark-200 text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
                  >
                    Load License File
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <input
                      type="text"
                      value={licenseKey}
                      onChange={(e) => setLicenseKey(e.target.value)}
                      placeholder="Paste your license key here..."
                      className="w-full px-4 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-red-400">{error}</p>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={handleActivateLicenseKey}
                      disabled={activating}
                      className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
                    >
                      {activating ? 'Activating...' : 'Activate'}
                    </button>
                    <button
                      onClick={() => {
                        setShowKeyInput(false);
                        setLicenseKey('');
                        setError(null);
                      }}
                      className="px-4 py-2 text-dark-400 hover:text-dark-200 text-sm transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pricing Tiers */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-white mb-4">Available Plans</h2>
          <div className="grid grid-cols-3 gap-4">
            {(['personal', 'team', 'enterprise'] as LicenseTier[]).map((tier) => {
              const info = TIER_INFO[tier];
              const features = TIER_FEATURES[tier];
              const isCurrent = licenseInfo?.tier === tier;

              return (
                <div
                  key={tier}
                  className={`bg-dark-800 rounded-xl border p-5 ${
                    tier === 'team'
                      ? 'border-primary-500/50 ring-1 ring-primary-500/20'
                      : 'border-dark-700'
                  }`}
                >
                  {tier === 'team' && (
                    <div className="text-xs font-medium text-primary-400 mb-2">Most Popular</div>
                  )}
                  <h3 className="text-lg font-bold text-white mb-1">{info.name}</h3>
                  <div className="text-2xl font-bold text-white mb-2">{info.price}</div>
                  <p className="text-sm text-dark-400 mb-4">{info.description}</p>

                  <ul className="space-y-2 mb-4">
                    {features.slice(0, 5).map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-dark-300">
                        <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        {feature.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => handlePurchase(tier)}
                    disabled={isCurrent}
                    className={`w-full px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                      isCurrent
                        ? 'bg-dark-700 text-dark-500 cursor-not-allowed'
                        : tier === 'team'
                        ? 'bg-primary-600 hover:bg-primary-500 text-white'
                        : 'bg-dark-700 hover:bg-dark-600 text-dark-200'
                    }`}
                  >
                    {isCurrent ? 'Current Plan' : tier === 'enterprise' ? 'Contact Sales' : 'Upgrade'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Feature Comparison */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4">Feature Comparison</h2>
          <div className="bg-dark-800 rounded-xl border border-dark-700 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-700">
                  <th className="text-left py-3 px-4 text-sm font-medium text-dark-400">Feature</th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-dark-400">Trial</th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-dark-400">Personal</th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-dark-400">Team</th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-dark-400">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { feature: 'basic_redaction' as LicenseFeature, name: 'Basic Redaction' },
                  { feature: 'unlimited_redactions' as LicenseFeature, name: 'Unlimited Redactions' },
                  { feature: 'cloud_ai' as LicenseFeature, name: 'Cloud AI Detection' },
                  { feature: 'shared_patterns' as LicenseFeature, name: 'Shared Patterns' },
                  { feature: 'priority_support' as LicenseFeature, name: 'Priority Support' },
                  { feature: 'multi_device' as LicenseFeature, name: 'Multi-Device' },
                  { feature: 'sso' as LicenseFeature, name: 'Single Sign-On' },
                  { feature: 'audit_logs' as LicenseFeature, name: 'Audit Logs' },
                  { feature: 'custom_patterns_api' as LicenseFeature, name: 'Custom Patterns API' },
                ].map(({ feature, name }) => (
                  <tr key={feature} className="border-b border-dark-700/50 last:border-0">
                    <td className="py-3 px-4 text-sm text-dark-200">{name}</td>
                    <td className="text-center py-3 px-4">
                      <FeatureCheck available={TIER_FEATURES.trial.includes(feature)} />
                    </td>
                    <td className="text-center py-3 px-4">
                      <FeatureCheck available={TIER_FEATURES.personal.includes(feature)} />
                    </td>
                    <td className="text-center py-3 px-4">
                      <FeatureCheck available={TIER_FEATURES.team.includes(feature)} />
                    </td>
                    <td className="text-center py-3 px-4">
                      <FeatureCheck available={TIER_FEATURES.enterprise.includes(feature)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LicensePage;
