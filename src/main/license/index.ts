/**
 * License module exports
 */

// License Manager
export {
  validateCurrentLicense,
  getLicenseInfo,
  getCurrentTier,
  activateLicenseKey,
  activateLicenseFile,
  activateLicenseFromDialog,
  deactivateLicense,
  getLicenseForDisplay,
  getDeviceId,
  isInTrialMode,
  isTrialValid,
  getTrialStatus,
} from './licenseManager';

// License Validator
export {
  verifySignature,
  parseLicenseFile,
  parseLicenseKey,
  validateLicense,
  generateDeviceFingerprint,
  isLicenseBoundToDevice,
  signLicense,
  getDevSecretKey,
} from './licenseValidator';

// Trial Manager
export {
  loadUsageData,
  incrementRedactionCount,
  setActiveLicense,
  getActiveLicenseKey,
  hasActiveLicense,
  resetTrialData,
  getUsageStats,
  getNagLevel,
  formatTrialStatus,
} from './trialManager';

// Feature Gates
export {
  canUseFeature,
  canUseFeatureSync,
  getAvailableFeatures,
  getUpgradeFeatures,
  canPerformRedaction,
  getDeviceLimit,
  getSeatLimit,
  isFeaturedInTier,
  getRequiredTier,
  FEATURE_INFO,
} from './featureGates';
