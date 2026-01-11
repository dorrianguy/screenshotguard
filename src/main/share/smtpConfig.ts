import Store from 'electron-store';

/**
 * SMTP Configuration for direct email sending.
 * This is an advanced feature for users who want to send emails
 * without opening their mail client.
 *
 * Note: Password is stored encrypted by electron-store.
 * For production use, consider using keytar for OS-level secure storage.
 */
export interface SMTPConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName?: string;
  fromEmail?: string;
}

export interface SMTPConfigStore {
  smtp: SMTPConfig | null;
  enabled: boolean;
}

// Lazy-initialized store
let _store: Store<SMTPConfigStore> | null = null;

function getStore(): Store<SMTPConfigStore> {
  if (!_store) {
    _store = new Store<SMTPConfigStore>({
      name: 'smtp-config',
      encryptionKey: 'screenshotguard-smtp-key',
      defaults: {
        smtp: null,
        enabled: false,
      },
    });
  }
  return _store;
}

/**
 * Get the current SMTP configuration.
 * Returns null if not configured.
 */
export function getSMTPConfig(): SMTPConfig | null {
  return getStore().get('smtp');
}

/**
 * Check if SMTP is configured and enabled.
 */
export function isSMTPEnabled(): boolean {
  return getStore().get('enabled') && getStore().get('smtp') !== null;
}

/**
 * Save SMTP configuration.
 */
export function setSMTPConfig(config: SMTPConfig): void {
  getStore().set('smtp', config);
  getStore().set('enabled', true);
}

/**
 * Disable SMTP (keeps config but disables it).
 */
export function disableSMTP(): void {
  getStore().set('enabled', false);
}

/**
 * Enable SMTP (if config exists).
 */
export function enableSMTP(): boolean {
  if (getStore().get('smtp') !== null) {
    getStore().set('enabled', true);
    return true;
  }
  return false;
}

/**
 * Clear SMTP configuration entirely.
 */
export function clearSMTPConfig(): void {
  getStore().set('smtp', null);
  getStore().set('enabled', false);
}

/**
 * Test SMTP configuration by attempting a connection.
 * Note: This requires nodemailer to be installed.
 * Since we're keeping dependencies minimal, this is a placeholder
 * that can be implemented if SMTP support is needed.
 */
export async function testSMTPConfig(config: SMTPConfig): Promise<{ success: boolean; error?: string }> {
  // Placeholder for SMTP testing
  // Would require nodemailer:
  // const nodemailer = require('nodemailer');
  // const transporter = nodemailer.createTransport(config);
  // await transporter.verify();

  // For now, just validate the config structure
  if (!config.host || !config.port || !config.user || !config.pass) {
    return {
      success: false,
      error: 'Missing required SMTP configuration fields',
    };
  }

  // Basic validation
  if (config.port < 1 || config.port > 65535) {
    return {
      success: false,
      error: 'Invalid port number',
    };
  }

  return { success: true };
}

/**
 * Get SMTP config without the password (for UI display).
 */
export function getSMTPConfigSafe(): Omit<SMTPConfig, 'pass'> & { hasPassword: boolean } | null {
  const config = getStore().get('smtp');
  if (!config) return null;

  const { pass, ...safeConfig } = config;
  return {
    ...safeConfig,
    hasPassword: !!pass,
  };
}
