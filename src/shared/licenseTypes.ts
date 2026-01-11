// License tier definitions
export type LicenseTier = 'trial' | 'personal' | 'team' | 'enterprise';

// Features available in the app
export type LicenseFeature =
  | 'basic_redaction'
  | 'unlimited_redactions'
  | 'cloud_ai'
  | 'shared_patterns'
  | 'priority_support'
  | 'sso'
  | 'audit_logs'
  | 'custom_patterns_api'
  | 'multi_device'
  | 'team_management'
  | 'white_label';

// License data structure (stored in license file)
export interface LicenseData {
  // Core license info
  tier: LicenseTier;
  email: string;
  licenseKey: string;

  // Multi-seat support
  seats?: number;
  organization?: string;

  // Validity
  issuedAt: number;  // Unix timestamp
  expiresAt?: number; // Unix timestamp (undefined = perpetual)

  // Features enabled
  features: LicenseFeature[];

  // Hardware binding (optional)
  deviceId?: string;
  deviceLimit?: number;

  // Cryptographic signature (base64 encoded)
  signature: string;
}

// License file format (JSON file)
export interface LicenseFile {
  version: 1;
  license: Omit<LicenseData, 'signature'>;
  signature: string;
}

// Trial status tracking
export interface TrialLimits {
  daysRemaining: number;
  redactionsRemaining: number;
  isExpired: boolean;
  isGracePeriod: boolean;  // 3 extra redactions after limit
  trialStartDate: number;
  totalRedactions: number;
}

// Trial configuration
export const TRIAL_CONFIG = {
  TRIAL_DAYS: 7,
  TRIAL_REDACTIONS: 50,
  GRACE_REDACTIONS: 3,  // Extra redactions in grace period with nag
} as const;

// Feature definitions per tier
export const TIER_FEATURES: Record<LicenseTier, LicenseFeature[]> = {
  trial: ['basic_redaction'],
  personal: ['basic_redaction', 'unlimited_redactions', 'cloud_ai'],
  team: ['basic_redaction', 'unlimited_redactions', 'cloud_ai', 'shared_patterns', 'priority_support', 'multi_device', 'team_management'],
  enterprise: ['basic_redaction', 'unlimited_redactions', 'cloud_ai', 'shared_patterns', 'priority_support', 'sso', 'audit_logs', 'custom_patterns_api', 'multi_device', 'team_management', 'white_label'],
};

// Tier display info
export const TIER_INFO: Record<LicenseTier, { name: string; description: string; price: string }> = {
  trial: {
    name: 'Trial',
    description: '7 days or 50 redactions',
    price: 'Free',
  },
  personal: {
    name: 'Personal',
    description: 'Unlimited redactions, Cloud AI, 1 device',
    price: '$29/year',
  },
  team: {
    name: 'Team',
    description: 'Shared patterns, priority support, 5 devices',
    price: '$99/year',
  },
  enterprise: {
    name: 'Enterprise',
    description: 'SSO, audit logs, unlimited devices, custom API',
    price: 'Contact sales',
  },
};

// License validation result
export interface LicenseValidationResult {
  valid: boolean;
  tier: LicenseTier;
  error?: string;
  license?: LicenseData;
  expiresAt?: number;
  daysUntilExpiry?: number;
  /** Internal caching timestamp */
  _cachedAt?: number;
}

// License activation result
export interface LicenseActivationResult {
  success: boolean;
  error?: string;
  license?: LicenseData;
}

// Local usage data (stored in app data)
export interface UsageData {
  firstLaunchDate: number;
  totalRedactions: number;
  lastRedactionDate: number;
  activeLicenseKey?: string;
}

// IPC channels for license operations
export const LICENSE_IPC_CHANNELS = {
  // License management
  LICENSE_GET_INFO: 'license:get-info',
  LICENSE_VALIDATE: 'license:validate',
  LICENSE_ACTIVATE: 'license:activate',
  LICENSE_DEACTIVATE: 'license:deactivate',
  LICENSE_LOAD_FILE: 'license:load-file',

  // Trial management
  TRIAL_GET_STATUS: 'trial:get-status',
  TRIAL_INCREMENT_USAGE: 'trial:increment-usage',

  // Feature gates
  LICENSE_CAN_USE_FEATURE: 'license:can-use-feature',
  LICENSE_GET_FEATURES: 'license:get-features',
} as const;
