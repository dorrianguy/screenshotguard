/**
 * License Validator - Ed25519 signature verification
 *
 * Uses tweetnacl for Ed25519 signature verification.
 * The public key is embedded in the app; the private key stays on the server.
 */

import * as nacl from 'tweetnacl';
import { LicenseData, LicenseFile, LicenseValidationResult } from '../../shared/licenseTypes';

// Public key for signature verification (base64 encoded)
// IMPORTANT: This is the PUBLIC key only. The private key is kept secure on the license server.
// Replace this with your actual public key generated using:
//   const keypair = nacl.sign.keyPair();
//   const publicKeyBase64 = Buffer.from(keypair.publicKey).toString('base64');
const PUBLIC_KEY_BASE64 = 'YOUR_ED25519_PUBLIC_KEY_BASE64_HERE';

// For development/testing, generate a keypair
// In production, replace PUBLIC_KEY_BASE64 with your actual public key
let publicKey: Uint8Array;
let devKeypair: nacl.SignKeyPair | null = null;

function getPublicKey(): Uint8Array {
  if (publicKey) return publicKey;

  if (PUBLIC_KEY_BASE64 === 'YOUR_ED25519_PUBLIC_KEY_BASE64_HERE') {
    // Development mode: generate a keypair for testing
    console.warn('[License] Using development keypair - replace PUBLIC_KEY_BASE64 in production!');
    devKeypair = nacl.sign.keyPair();
    publicKey = devKeypair.publicKey;
    console.log('[License] Dev Public Key:', Buffer.from(publicKey).toString('base64'));
  } else {
    publicKey = new Uint8Array(Buffer.from(PUBLIC_KEY_BASE64, 'base64'));
  }

  return publicKey;
}

// Export for dev/testing purposes only
export function getDevSecretKey(): Uint8Array | null {
  if (devKeypair) {
    return devKeypair.secretKey;
  }
  return null;
}

/**
 * Verify the Ed25519 signature of a license
 */
export function verifySignature(license: Omit<LicenseData, 'signature'>, signature: string): boolean {
  try {
    const pubKey = getPublicKey();

    // Create the message to verify (canonical JSON of license data without signature)
    const message = createLicenseMessage(license);
    const messageBytes = new TextEncoder().encode(message);

    // Decode signature from base64
    const signatureBytes = new Uint8Array(Buffer.from(signature, 'base64'));

    // Verify the signature
    return nacl.sign.detached.verify(messageBytes, signatureBytes, pubKey);
  } catch (error) {
    console.error('[License] Signature verification failed:', error);
    return false;
  }
}

/**
 * Create a canonical message string for signing/verification
 */
export function createLicenseMessage(license: Omit<LicenseData, 'signature'>): string {
  // Create a canonical JSON representation (sorted keys)
  const canonical = {
    deviceId: license.deviceId,
    deviceLimit: license.deviceLimit,
    email: license.email,
    expiresAt: license.expiresAt,
    features: [...license.features].sort(),
    issuedAt: license.issuedAt,
    licenseKey: license.licenseKey,
    organization: license.organization,
    seats: license.seats,
    tier: license.tier,
  };

  return JSON.stringify(canonical);
}

/**
 * Sign a license (for development/testing only)
 */
export function signLicense(license: Omit<LicenseData, 'signature'>): string {
  const secretKey = getDevSecretKey();
  if (!secretKey) {
    throw new Error('Cannot sign license: no secret key available (production mode)');
  }

  const message = createLicenseMessage(license);
  const messageBytes = new TextEncoder().encode(message);
  const signature = nacl.sign.detached(messageBytes, secretKey);

  return Buffer.from(signature).toString('base64');
}

/**
 * Parse and validate a license file
 */
export function parseLicenseFile(content: string): LicenseValidationResult {
  try {
    const parsed = JSON.parse(content) as LicenseFile;

    // Validate file structure
    if (parsed.version !== 1) {
      return {
        valid: false,
        tier: 'trial',
        error: `Unsupported license file version: ${parsed.version}`,
      };
    }

    if (!parsed.license || !parsed.signature) {
      return {
        valid: false,
        tier: 'trial',
        error: 'Invalid license file structure',
      };
    }

    const { license, signature } = parsed;

    // Validate required fields
    if (!license.tier || !license.email || !license.licenseKey || !license.issuedAt) {
      return {
        valid: false,
        tier: 'trial',
        error: 'Missing required license fields',
      };
    }

    // Verify signature
    if (!verifySignature(license, signature)) {
      return {
        valid: false,
        tier: 'trial',
        error: 'Invalid license signature',
      };
    }

    // Check expiration
    if (license.expiresAt && license.expiresAt < Date.now()) {
      const daysExpired = Math.floor((Date.now() - license.expiresAt) / (1000 * 60 * 60 * 24));
      return {
        valid: false,
        tier: 'trial',
        error: `License expired ${daysExpired} days ago`,
        license: { ...license, signature },
        expiresAt: license.expiresAt,
      };
    }

    // Calculate days until expiry
    let daysUntilExpiry: number | undefined;
    if (license.expiresAt) {
      daysUntilExpiry = Math.ceil((license.expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
    }

    // License is valid
    return {
      valid: true,
      tier: license.tier,
      license: { ...license, signature },
      expiresAt: license.expiresAt,
      daysUntilExpiry,
    };
  } catch (error) {
    return {
      valid: false,
      tier: 'trial',
      error: `Failed to parse license file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Parse a license key string (base64 encoded license file)
 */
export function parseLicenseKey(key: string): LicenseValidationResult {
  try {
    // License keys are base64-encoded license files
    const decoded = Buffer.from(key, 'base64').toString('utf-8');
    return parseLicenseFile(decoded);
  } catch (error) {
    return {
      valid: false,
      tier: 'trial',
      error: 'Invalid license key format',
    };
  }
}

/**
 * Validate a license object (already parsed)
 */
export function validateLicense(license: LicenseData): LicenseValidationResult {
  try {
    // Extract signature and verify
    const { signature, ...licenseWithoutSig } = license;

    if (!verifySignature(licenseWithoutSig, signature)) {
      return {
        valid: false,
        tier: 'trial',
        error: 'Invalid license signature',
      };
    }

    // Check expiration
    if (license.expiresAt && license.expiresAt < Date.now()) {
      return {
        valid: false,
        tier: 'trial',
        error: 'License has expired',
        license,
        expiresAt: license.expiresAt,
      };
    }

    // Calculate days until expiry
    let daysUntilExpiry: number | undefined;
    if (license.expiresAt) {
      daysUntilExpiry = Math.ceil((license.expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
    }

    return {
      valid: true,
      tier: license.tier,
      license,
      expiresAt: license.expiresAt,
      daysUntilExpiry,
    };
  } catch (error) {
    return {
      valid: false,
      tier: 'trial',
      error: `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Generate a device fingerprint for hardware binding
 */
export async function generateDeviceFingerprint(): Promise<string> {
  const { machineIdSync } = await import('node-machine-id');
  try {
    // Get a unique machine ID
    const machineId = machineIdSync(true);
    return machineId;
  } catch (error) {
    console.error('[License] Failed to generate device fingerprint:', error);
    // Fallback to a random ID (less secure but works)
    return `fallback-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/**
 * Check if license is bound to current device
 */
export async function isLicenseBoundToDevice(license: LicenseData): Promise<boolean> {
  if (!license.deviceId) {
    // License not device-bound
    return true;
  }

  const currentDeviceId = await generateDeviceFingerprint();
  return license.deviceId === currentDeviceId;
}
