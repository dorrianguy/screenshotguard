/**
 * Entropy Checker for ScreenshotGuard
 * Calculates Shannon entropy to identify high-randomness strings (likely secrets)
 *
 * Shannon entropy measures the unpredictability of a string.
 * - Low entropy (< 3): Predictable, repetitive (e.g., "aaaaaaa", "123123123")
 * - Medium entropy (3-4.5): Normal text, words, sentences
 * - High entropy (> 4.5): Random/secret-like (e.g., API keys, passwords, tokens)
 *
 * This helps distinguish real secrets from false positives.
 */

/**
 * Default entropy threshold for considering text as likely secret
 */
export const DEFAULT_ENTROPY_THRESHOLD = 4.5;

/**
 * Minimum string length for meaningful entropy calculation
 */
export const MIN_LENGTH_FOR_ENTROPY = 8;

/**
 * Calculate Shannon entropy of a string
 * Higher values indicate more randomness/unpredictability
 *
 * @param text - The string to analyze
 * @returns Entropy value (0 to ~8 for ASCII, higher for Unicode)
 */
export function calculateEntropy(text: string): number {
  if (!text || text.length === 0) {
    return 0;
  }

  // Count character frequencies
  const frequencies = new Map<string, number>();
  for (const char of text) {
    frequencies.set(char, (frequencies.get(char) || 0) + 1);
  }

  // Calculate Shannon entropy: -sum(p * log2(p))
  const len = text.length;
  let entropy = 0;

  for (const count of frequencies.values()) {
    const probability = count / len;
    entropy -= probability * Math.log2(probability);
  }

  return entropy;
}

/**
 * Calculate entropy normalized to 0-1 range
 * Based on the maximum possible entropy for the string length
 *
 * @param text - The string to analyze
 * @returns Normalized entropy (0-1)
 */
export function calculateNormalizedEntropy(text: string): number {
  if (!text || text.length <= 1) {
    return 0;
  }

  const entropy = calculateEntropy(text);
  // Maximum entropy is log2(n) where n is the number of unique characters
  // For practical purposes, cap at log2(text.length) or log2(95) for printable ASCII
  const maxEntropy = Math.min(Math.log2(text.length), Math.log2(95));

  return maxEntropy > 0 ? entropy / maxEntropy : 0;
}

/**
 * Check if text is likely a secret based on entropy
 *
 * @param text - The string to analyze
 * @param threshold - Entropy threshold (default 4.5)
 * @returns True if entropy exceeds threshold
 */
export function isLikelySecret(text: string, threshold: number = DEFAULT_ENTROPY_THRESHOLD): boolean {
  // Too short to be meaningful
  if (text.length < MIN_LENGTH_FOR_ENTROPY) {
    return false;
  }

  // Remove common non-random parts that might inflate apparent randomness
  const cleaned = text.replace(/[^a-zA-Z0-9]/g, '');

  if (cleaned.length < MIN_LENGTH_FOR_ENTROPY) {
    return false;
  }

  return calculateEntropy(cleaned) >= threshold;
}

/**
 * Analyze entropy characteristics of a string
 * Provides detailed breakdown for debugging/reporting
 *
 * @param text - The string to analyze
 * @returns Detailed entropy analysis
 */
export function analyzeEntropy(text: string): EntropyAnalysis {
  const entropy = calculateEntropy(text);
  const normalizedEntropy = calculateNormalizedEntropy(text);
  const charsetAnalysis = analyzeCharset(text);

  // Determine if pattern is suspicious
  const isHighEntropy = entropy >= DEFAULT_ENTROPY_THRESHOLD;
  const hasRandomPattern = detectRandomPattern(text);
  const hasRepetition = detectRepetition(text);

  return {
    rawEntropy: entropy,
    normalizedEntropy,
    length: text.length,
    uniqueChars: new Set(text).size,
    charsetAnalysis,
    isHighEntropy,
    hasRandomPattern,
    hasRepetition,
    likelySecret: isHighEntropy && hasRandomPattern && !hasRepetition,
    confidence: calculateEntropyConfidence(entropy, text.length, hasRandomPattern, hasRepetition),
  };
}

/**
 * Entropy analysis result
 */
export interface EntropyAnalysis {
  /** Raw Shannon entropy */
  rawEntropy: number;
  /** Normalized entropy (0-1) */
  normalizedEntropy: number;
  /** String length */
  length: number;
  /** Count of unique characters */
  uniqueChars: number;
  /** Character set breakdown */
  charsetAnalysis: CharsetAnalysis;
  /** Whether entropy exceeds threshold */
  isHighEntropy: boolean;
  /** Whether string exhibits random patterns */
  hasRandomPattern: boolean;
  /** Whether string has significant repetition */
  hasRepetition: boolean;
  /** Overall assessment: is this likely a secret */
  likelySecret: boolean;
  /** Confidence score (0-1) */
  confidence: number;
}

/**
 * Character set analysis
 */
export interface CharsetAnalysis {
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasDigits: boolean;
  hasSpecial: boolean;
  charsetSize: number;
  charsetTypes: number;
}

/**
 * Analyze the character set of a string
 */
function analyzeCharset(text: string): CharsetAnalysis {
  const hasUppercase = /[A-Z]/.test(text);
  const hasLowercase = /[a-z]/.test(text);
  const hasDigits = /[0-9]/.test(text);
  const hasSpecial = /[^A-Za-z0-9]/.test(text);

  let charsetSize = 0;
  let charsetTypes = 0;

  if (hasUppercase) {
    charsetSize += 26;
    charsetTypes++;
  }
  if (hasLowercase) {
    charsetSize += 26;
    charsetTypes++;
  }
  if (hasDigits) {
    charsetSize += 10;
    charsetTypes++;
  }
  if (hasSpecial) {
    charsetSize += 33; // Approximate printable special chars
    charsetTypes++;
  }

  return {
    hasUppercase,
    hasLowercase,
    hasDigits,
    hasSpecial,
    charsetSize,
    charsetTypes,
  };
}

/**
 * Detect if string exhibits random-looking patterns
 * Secrets typically have mixed case, numbers, and special chars
 */
function detectRandomPattern(text: string): boolean {
  const charset = analyzeCharset(text);

  // Secrets typically use multiple character types
  if (charset.charsetTypes < 2) {
    return false;
  }

  // Check for common patterns that indicate non-randomness
  const commonPatterns = [
    /^[A-Z]+$/, // All uppercase
    /^[a-z]+$/, // All lowercase
    /^[0-9]+$/, // All digits
    /^(.)\1+$/, // All same character
    /^(..+?)\1+$/, // Short repeating pattern
  ];

  for (const pattern of commonPatterns) {
    if (pattern.test(text)) {
      return false;
    }
  }

  return true;
}

/**
 * Detect significant repetition in a string
 * Secrets rarely have repeating sequences
 */
function detectRepetition(text: string): boolean {
  if (text.length < 6) {
    return false;
  }

  // Check for character-level repetition
  const frequencies = new Map<string, number>();
  for (const char of text) {
    frequencies.set(char, (frequencies.get(char) || 0) + 1);
  }

  // If any character appears more than 30% of the time, it's repetitive
  for (const count of frequencies.values()) {
    if (count / text.length > 0.3) {
      return true;
    }
  }

  // Check for substring repetition
  for (let len = 2; len <= Math.floor(text.length / 3); len++) {
    const pattern = text.substring(0, len);
    const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    const matches = text.match(regex);
    if (matches && matches.length >= 3) {
      return true;
    }
  }

  return false;
}

/**
 * Calculate confidence score based on entropy and other factors
 */
function calculateEntropyConfidence(
  entropy: number,
  length: number,
  hasRandomPattern: boolean,
  hasRepetition: boolean
): number {
  let confidence = 0;

  // Base confidence from entropy
  if (entropy >= 5.5) {
    confidence = 0.9;
  } else if (entropy >= 5.0) {
    confidence = 0.8;
  } else if (entropy >= 4.5) {
    confidence = 0.7;
  } else if (entropy >= 4.0) {
    confidence = 0.5;
  } else if (entropy >= 3.5) {
    confidence = 0.3;
  } else {
    confidence = 0.1;
  }

  // Adjust for length (longer secrets are more credible)
  if (length >= 32) {
    confidence = Math.min(1, confidence + 0.1);
  } else if (length >= 20) {
    confidence = Math.min(1, confidence + 0.05);
  } else if (length < 12) {
    confidence = Math.max(0, confidence - 0.1);
  }

  // Adjust for pattern analysis
  if (hasRandomPattern) {
    confidence = Math.min(1, confidence + 0.05);
  } else {
    confidence = Math.max(0, confidence - 0.15);
  }

  if (hasRepetition) {
    confidence = Math.max(0, confidence - 0.2);
  }

  return Math.round(confidence * 100) / 100;
}

/**
 * Batch analyze multiple strings for entropy
 * Efficient for processing OCR results
 *
 * @param texts - Array of strings to analyze
 * @param threshold - Entropy threshold
 * @returns Map of text to entropy analysis
 */
export function batchAnalyzeEntropy(
  texts: string[],
  threshold: number = DEFAULT_ENTROPY_THRESHOLD
): Map<string, EntropyAnalysis> {
  const results = new Map<string, EntropyAnalysis>();

  for (const text of texts) {
    if (text.length >= MIN_LENGTH_FOR_ENTROPY) {
      results.set(text, analyzeEntropy(text));
    }
  }

  return results;
}
