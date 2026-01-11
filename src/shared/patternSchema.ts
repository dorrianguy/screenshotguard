/**
 * Schema definitions for ScreenshotGuard pattern import/export
 * File extension: .sgpatterns (JSON format)
 */

import { SecretPattern, PatternSeverity, PatternCategory, PatternMatchType, SensitiveDataType } from './types';

// Export file format version for future compatibility
export const PATTERN_SCHEMA_VERSION = '1.0.0';

// File extension for pattern files
export const PATTERN_FILE_EXTENSION = '.sgpatterns';

// Export format structure
export interface PatternExportFile {
  version: string;
  exportedAt: string;
  exportedFrom: string;
  patterns: ExportedPattern[];
}

// Pattern as exported (without internal fields like id)
export interface ExportedPattern {
  name: string;
  type: SensitiveDataType;
  pattern: string; // regex or keyword
  matchType: PatternMatchType;
  description: string;
  severity: PatternSeverity;
  category: PatternCategory;
  enabled: boolean;
}

// Convert internal SecretPattern to export format
export function patternToExport(pattern: SecretPattern): ExportedPattern {
  return {
    name: pattern.name,
    type: pattern.type,
    pattern: pattern.regex,
    matchType: pattern.matchType || 'regex',
    description: pattern.description,
    severity: pattern.severity || 'medium',
    category: pattern.category || 'custom',
    enabled: pattern.enabled,
  };
}

// Convert exported pattern to internal SecretPattern
export function exportToPattern(exported: ExportedPattern, id: string): SecretPattern {
  return {
    id,
    name: exported.name,
    type: exported.type,
    regex: exported.pattern,
    matchType: exported.matchType,
    description: exported.description,
    severity: exported.severity,
    category: exported.category,
    enabled: exported.enabled,
    builtIn: false,
  };
}

// Create export file from patterns
export function createExportFile(patterns: SecretPattern[]): PatternExportFile {
  return {
    version: PATTERN_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    exportedFrom: 'ScreenshotGuard',
    patterns: patterns.filter(p => !p.builtIn).map(patternToExport),
  };
}

// Validation result
export interface PatternValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// Valid sensitive data types
const VALID_TYPES: SensitiveDataType[] = [
  'api_key', 'password', 'token', 'email', 'phone', 'ssn',
  'credit_card', 'private_key', 'connection_string', 'webhook',
  'wallet', 'financial', 'healthcare', 'identity', 'custom'
];

// Valid severities
const VALID_SEVERITIES: PatternSeverity[] = ['low', 'medium', 'high'];

// Valid categories
const VALID_CATEGORIES: PatternCategory[] = [
  'security', 'finance', 'personal', 'cloud', 'cicd', 'database',
  'communication', 'payment', 'healthcare', 'identity', 'general', 'custom'
];

// Valid match types
const VALID_MATCH_TYPES: PatternMatchType[] = ['regex', 'keyword'];

// Validate an exported pattern
export function validateExportedPattern(pattern: unknown, index: number): PatternValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!pattern || typeof pattern !== 'object') {
    return { valid: false, errors: [`Pattern ${index}: Invalid pattern object`], warnings: [] };
  }

  const p = pattern as Record<string, unknown>;

  // Required fields
  if (!p.name || typeof p.name !== 'string' || p.name.trim() === '') {
    errors.push(`Pattern ${index}: Missing or invalid 'name' field`);
  }

  if (!p.pattern || typeof p.pattern !== 'string' || p.pattern.trim() === '') {
    errors.push(`Pattern ${index}: Missing or invalid 'pattern' field`);
  }

  // Validate pattern is valid regex (if matchType is regex)
  if (p.matchType === 'regex' && p.pattern && typeof p.pattern === 'string') {
    try {
      new RegExp(p.pattern);
    } catch {
      errors.push(`Pattern ${index}: Invalid regex pattern: ${p.pattern}`);
    }
  }

  // Type validation with fallback
  if (p.type && !VALID_TYPES.includes(p.type as SensitiveDataType)) {
    warnings.push(`Pattern ${index}: Unknown type '${p.type}', defaulting to 'custom'`);
  }

  // Severity validation with fallback
  if (p.severity && !VALID_SEVERITIES.includes(p.severity as PatternSeverity)) {
    warnings.push(`Pattern ${index}: Unknown severity '${p.severity}', defaulting to 'medium'`);
  }

  // Category validation with fallback
  if (p.category && !VALID_CATEGORIES.includes(p.category as PatternCategory)) {
    warnings.push(`Pattern ${index}: Unknown category '${p.category}', defaulting to 'custom'`);
  }

  // Match type validation with fallback
  if (p.matchType && !VALID_MATCH_TYPES.includes(p.matchType as PatternMatchType)) {
    warnings.push(`Pattern ${index}: Unknown matchType '${p.matchType}', defaulting to 'regex'`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// Validate an entire export file
export function validateExportFile(data: unknown): PatternValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['Invalid file format: expected JSON object'], warnings: [] };
  }

  const file = data as Record<string, unknown>;

  // Check version
  if (!file.version) {
    warnings.push('Missing version field, assuming compatible format');
  } else if (typeof file.version !== 'string') {
    warnings.push('Invalid version format');
  }

  // Check patterns array
  if (!file.patterns) {
    return { valid: false, errors: ['Missing patterns array'], warnings };
  }

  if (!Array.isArray(file.patterns)) {
    return { valid: false, errors: ['patterns must be an array'], warnings };
  }

  if (file.patterns.length === 0) {
    return { valid: false, errors: ['No patterns to import'], warnings };
  }

  // Validate each pattern
  file.patterns.forEach((pattern, index) => {
    const result = validateExportedPattern(pattern, index + 1);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// Parse and sanitize imported pattern with defaults
export function sanitizeImportedPattern(pattern: Record<string, unknown>): ExportedPattern {
  return {
    name: (pattern.name as string)?.trim() || 'Unnamed Pattern',
    type: VALID_TYPES.includes(pattern.type as SensitiveDataType)
      ? (pattern.type as SensitiveDataType)
      : 'custom',
    pattern: (pattern.pattern as string)?.trim() || '',
    matchType: VALID_MATCH_TYPES.includes(pattern.matchType as PatternMatchType)
      ? (pattern.matchType as PatternMatchType)
      : 'regex',
    description: (pattern.description as string)?.trim() || '',
    severity: VALID_SEVERITIES.includes(pattern.severity as PatternSeverity)
      ? (pattern.severity as PatternSeverity)
      : 'medium',
    category: VALID_CATEGORIES.includes(pattern.category as PatternCategory)
      ? (pattern.category as PatternCategory)
      : 'custom',
    enabled: typeof pattern.enabled === 'boolean' ? pattern.enabled : true,
  };
}

// Category display labels
export const CATEGORY_LABELS: Record<PatternCategory, string> = {
  security: 'Security',
  finance: 'Finance',
  personal: 'Personal',
  cloud: 'Cloud Services',
  cicd: 'CI/CD',
  database: 'Database',
  communication: 'Communication',
  payment: 'Payment',
  healthcare: 'Healthcare',
  identity: 'Identity',
  general: 'General',
  custom: 'Custom',
};

// Severity display labels and colors
export const SEVERITY_CONFIG: Record<PatternSeverity, { label: string; color: string; bgColor: string }> = {
  low: { label: 'Low', color: 'text-blue-400', bgColor: 'bg-blue-500/20' },
  medium: { label: 'Medium', color: 'text-yellow-400', bgColor: 'bg-yellow-500/20' },
  high: { label: 'High', color: 'text-red-400', bgColor: 'bg-red-500/20' },
};
