/**
 * Trial Manager - Track trial usage locally
 *
 * Manages the 7-day OR 50 redactions trial (whichever comes first)
 * with a 3-redaction grace period.
 */

import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { TrialLimits, UsageData, TRIAL_CONFIG } from '../../shared/licenseTypes';

// Path to usage data file
const getUsageDataPath = (): string => {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'usage-data.json');
};

// In-memory cache
let cachedUsageData: UsageData | null = null;

/**
 * Initialize or load usage data
 */
export function loadUsageData(): UsageData {
  if (cachedUsageData) {
    return cachedUsageData;
  }

  const filePath = getUsageDataPath();

  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      cachedUsageData = JSON.parse(content);
      return cachedUsageData!;
    }
  } catch (error) {
    console.error('[Trial] Failed to load usage data:', error);
  }

  // First launch - initialize usage data
  const now = Date.now();
  cachedUsageData = {
    firstLaunchDate: now,
    totalRedactions: 0,
    lastRedactionDate: now,
  };

  saveUsageData();
  return cachedUsageData;
}

/**
 * Save usage data to disk
 */
function saveUsageData(): void {
  if (!cachedUsageData) return;

  const filePath = getUsageDataPath();
  const dir = path.dirname(filePath);

  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(cachedUsageData, null, 2), 'utf-8');
  } catch (error) {
    console.error('[Trial] Failed to save usage data:', error);
  }
}

/**
 * Get current trial status
 */
export function getTrialStatus(): TrialLimits {
  const usage = loadUsageData();

  // Calculate days remaining
  const daysSinceStart = Math.floor(
    (Date.now() - usage.firstLaunchDate) / (1000 * 60 * 60 * 24)
  );
  const daysRemaining = Math.max(0, TRIAL_CONFIG.TRIAL_DAYS - daysSinceStart);

  // Calculate redactions remaining
  const baseRedactionsRemaining = Math.max(0, TRIAL_CONFIG.TRIAL_REDACTIONS - usage.totalRedactions);

  // Check if in grace period (base limit exceeded, but grace redactions available)
  const isInGracePeriod =
    baseRedactionsRemaining === 0 &&
    usage.totalRedactions < TRIAL_CONFIG.TRIAL_REDACTIONS + TRIAL_CONFIG.GRACE_REDACTIONS;

  // Total redactions remaining (including grace)
  const totalLimitWithGrace = TRIAL_CONFIG.TRIAL_REDACTIONS + TRIAL_CONFIG.GRACE_REDACTIONS;
  const redactionsRemaining = isInGracePeriod
    ? Math.max(0, totalLimitWithGrace - usage.totalRedactions)
    : baseRedactionsRemaining;

  // Trial is expired if both time and redactions are used up
  const timeExpired = daysRemaining === 0;
  const redactionsExpired = usage.totalRedactions >= totalLimitWithGrace;
  const isExpired = timeExpired || redactionsExpired;

  return {
    daysRemaining,
    redactionsRemaining,
    isExpired,
    isGracePeriod: isInGracePeriod,
    trialStartDate: usage.firstLaunchDate,
    totalRedactions: usage.totalRedactions,
  };
}

/**
 * Check if trial is still valid (can perform redactions)
 */
export function isTrialValid(): boolean {
  const status = getTrialStatus();
  return !status.isExpired;
}

/**
 * Increment redaction count
 * @returns Updated trial status
 */
export function incrementRedactionCount(): TrialLimits {
  const usage = loadUsageData();

  usage.totalRedactions += 1;
  usage.lastRedactionDate = Date.now();
  cachedUsageData = usage;

  saveUsageData();

  return getTrialStatus();
}

/**
 * Set the active license key (to disable trial mode)
 */
export function setActiveLicense(licenseKey: string | undefined): void {
  const usage = loadUsageData();
  usage.activeLicenseKey = licenseKey;
  cachedUsageData = usage;
  saveUsageData();
}

/**
 * Get the active license key
 */
export function getActiveLicenseKey(): string | undefined {
  const usage = loadUsageData();
  return usage.activeLicenseKey;
}

/**
 * Check if user has an active license (not in trial mode)
 */
export function hasActiveLicense(): boolean {
  const usage = loadUsageData();
  return !!usage.activeLicenseKey;
}

/**
 * Reset trial data (for testing purposes only)
 */
export function resetTrialData(): void {
  cachedUsageData = {
    firstLaunchDate: Date.now(),
    totalRedactions: 0,
    lastRedactionDate: Date.now(),
  };
  saveUsageData();
}

/**
 * Get usage statistics
 */
export function getUsageStats(): UsageData {
  return loadUsageData();
}

/**
 * Check if nag screen should be shown
 * Returns nag level: 'none' | 'gentle' | 'urgent' | 'blocked'
 */
export function getNagLevel(): 'none' | 'gentle' | 'urgent' | 'blocked' {
  const status = getTrialStatus();

  if (status.isExpired) {
    return 'blocked';
  }

  // Urgent: 1 day remaining OR 5 or fewer redactions remaining OR in grace period
  if (status.daysRemaining <= 1 || status.redactionsRemaining <= 5 || status.isGracePeriod) {
    return 'urgent';
  }

  // Gentle: 3 days remaining OR 15 or fewer redactions remaining
  if (status.daysRemaining <= 3 || status.redactionsRemaining <= 15) {
    return 'gentle';
  }

  return 'none';
}

/**
 * Format trial status for display
 */
export function formatTrialStatus(): string {
  const status = getTrialStatus();

  if (status.isExpired) {
    return 'Trial expired';
  }

  if (status.isGracePeriod) {
    return `Grace period: ${status.redactionsRemaining} redaction${status.redactionsRemaining !== 1 ? 's' : ''} left`;
  }

  const parts: string[] = [];

  if (status.daysRemaining > 0) {
    parts.push(`${status.daysRemaining} day${status.daysRemaining !== 1 ? 's' : ''}`);
  }

  if (status.redactionsRemaining > 0) {
    parts.push(`${status.redactionsRemaining} redaction${status.redactionsRemaining !== 1 ? 's' : ''}`);
  }

  return parts.length > 0 ? `${parts.join(' or ')} remaining` : 'Trial active';
}
