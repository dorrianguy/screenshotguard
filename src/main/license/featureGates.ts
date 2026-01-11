/**
 * Feature Gates - Control access to features based on license tier
 *
 * Defines what features are available per tier and provides
 * a function to check if a feature can be used.
 */

import {
  LicenseTier,
  LicenseFeature,
  TIER_FEATURES,
  LicenseData,
} from '../../shared/licenseTypes';
import { getLicenseInfo } from './licenseManager';
import { isTrialValid } from './trialManager';

// Extended feature descriptions for UI
export const FEATURE_INFO: Record<LicenseFeature, {
  name: string;
  description: string;
  requiredTier: LicenseTier;
}> = {
  basic_redaction: {
    name: 'Basic Redaction',
    description: 'Detect and redact sensitive information in screenshots',
    requiredTier: 'trial',
  },
  unlimited_redactions: {
    name: 'Unlimited Redactions',
    description: 'No limits on the number of redactions',
    requiredTier: 'personal',
  },
  cloud_ai: {
    name: 'Cloud AI Detection',
    description: 'Enhanced detection using cloud-based AI models',
    requiredTier: 'personal',
  },
  shared_patterns: {
    name: 'Shared Patterns',
    description: 'Share detection patterns across your team',
    requiredTier: 'team',
  },
  priority_support: {
    name: 'Priority Support',
    description: 'Get faster responses from our support team',
    requiredTier: 'team',
  },
  sso: {
    name: 'Single Sign-On',
    description: 'Integrate with your organization\'s identity provider',
    requiredTier: 'enterprise',
  },
  audit_logs: {
    name: 'Audit Logs',
    description: 'Track all redaction activities for compliance',
    requiredTier: 'enterprise',
  },
  custom_patterns_api: {
    name: 'Custom Patterns API',
    description: 'Programmatically manage detection patterns',
    requiredTier: 'enterprise',
  },
  multi_device: {
    name: 'Multi-Device',
    description: 'Use your license on multiple devices',
    requiredTier: 'team',
  },
  team_management: {
    name: 'Team Management',
    description: 'Manage team members and their permissions',
    requiredTier: 'team',
  },
  white_label: {
    name: 'White Label',
    description: 'Remove ScreenshotGuard branding',
    requiredTier: 'enterprise',
  },
};

/**
 * Check if a feature is available in a given tier
 */
export function isFeaturedInTier(feature: LicenseFeature, tier: LicenseTier): boolean {
  return TIER_FEATURES[tier].includes(feature);
}

/**
 * Get the minimum tier required for a feature
 */
export function getRequiredTier(feature: LicenseFeature): LicenseTier {
  const tierOrder: LicenseTier[] = ['trial', 'personal', 'team', 'enterprise'];

  for (const tier of tierOrder) {
    if (TIER_FEATURES[tier].includes(feature)) {
      return tier;
    }
  }

  return 'enterprise'; // Default to highest tier if not found
}

/**
 * Check if the current license allows using a feature
 */
export async function canUseFeature(feature: LicenseFeature): Promise<boolean> {
  const licenseInfo = await getLicenseInfo();

  // If license is valid, check its features
  if (licenseInfo.valid && licenseInfo.license) {
    return licenseInfo.license.features.includes(feature);
  }

  // Fall back to trial features if trial is still valid
  if (isTrialValid()) {
    return TIER_FEATURES.trial.includes(feature);
  }

  // No valid license and trial expired
  return false;
}

/**
 * Check if the current license allows using a feature (sync version)
 * Use this when you need a synchronous check (e.g., in getters)
 */
export function canUseFeatureSync(feature: LicenseFeature, license: LicenseData | null): boolean {
  if (license) {
    return license.features.includes(feature);
  }

  // Fall back to trial features if trial is still valid
  if (isTrialValid()) {
    return TIER_FEATURES.trial.includes(feature);
  }

  return false;
}

/**
 * Get all features available for the current license
 */
export async function getAvailableFeatures(): Promise<LicenseFeature[]> {
  const licenseInfo = await getLicenseInfo();

  if (licenseInfo.valid && licenseInfo.license) {
    return licenseInfo.license.features;
  }

  if (isTrialValid()) {
    return TIER_FEATURES.trial;
  }

  return [];
}

/**
 * Get features that would be unlocked by upgrading to a tier
 */
export function getUpgradeFeatures(currentTier: LicenseTier, targetTier: LicenseTier): LicenseFeature[] {
  const currentFeatures = new Set(TIER_FEATURES[currentTier]);
  const targetFeatures = TIER_FEATURES[targetTier];

  return targetFeatures.filter(f => !currentFeatures.has(f));
}

/**
 * Check if redaction is allowed (considering trial limits)
 */
export async function canPerformRedaction(): Promise<{
  allowed: boolean;
  reason?: string;
  isGracePeriod?: boolean;
}> {
  const licenseInfo = await getLicenseInfo();

  // Valid paid license - always allowed
  if (licenseInfo.valid && licenseInfo.tier !== 'trial') {
    return { allowed: true };
  }

  // Check trial status
  if (isTrialValid()) {
    // Import here to avoid circular dependency
    const { getTrialStatus } = await import('./trialManager');
    const status = getTrialStatus();

    if (status.isGracePeriod) {
      return {
        allowed: true,
        reason: `Grace period: ${status.redactionsRemaining} redaction${status.redactionsRemaining !== 1 ? 's' : ''} remaining`,
        isGracePeriod: true,
      };
    }

    return { allowed: true };
  }

  return {
    allowed: false,
    reason: 'Trial expired. Please upgrade to continue using ScreenshotGuard.',
  };
}

/**
 * Device limit check for multi-device licenses
 */
export function getDeviceLimit(tier: LicenseTier): number {
  switch (tier) {
    case 'trial':
      return 1;
    case 'personal':
      return 1;
    case 'team':
      return 5;
    case 'enterprise':
      return Infinity;
    default:
      return 1;
  }
}

/**
 * Seat limit for team licenses
 */
export function getSeatLimit(license: LicenseData | null): number {
  if (!license) return 1;
  return license.seats ?? 1;
}
