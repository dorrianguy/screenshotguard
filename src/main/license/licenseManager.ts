/**
 * License Manager - Main orchestrator for license operations
 *
 * Handles license activation, validation, and information retrieval.
 * All validation is done offline using Ed25519 signatures.
 */

import * as fs from 'fs';
import * as path from 'path';
import { app, dialog } from 'electron';
import {
  LicenseData,
  LicenseValidationResult,
  LicenseActivationResult,
  LicenseTier,
  TIER_FEATURES,
} from '../../shared/licenseTypes';
import {
  parseLicenseFile,
  parseLicenseKey,
  validateLicense,
  isLicenseBoundToDevice,
  generateDeviceFingerprint,
} from './licenseValidator';
import {
  getTrialStatus,
  hasActiveLicense,
  setActiveLicense,
  getActiveLicenseKey,
  isTrialValid,
} from './trialManager';

// Path to stored license file
const getLicenseStoragePath = (): string => {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'license.json');
};

// In-memory cache
let cachedLicense: LicenseData | null = null;
let cachedValidation: LicenseValidationResult | null = null;

/**
 * Load license from storage
 */
function loadStoredLicense(): LicenseData | null {
  if (cachedLicense) {
    return cachedLicense;
  }

  const filePath = getLicenseStoragePath();

  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(content);
      cachedLicense = data;
      return cachedLicense;
    }
  } catch (error) {
    console.error('[License] Failed to load stored license:', error);
  }

  return null;
}

/**
 * Save license to storage
 */
function storeLicense(license: LicenseData): void {
  const filePath = getLicenseStoragePath();
  const dir = path.dirname(filePath);

  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(license, null, 2), 'utf-8');
    cachedLicense = license;
    cachedValidation = null; // Invalidate cache
  } catch (error) {
    console.error('[License] Failed to store license:', error);
    throw new Error('Failed to save license');
  }
}

/**
 * Remove stored license
 */
function removeStoredLicense(): void {
  const filePath = getLicenseStoragePath();

  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    cachedLicense = null;
    cachedValidation = null;
  } catch (error) {
    console.error('[License] Failed to remove stored license:', error);
  }
}

/**
 * Validate the current license (from storage or memory)
 */
export async function validateCurrentLicense(): Promise<LicenseValidationResult> {
  // Return cached result if available and recent (within 5 minutes)
  if (cachedValidation && cachedValidation._cachedAt) {
    const age = Date.now() - cachedValidation._cachedAt;
    if (age < 5 * 60 * 1000) {
      return cachedValidation;
    }
  }

  const license = loadStoredLicense();

  if (!license) {
    // No license stored - check if trial is valid
    if (isTrialValid()) {
      cachedValidation = {
        valid: true,
        tier: 'trial',
        _cachedAt: Date.now(),
      } as LicenseValidationResult & { _cachedAt: number };
      return cachedValidation;
    }

    cachedValidation = {
      valid: false,
      tier: 'trial',
      error: 'No license found and trial has expired',
      _cachedAt: Date.now(),
    } as LicenseValidationResult & { _cachedAt: number };
    return cachedValidation;
  }

  // Validate the stored license
  const result = validateLicense(license);

  // Check device binding if applicable
  if (result.valid && license.deviceId) {
    const isBound = await isLicenseBoundToDevice(license);
    if (!isBound) {
      cachedValidation = {
        valid: false,
        tier: 'trial',
        error: 'License is bound to a different device',
        license,
        _cachedAt: Date.now(),
      } as LicenseValidationResult & { _cachedAt: number };
      return cachedValidation;
    }
  }

  cachedValidation = {
    ...result,
    _cachedAt: Date.now(),
  } as LicenseValidationResult & { _cachedAt: number };

  return cachedValidation;
}

/**
 * Get current license information
 */
export async function getLicenseInfo(): Promise<LicenseValidationResult> {
  return validateCurrentLicense();
}

/**
 * Get the current license tier
 */
export async function getCurrentTier(): Promise<LicenseTier> {
  const result = await validateCurrentLicense();
  return result.tier;
}

/**
 * Activate a license from a key string
 */
export async function activateLicenseKey(key: string): Promise<LicenseActivationResult> {
  // Parse and validate the key
  const result = parseLicenseKey(key);

  if (!result.valid || !result.license) {
    return {
      success: false,
      error: result.error || 'Invalid license key',
    };
  }

  // Check device binding
  if (result.license.deviceId) {
    const isBound = await isLicenseBoundToDevice(result.license);
    if (!isBound) {
      return {
        success: false,
        error: 'This license is bound to a different device',
      };
    }
  }

  // Store the license
  try {
    storeLicense(result.license);
    setActiveLicense(result.license.licenseKey);

    return {
      success: true,
      license: result.license,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to activate license',
    };
  }
}

/**
 * Activate a license from a file
 */
export async function activateLicenseFile(filePath: string): Promise<LicenseActivationResult> {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const result = parseLicenseFile(content);

    if (!result.valid || !result.license) {
      return {
        success: false,
        error: result.error || 'Invalid license file',
      };
    }

    // Check device binding
    if (result.license.deviceId) {
      const isBound = await isLicenseBoundToDevice(result.license);
      if (!isBound) {
        return {
          success: false,
          error: 'This license is bound to a different device',
        };
      }
    }

    // Store the license
    storeLicense(result.license);
    setActiveLicense(result.license.licenseKey);

    return {
      success: true,
      license: result.license,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to read license file',
    };
  }
}

/**
 * Open file dialog to select and activate a license file
 */
export async function activateLicenseFromDialog(): Promise<LicenseActivationResult> {
  const result = await dialog.showOpenDialog({
    title: 'Select License File',
    filters: [
      { name: 'ScreenshotGuard License', extensions: ['sglicense', 'json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
    properties: ['openFile'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return {
      success: false,
      error: 'No file selected',
    };
  }

  return activateLicenseFile(result.filePaths[0]);
}

/**
 * Deactivate the current license
 */
export function deactivateLicense(): void {
  removeStoredLicense();
  setActiveLicense(undefined);
  cachedLicense = null;
  cachedValidation = null;
}

/**
 * Get the license for display purposes
 */
export function getLicenseForDisplay(): {
  tier: LicenseTier;
  email?: string;
  expiresAt?: number;
  daysUntilExpiry?: number;
  isValid: boolean;
  isTrial: boolean;
  organization?: string;
} {
  const license = loadStoredLicense();

  if (!license) {
    const trialStatus = getTrialStatus();
    return {
      tier: 'trial',
      isValid: !trialStatus.isExpired,
      isTrial: true,
    };
  }

  // Check if license is expired
  const isExpired = license.expiresAt ? license.expiresAt < Date.now() : false;
  const daysUntilExpiry = license.expiresAt
    ? Math.ceil((license.expiresAt - Date.now()) / (1000 * 60 * 60 * 24))
    : undefined;

  return {
    tier: license.tier,
    email: license.email,
    expiresAt: license.expiresAt,
    daysUntilExpiry: daysUntilExpiry && daysUntilExpiry > 0 ? daysUntilExpiry : undefined,
    isValid: !isExpired,
    isTrial: false,
    organization: license.organization,
  };
}

/**
 * Get current device fingerprint
 */
export async function getDeviceId(): Promise<string> {
  return generateDeviceFingerprint();
}

/**
 * Check if the app is in trial mode
 */
export function isInTrialMode(): boolean {
  return !hasActiveLicense();
}

/**
 * Export for external use
 */
export { isTrialValid, getTrialStatus } from './trialManager';
