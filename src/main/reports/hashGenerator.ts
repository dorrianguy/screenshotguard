/**
 * Secure Hash Generator for ScreenshotGuard
 * Generates salted hashes of secrets for deduplication without storing plaintext
 *
 * SECURITY PRINCIPLES:
 * - Secrets are NEVER stored in plaintext
 * - Salt is per-installation (generated once, stored locally)
 * - SHA-256 provides collision resistance
 * - Hashes can be compared across reports for deduplication
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';

// Salt file location in app data directory
const SALT_FILENAME = 'screenshot-guard-salt.key';

/**
 * Cache for the installation salt
 */
let cachedSalt: string | null = null;

/**
 * Cache for the installation ID
 */
let cachedInstallationId: string | null = null;

/**
 * Get the path to the salt file
 */
function getSaltFilePath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, SALT_FILENAME);
}

/**
 * Generate a cryptographically secure random salt
 * @returns 32-byte hex-encoded salt
 */
function generateSalt(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Load or generate the per-installation salt
 * Salt is created once per installation and reused
 * @returns The installation salt
 */
export function getInstallationSalt(): string {
  if (cachedSalt) {
    return cachedSalt;
  }

  const saltPath = getSaltFilePath();

  try {
    if (fs.existsSync(saltPath)) {
      cachedSalt = fs.readFileSync(saltPath, 'utf-8').trim();
      return cachedSalt;
    }
  } catch (error) {
    console.warn('Failed to read existing salt, generating new one:', error);
  }

  // Generate new salt
  cachedSalt = generateSalt();

  try {
    // Ensure directory exists
    const dir = path.dirname(saltPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(saltPath, cachedSalt, { mode: 0o600 }); // Secure file permissions
  } catch (error) {
    console.warn('Failed to persist salt, will regenerate next run:', error);
  }

  return cachedSalt;
}

/**
 * Get a unique installation identifier
 * Derived from the salt but safe to share (it's a hash of the hash)
 * @returns 16-character installation ID
 */
export function getInstallationId(): string {
  if (cachedInstallationId) {
    return cachedInstallationId;
  }

  const salt = getInstallationSalt();
  const hash = crypto.createHash('sha256').update(`installation:${salt}`).digest('hex');
  cachedInstallationId = hash.substring(0, 16);
  return cachedInstallationId;
}

/**
 * Hash a secret value with the installation salt
 * This produces a consistent hash for the same secret on this installation,
 * allowing deduplication without storing the plaintext.
 *
 * @param secret - The plaintext secret to hash (NEVER stored or logged)
 * @returns SHA-256 hash of the salted secret
 */
export function hashSecret(secret: string): string {
  const salt = getInstallationSalt();

  // Use HMAC-SHA256 with salt as key for proper salted hashing
  const hmac = crypto.createHmac('sha256', salt);
  hmac.update(secret);
  return hmac.digest('hex');
}

/**
 * Hash a secret with additional context for more specific deduplication
 * Useful when the same secret text might appear in different contexts
 *
 * @param secret - The plaintext secret to hash
 * @param context - Additional context (e.g., pattern name, location)
 * @returns SHA-256 hash of the salted secret with context
 */
export function hashSecretWithContext(secret: string, context: string): string {
  const salt = getInstallationSalt();

  const hmac = crypto.createHmac('sha256', salt);
  hmac.update(`${context}:${secret}`);
  return hmac.digest('hex');
}

/**
 * Generate a hash suitable for quick comparison
 * Returns first 16 chars of full hash for compact storage
 *
 * @param secret - The plaintext secret to hash
 * @returns Truncated 16-character hash
 */
export function hashSecretCompact(secret: string): string {
  return hashSecret(secret).substring(0, 16);
}

/**
 * Verify that two hashes match (timing-safe comparison)
 * Use this instead of direct string comparison to prevent timing attacks
 *
 * @param hash1 - First hash
 * @param hash2 - Second hash
 * @returns True if hashes match
 */
export function compareHashes(hash1: string, hash2: string): boolean {
  if (hash1.length !== hash2.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(Buffer.from(hash1), Buffer.from(hash2));
  } catch {
    return false;
  }
}

/**
 * Clear the cached salt (for testing or reset purposes)
 * WARNING: This will make existing report hashes incomparable
 */
export function clearSaltCache(): void {
  cachedSalt = null;
  cachedInstallationId = null;
}

/**
 * Reset the installation salt (creates new one)
 * WARNING: This breaks deduplication with all previous reports
 * Only use for testing or if security is compromised
 */
export function resetInstallationSalt(): void {
  cachedSalt = null;
  cachedInstallationId = null;

  const saltPath = getSaltFilePath();
  try {
    if (fs.existsSync(saltPath)) {
      fs.unlinkSync(saltPath);
    }
  } catch (error) {
    console.warn('Failed to delete old salt file:', error);
  }

  // Generate new salt
  getInstallationSalt();
}
