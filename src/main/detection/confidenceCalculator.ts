/**
 * Confidence Calculator for ScreenshotGuard
 * Combines pattern matching, entropy, and context into a unified confidence score
 *
 * The confidence score (0-100) represents how likely a match is a real secret:
 * - 90-100: Very high confidence, definitely a secret
 * - 70-89: High confidence, likely a secret
 * - 50-69: Medium confidence, possibly a secret
 * - 30-49: Low confidence, might be false positive
 * - 0-29: Very low confidence, likely false positive
 */

import { EntropyAnalysis, calculateEntropy, DEFAULT_ENTROPY_THRESHOLD } from './entropyChecker';
import { ContextScore, getContextScore } from './contextScoring';
import { SensitiveDataType, PatternSeverity } from '../../shared/types';

/**
 * Default confidence threshold for filtering matches
 */
export const DEFAULT_CONFIDENCE_THRESHOLD = 70;

/**
 * Minimum confidence to even consider a match
 */
export const MINIMUM_CONFIDENCE = 30;

/**
 * Input for confidence calculation
 */
export interface ConfidenceInput {
  /** The matched text */
  matchText: string;
  /** Pattern match strength (0-1) from regex matching */
  patternStrength: number;
  /** Type of sensitive data */
  dataType: SensitiveDataType;
  /** Pattern severity */
  severity?: PatternSeverity;
  /** Full surrounding text for context analysis */
  fullText?: string;
  /** Position of match in full text */
  matchPosition?: number;
  /** Pre-calculated entropy (optional, will calculate if not provided) */
  entropy?: number;
  /** Pre-calculated context score (optional, will calculate if not provided) */
  contextScore?: ContextScore;
}

/**
 * Detailed confidence calculation result
 */
export interface ConfidenceResult {
  /** Final confidence score (0-100) */
  confidence: number;
  /** Component breakdown */
  components: {
    /** Pattern matching component (0-1) */
    patternScore: number;
    /** Entropy component (0-1) */
    entropyScore: number;
    /** Context component (0-1) */
    contextScore: number;
    /** Type-specific adjustments (0-1) */
    typeAdjustment: number;
  };
  /** Individual factor contributions */
  factors: ConfidenceFactor[];
  /** Overall assessment */
  assessment: 'very_high' | 'high' | 'medium' | 'low' | 'very_low';
  /** Reasons for the confidence level */
  reasons: string[];
}

/**
 * Individual factor affecting confidence
 */
export interface ConfidenceFactor {
  name: string;
  impact: number; // positive or negative adjustment
  description: string;
}

/**
 * Weight configuration for confidence components
 */
export interface ConfidenceWeights {
  pattern: number;
  entropy: number;
  context: number;
  type: number;
}

/**
 * Default weights for confidence calculation
 */
export const DEFAULT_WEIGHTS: ConfidenceWeights = {
  pattern: 0.40,  // Pattern matching is important
  entropy: 0.25,  // Entropy helps distinguish real secrets
  context: 0.20,  // Context words provide valuable hints
  type: 0.15,     // Some types are inherently more likely
};

/**
 * Type-specific confidence adjustments
 * Some data types have more reliable patterns
 */
const TYPE_CONFIDENCE_ADJUSTMENTS: Record<SensitiveDataType, number> = {
  private_key: 0.95,       // Private keys are very distinctive
  api_key: 0.80,           // API keys have specific formats
  token: 0.75,             // Tokens are usually distinctive
  connection_string: 0.85, // Connection strings have clear formats
  password: 0.60,          // Passwords can be false positives
  credit_card: 0.90,       // Credit cards have checksum validation
  ssn: 0.85,               // SSNs have specific format
  email: 0.50,             // Emails are often intentional
  phone: 0.40,             // Phone numbers are often displayed
  webhook: 0.80,           // Webhooks have specific URL patterns
  wallet: 0.85,            // Crypto wallets have distinctive formats
  financial: 0.70,         // Financial data varies
  healthcare: 0.75,        // Healthcare IDs have specific formats
  identity: 0.70,          // Identity docs vary
  custom: 0.65,            // Custom patterns vary
};

/**
 * Calculate confidence score for a match
 *
 * @param input - Match data for confidence calculation
 * @param weights - Weight configuration (optional)
 * @returns Detailed confidence result
 */
export function calculateConfidence(
  input: ConfidenceInput,
  weights: ConfidenceWeights = DEFAULT_WEIGHTS
): ConfidenceResult {
  const factors: ConfidenceFactor[] = [];
  const reasons: string[] = [];

  // 1. Pattern score (already provided)
  const patternScore = Math.min(1, Math.max(0, input.patternStrength));
  if (patternScore > 0.9) {
    factors.push({
      name: 'strong_pattern',
      impact: 0.1,
      description: 'Pattern match is very strong',
    });
  } else if (patternScore < 0.6) {
    factors.push({
      name: 'weak_pattern',
      impact: -0.1,
      description: 'Pattern match is weak',
    });
  }

  // 2. Entropy score
  let entropyRaw: number;
  if (input.entropy !== undefined) {
    entropyRaw = input.entropy;
  } else {
    entropyRaw = calculateEntropy(input.matchText);
  }

  const entropyScore = calculateEntropyComponent(entropyRaw, input.matchText.length);
  if (entropyRaw >= 5.0) {
    factors.push({
      name: 'high_entropy',
      impact: 0.15,
      description: `High entropy (${entropyRaw.toFixed(2)}) indicates randomness`,
    });
    reasons.push('Text has high randomness typical of secrets');
  } else if (entropyRaw < DEFAULT_ENTROPY_THRESHOLD && input.matchText.length > 12) {
    factors.push({
      name: 'low_entropy',
      impact: -0.1,
      description: `Low entropy (${entropyRaw.toFixed(2)}) may indicate non-secret`,
    });
  }

  // 3. Context score
  let contextResult: ContextScore;
  if (input.contextScore) {
    contextResult = input.contextScore;
  } else if (input.fullText && input.matchPosition !== undefined) {
    contextResult = getContextScore(input.fullText, input.matchPosition, input.matchText.length);
  } else {
    contextResult = { score: 0.5, foundWords: [], proximityScore: 0, densityScore: 0, hasStrongContext: false };
  }

  const contextScore = contextResult.score;
  if (contextResult.hasStrongContext) {
    factors.push({
      name: 'strong_context',
      impact: 0.15,
      description: 'Found strong secret-indicating words nearby',
    });
    reasons.push(`Secret-indicating words nearby: ${contextResult.foundWords.slice(0, 3).map(w => w.word).join(', ')}`);
  } else if (contextResult.foundWords.length === 0) {
    factors.push({
      name: 'no_context',
      impact: -0.05,
      description: 'No secret-indicating context words found',
    });
  }

  // 4. Type adjustment
  const typeAdjustment = TYPE_CONFIDENCE_ADJUSTMENTS[input.dataType] || 0.65;
  if (typeAdjustment > 0.8) {
    reasons.push(`${input.dataType} patterns are highly reliable`);
  }

  // 5. Severity boost
  if (input.severity === 'high') {
    factors.push({
      name: 'high_severity',
      impact: 0.05,
      description: 'Pattern marked as high severity',
    });
  }

  // 6. Length analysis
  if (input.matchText.length >= 32) {
    factors.push({
      name: 'long_match',
      impact: 0.05,
      description: 'Longer secrets are more credible',
    });
  } else if (input.matchText.length < 10) {
    factors.push({
      name: 'short_match',
      impact: -0.1,
      description: 'Very short matches may be false positives',
    });
  }

  // 7. Character set diversity
  const hasUppercase = /[A-Z]/.test(input.matchText);
  const hasLowercase = /[a-z]/.test(input.matchText);
  const hasDigits = /[0-9]/.test(input.matchText);
  const hasSpecial = /[^A-Za-z0-9]/.test(input.matchText);
  const charsetDiversity = [hasUppercase, hasLowercase, hasDigits, hasSpecial].filter(Boolean).length;

  if (charsetDiversity >= 3) {
    factors.push({
      name: 'diverse_charset',
      impact: 0.05,
      description: 'Uses multiple character types (typical of secrets)',
    });
  }

  // Calculate weighted base score
  const baseScore =
    patternScore * weights.pattern +
    entropyScore * weights.entropy +
    contextScore * weights.context +
    typeAdjustment * weights.type;

  // Apply factor adjustments
  let adjustedScore = baseScore;
  for (const factor of factors) {
    adjustedScore += factor.impact;
  }

  // Clamp to 0-1 and convert to 0-100
  const confidence = Math.round(Math.min(100, Math.max(0, adjustedScore * 100)));

  // Determine assessment
  let assessment: ConfidenceResult['assessment'];
  if (confidence >= 90) {
    assessment = 'very_high';
  } else if (confidence >= 70) {
    assessment = 'high';
  } else if (confidence >= 50) {
    assessment = 'medium';
  } else if (confidence >= 30) {
    assessment = 'low';
  } else {
    assessment = 'very_low';
  }

  return {
    confidence,
    components: {
      patternScore,
      entropyScore,
      contextScore,
      typeAdjustment,
    },
    factors,
    assessment,
    reasons,
  };
}

/**
 * Convert raw entropy to a 0-1 score for confidence calculation
 */
function calculateEntropyComponent(entropy: number, length: number): number {
  // Scale entropy to 0-1 based on expected ranges
  // Entropy below 3 is suspicious (too regular)
  // Entropy 4-6 is typical for secrets
  // Entropy above 6 is very random

  if (entropy < 2) {
    return 0.2;
  } else if (entropy < 3) {
    return 0.4;
  } else if (entropy < 4) {
    return 0.6;
  } else if (entropy < 5) {
    return 0.8;
  } else if (entropy < 6) {
    return 0.95;
  } else {
    return 1.0;
  }
}

/**
 * Quick confidence check without detailed analysis
 * Useful for filtering before full calculation
 *
 * @param matchText - The matched text
 * @param patternStrength - Pattern match strength
 * @param dataType - Type of sensitive data
 * @returns Estimated confidence (0-100)
 */
export function quickConfidenceEstimate(
  matchText: string,
  patternStrength: number,
  dataType: SensitiveDataType
): number {
  const entropy = calculateEntropy(matchText);
  const typeWeight = TYPE_CONFIDENCE_ADJUSTMENTS[dataType] || 0.65;

  // Simple weighted average
  const entropyWeight = entropy >= DEFAULT_ENTROPY_THRESHOLD ? 0.8 : 0.4;

  return Math.round((patternStrength * 0.5 + entropyWeight * 0.3 + typeWeight * 0.2) * 100);
}

/**
 * Check if a confidence score meets the threshold
 *
 * @param confidence - Confidence score (0-100)
 * @param threshold - Threshold (default 70)
 * @returns True if confidence meets threshold
 */
export function meetsConfidenceThreshold(
  confidence: number,
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD
): boolean {
  return confidence >= threshold;
}

/**
 * Batch calculate confidence for multiple matches
 *
 * @param inputs - Array of confidence inputs
 * @param weights - Weight configuration
 * @returns Array of confidence results
 */
export function batchCalculateConfidence(
  inputs: ConfidenceInput[],
  weights: ConfidenceWeights = DEFAULT_WEIGHTS
): ConfidenceResult[] {
  return inputs.map((input) => calculateConfidence(input, weights));
}

/**
 * Filter matches by confidence threshold
 *
 * @param matches - Array of {match, confidence}
 * @param threshold - Minimum confidence
 * @returns Filtered matches that meet threshold
 */
export function filterByConfidence<T extends { confidence: number }>(
  matches: T[],
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD
): T[] {
  return matches.filter((m) => m.confidence >= threshold);
}

/**
 * Sort matches by confidence (highest first)
 */
export function sortByConfidence<T extends { confidence: number }>(matches: T[]): T[] {
  return [...matches].sort((a, b) => b.confidence - a.confidence);
}

/**
 * Get recommended threshold based on sensitivity level
 */
export function getThresholdForSensitivity(
  sensitivity: 'low' | 'medium' | 'high'
): number {
  switch (sensitivity) {
    case 'high':
      return 50; // Catch more potential secrets
    case 'medium':
      return 70; // Balanced
    case 'low':
      return 85; // Only high-confidence matches
    default:
      return DEFAULT_CONFIDENCE_THRESHOLD;
  }
}
