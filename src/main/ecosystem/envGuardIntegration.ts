import { exec, spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { checkEnvGuardInstalled, getSharedPatterns, ECOSYSTEM_PATH } from './ecosystemBridge';
import { SecretPattern } from '../../shared/types';

// EnvGuard config file locations
const ENVGUARD_CONFIG_PATHS = [
  path.join(os.homedir(), '.envguard', 'config.json'),
  path.join(os.homedir(), '.envguardrc'),
  path.join(os.homedir(), '.config', 'envguard', 'config.json'),
];

// EnvGuard pattern file locations
const ENVGUARD_PATTERNS_PATHS = [
  path.join(os.homedir(), '.envguard', 'patterns.json'),
  path.join(os.homedir(), '.config', 'envguard', 'patterns.json'),
];

export interface EnvGuardPattern {
  name: string;
  pattern: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
}

export interface EnvGuardConfig {
  version?: string;
  patterns?: EnvGuardPattern[];
  excludePatterns?: string[];
  customRules?: any[];
}

export interface EnvGuardScanResult {
  file: string;
  line: number;
  column: number;
  match: string;
  pattern: string;
  severity: string;
}

// Find EnvGuard config file
function findEnvGuardConfig(): string | null {
  for (const configPath of ENVGUARD_CONFIG_PATHS) {
    if (fs.existsSync(configPath)) {
      return configPath;
    }
  }
  return null;
}

// Find EnvGuard patterns file
function findEnvGuardPatterns(): string | null {
  for (const patternsPath of ENVGUARD_PATTERNS_PATHS) {
    if (fs.existsSync(patternsPath)) {
      return patternsPath;
    }
  }
  return null;
}

// Read EnvGuard config
export function getEnvGuardConfig(): EnvGuardConfig | null {
  const configPath = findEnvGuardConfig();

  if (!configPath) {
    return null;
  }

  try {
    const content = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error('Failed to read EnvGuard config:', error);
    return null;
  }
}

// Import patterns from EnvGuard
export function importPatternsFromEnvGuard(): SecretPattern[] {
  const patternsPath = findEnvGuardPatterns();

  if (!patternsPath) {
    // Try to get patterns from config
    const config = getEnvGuardConfig();
    if (config?.patterns) {
      return convertEnvGuardPatterns(config.patterns);
    }
    return [];
  }

  try {
    const content = fs.readFileSync(patternsPath, 'utf-8');
    const patterns: EnvGuardPattern[] = JSON.parse(content);
    return convertEnvGuardPatterns(patterns);
  } catch (error) {
    console.error('Failed to import EnvGuard patterns:', error);
    return [];
  }
}

// Convert EnvGuard patterns to ScreenshotGuard format
function convertEnvGuardPatterns(patterns: EnvGuardPattern[]): SecretPattern[] {
  return patterns.map((p, index) => ({
    id: `envguard_${index}_${p.name.toLowerCase().replace(/\s+/g, '_')}`,
    name: `[EnvGuard] ${p.name}`,
    type: mapEnvGuardCategory(p.category),
    regex: p.pattern,
    description: `${p.description || p.name} (from EnvGuard, severity: ${p.severity})`,
    enabled: true,
    builtIn: false,
  }));
}

// Map EnvGuard categories to ScreenshotGuard types
function mapEnvGuardCategory(category: string): SecretPattern['type'] {
  const categoryMap: Record<string, SecretPattern['type']> = {
    'api-keys': 'api_key',
    'api_keys': 'api_key',
    'apikeys': 'api_key',
    'tokens': 'token',
    'passwords': 'password',
    'credentials': 'password',
    'secrets': 'api_key',
    'database': 'connection_string',
    'cloud': 'api_key',
    'private-keys': 'private_key',
    'pem': 'private_key',
    'email': 'email',
    'pii': 'email',
    'financial': 'credit_card',
  };

  const lowerCategory = category.toLowerCase();
  for (const [key, value] of Object.entries(categoryMap)) {
    if (lowerCategory.includes(key)) {
      return value;
    }
  }

  return 'custom';
}

// Run EnvGuard scan on a file or directory
export async function scanWithEnvGuard(targetPath: string): Promise<EnvGuardScanResult[]> {
  const { installed, path: envGuardPath } = await checkEnvGuardInstalled();

  if (!installed) {
    throw new Error('EnvGuard is not installed');
  }

  return new Promise((resolve, reject) => {
    const command = envGuardPath === 'npm global' ? 'npx envguard' : 'envguard';
    const args = ['scan', '--json', targetPath];

    exec(`${command} ${args.join(' ')}`, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      // EnvGuard may exit with non-zero if secrets found, but that's expected
      try {
        const results = JSON.parse(stdout);
        resolve(Array.isArray(results) ? results : results.findings || []);
      } catch {
        // If JSON parse fails, try to parse line by line
        const results: EnvGuardScanResult[] = [];
        const lines = stdout.split('\n');

        for (const line of lines) {
          try {
            const finding = JSON.parse(line);
            results.push(finding);
          } catch {
            // Skip non-JSON lines
          }
        }

        resolve(results);
      }
    });
  });
}

// Scan extracted text from screenshot with EnvGuard patterns
export function scanTextWithEnvGuardPatterns(text: string): Array<{
  match: string;
  pattern: EnvGuardPattern;
  position: { start: number; end: number };
}> {
  const patterns = importPatternsFromEnvGuard();
  const results: Array<{
    match: string;
    pattern: EnvGuardPattern;
    position: { start: number; end: number };
  }> = [];

  for (const pattern of patterns) {
    try {
      const regex = new RegExp(pattern.regex, 'g');
      let match;

      while ((match = regex.exec(text)) !== null) {
        results.push({
          match: match[0],
          pattern: {
            name: pattern.name,
            pattern: pattern.regex,
            severity: 'high',
            category: pattern.type,
          },
          position: {
            start: match.index,
            end: match.index + match[0].length,
          },
        });
      }
    } catch (error) {
      console.error(`Invalid EnvGuard pattern regex: ${pattern.regex}`, error);
    }
  }

  return results;
}

// Export ScreenshotGuard patterns to EnvGuard format
export function exportPatternsToEnvGuardFormat(patterns: SecretPattern[]): EnvGuardPattern[] {
  return patterns.map((p) => ({
    name: p.name.replace(/^\[.*?\]\s*/, ''), // Remove prefix like [EnvGuard] or [Shared]
    pattern: p.regex,
    description: p.description,
    severity: mapTypeToSeverity(p.type),
    category: mapTypeToCategory(p.type),
  }));
}

// Map ScreenshotGuard type to severity
function mapTypeToSeverity(type: SecretPattern['type']): 'low' | 'medium' | 'high' | 'critical' {
  const severityMap: Record<string, 'low' | 'medium' | 'high' | 'critical'> = {
    'api_key': 'critical',
    'private_key': 'critical',
    'password': 'high',
    'token': 'high',
    'connection_string': 'high',
    'credit_card': 'high',
    'ssn': 'high',
    'email': 'medium',
    'phone': 'medium',
    'webhook': 'medium',
    'wallet': 'high',
    'financial': 'high',
    'healthcare': 'high',
    'identity': 'high',
    'custom': 'medium',
  };

  return severityMap[type] || 'medium';
}

// Map ScreenshotGuard type to category
function mapTypeToCategory(type: SecretPattern['type']): string {
  const categoryMap: Record<string, string> = {
    'api_key': 'secrets',
    'private_key': 'private-keys',
    'password': 'credentials',
    'token': 'tokens',
    'connection_string': 'database',
    'credit_card': 'financial',
    'ssn': 'pii',
    'email': 'pii',
    'phone': 'pii',
    'webhook': 'api-keys',
    'wallet': 'financial',
    'financial': 'financial',
    'healthcare': 'pii',
    'identity': 'pii',
    'custom': 'custom',
  };

  return categoryMap[type] || 'custom';
}

// Write patterns to shared location for EnvGuard
export function syncPatternsToEnvGuard(patterns: SecretPattern[]): boolean {
  try {
    const envGuardPatterns = exportPatternsToEnvGuardFormat(patterns);
    const outputPath = path.join(ECOSYSTEM_PATH, 'envguard-patterns.json');

    fs.writeFileSync(outputPath, JSON.stringify(envGuardPatterns, null, 2));

    // Also update the shared patterns file
    const sharedPatterns = getSharedPatterns() || {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      patterns: [],
      sources: [],
    };

    if (!sharedPatterns.sources.includes('screenshotguard')) {
      sharedPatterns.sources.push('screenshotguard');
    }

    return true;
  } catch (error) {
    console.error('Failed to sync patterns to EnvGuard:', error);
    return false;
  }
}

// Get EnvGuard installation instructions
export function getEnvGuardInstallInstructions(): string {
  return `
EnvGuard can be installed via npm:

  npm install -g envguard

Or download from:
  https://github.com/securityguard-suite/envguard/releases

After installation, run 'envguard init' to set up your configuration.
  `.trim();
}
