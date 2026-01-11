/**
 * Secret Detection Module for ScreenshotGuard
 * Integrates OCR engine with pattern matching for sensitive data detection
 *
 * Enhanced with:
 * - Shannon entropy analysis for identifying high-randomness strings
 * - Context scoring for nearby secret-indicating keywords
 * - Combined confidence scoring for better accuracy
 */

import { DetectionMatch, DetectionResult, SecretPattern, SensitiveDataType } from '../shared/types';
import { getPatterns } from './store';
import { getPatternConfidence } from './patterns';
import { v4 as uuidv4 } from 'uuid';

// Import entropy and context analysis modules
import { calculateEntropy, analyzeEntropy, DEFAULT_ENTROPY_THRESHOLD, EntropyAnalysis } from './detection/entropyChecker';
import { getContextScore, ContextScore } from './detection/contextScoring';
import {
  calculateConfidence,
  ConfidenceResult,
  DEFAULT_CONFIDENCE_THRESHOLD,
  getThresholdForSensitivity,
} from './detection/confidenceCalculator';
import {
  extractText as ocrExtractText,
  findSecretsInOCR,
  OCRResult,
  OCRProgressCallback,
  OCRSecretMatch,
  terminateOCREngine,
  getOCREngine,
} from './ocr';

// Re-export for backward compatibility with legacy interface
interface LegacyOCRWord {
  text: string;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  confidence: number;
}

interface LegacyOCRResult {
  text: string;
  words: LegacyOCRWord[];
}

/**
 * Extended detection match with entropy and context scores
 */
export interface ExtendedDetectionMatch extends DetectionMatch {
  /** Shannon entropy score of the matched text */
  entropyScore: number;
  /** Context score based on nearby keywords */
  contextScore: number;
  /** Detailed confidence breakdown */
  confidenceDetails?: ConfidenceResult;
  /** Original unmasked text (only kept in memory, never persisted) */
  _originalText?: string;
}

/**
 * Extended detection result with analysis metadata
 */
export interface ExtendedDetectionResult extends DetectionResult {
  /** Extended matches with entropy and context */
  matches: ExtendedDetectionMatch[];
  /** Analysis timing breakdown */
  timing?: {
    ocrTimeMs: number;
    detectionTimeMs: number;
    analysisTimeMs: number;
  };
  /** Configuration used for detection */
  config?: {
    sensitivityLevel: 'low' | 'medium' | 'high';
    confidenceThreshold: number;
    entropyThreshold: number;
  };
}

/**
 * Progress callback for detection process
 */
export type DetectionProgressCallback = (progress: {
  stage: 'ocr' | 'matching' | 'complete';
  progress: number;
  message: string;
}) => void;

/**
 * Extract text from image using the new OCR engine
 * Maintains backward compatibility with legacy format
 */
export async function extractText(imageData: string): Promise<LegacyOCRResult> {
  const result = await ocrExtractText(imageData);

  // Convert to legacy format for backward compatibility
  const words: LegacyOCRWord[] = result.words.map(word => ({
    text: word.text,
    bbox: {
      x0: word.bbox.x,
      y0: word.bbox.y,
      x1: word.bbox.x + word.bbox.width,
      y1: word.bbox.y + word.bbox.height,
    },
    confidence: word.confidence,
  }));

  return {
    text: result.text,
    words,
  };
}

/**
 * Extract text with progress callback using the new OCR engine
 */
export async function extractTextWithProgress(
  imageData: string,
  progressCallback?: OCRProgressCallback
): Promise<OCRResult> {
  return ocrExtractText(imageData, progressCallback);
}

/**
 * Detect secrets in an image with optional progress callback
 * This is the new recommended API that uses the worker pool
 */
export async function detectSecretsWithProgress(
  captureId: string,
  imageData: string,
  sensitivityLevel: 'low' | 'medium' | 'high' = 'medium',
  progressCallback?: DetectionProgressCallback
): Promise<DetectionResult> {
  const startTime = Date.now();

  // Get enabled patterns
  const patterns = getPatterns().filter(p => p.enabled);

  progressCallback?.({
    stage: 'ocr',
    progress: 0,
    message: 'Extracting text from image...',
  });

  // Extract text using the new OCR engine with progress
  const ocrResult = await ocrExtractText(imageData, (ocrProgress) => {
    progressCallback?.({
      stage: 'ocr',
      progress: ocrProgress.progress * 0.7, // OCR is 70% of the work
      message: ocrProgress.message,
    });
  });

  progressCallback?.({
    stage: 'matching',
    progress: 70,
    message: 'Analyzing text for sensitive data...',
  });

  // Confidence threshold based on sensitivity
  const confidenceThreshold = sensitivityLevel === 'high' ? 0.5 : sensitivityLevel === 'medium' ? 0.7 : 0.85;

  // Find secrets using the new matcher
  const secretResult = findSecretsInOCR(ocrResult, patterns);

  progressCallback?.({
    stage: 'matching',
    progress: 90,
    message: 'Processing matches...',
  });

  // Convert OCRSecretMatch to DetectionMatch
  const matches: DetectionMatch[] = secretResult.matches
    .filter(match => match.combinedConfidence >= confidenceThreshold)
    .map(match => ({
      id: uuidv4(),
      type: getPatternType(match.patternId, patterns),
      patternName: match.patternName,
      text: match.maskedText,
      confidence: match.combinedConfidence,
      bounds: {
        x: match.combinedBounds.x,
        y: match.combinedBounds.y,
        width: match.combinedBounds.width,
        height: match.combinedBounds.height,
      },
      redacted: true, // Auto-redact by default
    }));

  const processingTime = Date.now() - startTime;

  progressCallback?.({
    stage: 'complete',
    progress: 100,
    message: `Found ${matches.length} potential secrets`,
  });

  return {
    captureId,
    matches,
    processingTime,
  };
}

/**
 * Get pattern type by ID
 */
function getPatternType(patternId: string, patterns: SecretPattern[]): SensitiveDataType {
  const pattern = patterns.find(p => p.id === patternId);
  return pattern?.type || 'custom';
}

/**
 * Enhanced detect secrets with entropy and context analysis
 * This is the new recommended API that provides full analysis
 */
export async function detectSecretsEnhanced(
  captureId: string,
  imageData: string,
  sensitivityLevel: 'low' | 'medium' | 'high' = 'medium',
  progressCallback?: DetectionProgressCallback
): Promise<ExtendedDetectionResult> {
  const startTime = Date.now();
  let ocrEndTime = startTime;
  let detectionEndTime = startTime;

  // Get enabled patterns
  const patterns = getPatterns().filter(p => p.enabled);

  // Get appropriate thresholds for sensitivity
  const confidenceThreshold = getThresholdForSensitivity(sensitivityLevel);
  const entropyThreshold = sensitivityLevel === 'high' ? 3.5 : sensitivityLevel === 'medium' ? 4.0 : 4.5;

  progressCallback?.({
    stage: 'ocr',
    progress: 0,
    message: 'Extracting text from image...',
  });

  // Extract text using the OCR engine
  const ocrResult = await ocrExtractText(imageData, (ocrProgress) => {
    progressCallback?.({
      stage: 'ocr',
      progress: ocrProgress.progress * 0.5, // OCR is 50% of the work
      message: ocrProgress.message,
    });
  });

  ocrEndTime = Date.now();

  progressCallback?.({
    stage: 'matching',
    progress: 50,
    message: 'Detecting patterns...',
  });

  // Find secrets using the pattern matcher
  const secretResult = findSecretsInOCR(ocrResult, patterns);

  detectionEndTime = Date.now();

  progressCallback?.({
    stage: 'matching',
    progress: 70,
    message: 'Analyzing entropy and context...',
  });

  // Enhanced processing with entropy and context
  const fullText = ocrResult.text;
  const enhancedMatches: ExtendedDetectionMatch[] = [];

  for (const match of secretResult.matches) {
    // Get the pattern for additional info
    const pattern = patterns.find(p => p.id === match.patternId);

    // Calculate entropy for the matched text
    const entropyScore = calculateEntropy(match.matchedText);

    // Find the position in the full text for context analysis
    const matchPosition = fullText.indexOf(match.matchedText);

    // Calculate context score
    const contextResult = getContextScore(fullText, matchPosition >= 0 ? matchPosition : 0, match.matchedText.length);

    // Calculate combined confidence
    const confidenceResult = calculateConfidence({
      matchText: match.matchedText,
      patternStrength: match.combinedConfidence,
      dataType: pattern?.type || 'custom',
      severity: pattern?.severity,
      fullText,
      matchPosition: matchPosition >= 0 ? matchPosition : undefined,
      entropy: entropyScore,
      contextScore: contextResult,
    });

    // Only include matches that meet the confidence threshold
    if (confidenceResult.confidence >= confidenceThreshold) {
      enhancedMatches.push({
        id: uuidv4(),
        type: pattern?.type || 'custom',
        patternName: match.patternName,
        text: match.maskedText,
        confidence: confidenceResult.confidence / 100, // Normalize to 0-1 for compatibility
        bounds: {
          x: match.combinedBounds.x,
          y: match.combinedBounds.y,
          width: match.combinedBounds.width,
          height: match.combinedBounds.height,
        },
        redacted: true,
        entropyScore,
        contextScore: contextResult.score,
        confidenceDetails: confidenceResult,
        _originalText: match.matchedText, // Keep for report generation
      });
    }
  }

  const analysisEndTime = Date.now();

  progressCallback?.({
    stage: 'complete',
    progress: 100,
    message: `Found ${enhancedMatches.length} secrets with enhanced analysis`,
  });

  return {
    captureId,
    matches: enhancedMatches,
    processingTime: analysisEndTime - startTime,
    timing: {
      ocrTimeMs: ocrEndTime - startTime,
      detectionTimeMs: detectionEndTime - ocrEndTime,
      analysisTimeMs: analysisEndTime - detectionEndTime,
    },
    config: {
      sensitivityLevel,
      confidenceThreshold,
      entropyThreshold,
    },
  };
}

/**
 * Legacy detectSecrets function - maintained for backward compatibility
 * Uses the new OCR engine internally but returns the same format
 */
export async function detectSecrets(
  captureId: string,
  imageData: string,
  sensitivityLevel: 'low' | 'medium' | 'high' = 'medium'
): Promise<DetectionResult> {
  const startTime = Date.now();

  // Get enabled patterns
  const patterns = getPatterns().filter(p => p.enabled);

  // Extract text from image using legacy function
  const ocrResult = await extractText(imageData);

  const matches: DetectionMatch[] = [];
  const fullText = ocrResult.text;

  // Confidence threshold based on sensitivity
  const confidenceThreshold = sensitivityLevel === 'high' ? 0.5 : sensitivityLevel === 'medium' ? 0.7 : 0.85;

  // Check each pattern against the full text
  for (const pattern of patterns) {
    try {
      const regex = new RegExp(pattern.regex, 'gi');
      let match;

      while ((match = regex.exec(fullText)) !== null) {
        const matchText = match[0];
        const confidence = getPatternConfidence(pattern, matchText);

        if (confidence >= confidenceThreshold) {
          // Find the position of this match in the original image
          const bounds = findMatchBounds(matchText, ocrResult.words);

          if (bounds) {
            matches.push({
              id: uuidv4(),
              type: pattern.type,
              patternName: pattern.name,
              text: maskSensitiveText(matchText, pattern.type),
              confidence,
              bounds,
              redacted: true, // Auto-redact by default
            });
          }
        }
      }
    } catch (e) {
      console.error(`Invalid regex pattern: ${pattern.name}`, e);
    }
  }

  // De-duplicate overlapping matches
  const dedupedMatches = deduplicateMatches(matches);

  const processingTime = Date.now() - startTime;

  return {
    captureId,
    matches: dedupedMatches,
    processingTime,
  };
}

/**
 * Find the bounding box for a matched text (legacy helper)
 */
function findMatchBounds(
  matchText: string,
  words: LegacyOCRWord[]
): { x: number; y: number; width: number; height: number } | null {
  const matchWords = matchText.split(/\s+/);

  // Try to find consecutive words that match
  for (let i = 0; i <= words.length - matchWords.length; i++) {
    let found = true;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = 0;
    let maxY = 0;

    for (let j = 0; j < matchWords.length; j++) {
      const word = words[i + j];
      if (!word || !word.text.toLowerCase().includes(matchWords[j].toLowerCase().replace(/[^a-z0-9]/gi, ''))) {
        found = false;
        break;
      }

      minX = Math.min(minX, word.bbox.x0);
      minY = Math.min(minY, word.bbox.y0);
      maxX = Math.max(maxX, word.bbox.x1);
      maxY = Math.max(maxY, word.bbox.y1);
    }

    if (found) {
      return {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      };
    }
  }

  // Fallback: search for partial match in individual words
  for (const word of words) {
    if (matchText.toLowerCase().includes(word.text.toLowerCase()) ||
        word.text.toLowerCase().includes(matchText.toLowerCase().substring(0, 10))) {
      return {
        x: word.bbox.x0,
        y: word.bbox.y0,
        width: word.bbox.x1 - word.bbox.x0,
        height: word.bbox.y1 - word.bbox.y0,
      };
    }
  }

  return null;
}

/**
 * Mask sensitive text for display
 */
function maskSensitiveText(text: string, type: SensitiveDataType): string {
  switch (type) {
    case 'api_key':
    case 'token':
      // Show first 4 and last 4 characters
      if (text.length > 12) {
        return `${text.substring(0, 8)}...${text.substring(text.length - 4)}`;
      }
      return text.substring(0, 4) + '****';

    case 'password':
      return '********';

    case 'email':
      const atIndex = text.indexOf('@');
      if (atIndex > 0) {
        const [local, domain] = text.split('@');
        if (local && domain) {
          return `${local.substring(0, 2)}***@${domain}`;
        }
      }
      return '***@***.***';

    case 'phone':
      return text.replace(/\d(?=\d{4})/g, '*');

    case 'ssn':
      return '***-**-' + text.slice(-4);

    case 'credit_card':
      return '**** **** **** ' + text.slice(-4);

    case 'private_key':
      return '-----[PRIVATE KEY]-----';

    case 'connection_string':
      // Hide password in connection string
      return text.replace(/:([^:@]+)@/, ':****@');

    case 'webhook':
      const urlMatch = text.match(/^(https?:\/\/[^/]+)/);
      if (urlMatch) {
        return urlMatch[1] + '/****';
      }
      return '****';

    case 'wallet':
      if (text.length > 16) {
        return `${text.substring(0, 6)}...${text.substring(text.length - 4)}`;
      }
      return '****';

    case 'financial':
    case 'healthcare':
    case 'identity':
      if (text.length > 8) {
        return `${text.substring(0, 4)}****${text.substring(text.length - 2)}`;
      }
      return '****';

    default:
      if (text.length > 8) {
        return `${text.substring(0, 4)}...`;
      }
      return '****';
  }
}

/**
 * Remove overlapping matches, keeping the one with higher confidence
 */
function deduplicateMatches(matches: DetectionMatch[]): DetectionMatch[] {
  const result: DetectionMatch[] = [];

  for (const match of matches) {
    let isDuplicate = false;

    for (let i = 0; i < result.length; i++) {
      const existing = result[i];

      // Check for significant overlap
      const overlapX = Math.max(0,
        Math.min(match.bounds.x + match.bounds.width, existing.bounds.x + existing.bounds.width) -
        Math.max(match.bounds.x, existing.bounds.x)
      );
      const overlapY = Math.max(0,
        Math.min(match.bounds.y + match.bounds.height, existing.bounds.y + existing.bounds.height) -
        Math.max(match.bounds.y, existing.bounds.y)
      );
      const overlapArea = overlapX * overlapY;

      const matchArea = match.bounds.width * match.bounds.height;
      const existingArea = existing.bounds.width * existing.bounds.height;

      // If overlap is more than 50% of either area
      if (overlapArea > 0.5 * Math.min(matchArea, existingArea)) {
        isDuplicate = true;
        // Keep the one with higher confidence
        if (match.confidence > existing.confidence) {
          result[i] = match;
        }
        break;
      }
    }

    if (!isDuplicate) {
      result.push(match);
    }
  }

  return result;
}

/**
 * Initialize the OCR engine (call on app start for faster first detection)
 */
export async function initializeOCREngine(): Promise<void> {
  const engine = getOCREngine();
  await engine.initialize();
}

/**
 * Shutdown the OCR engine (call on app quit)
 */
export async function shutdownOCREngine(): Promise<void> {
  await terminateOCREngine();
}

/**
 * Get OCR engine status
 */
export function getOCREngineStatus(): {
  total: number;
  busy: number;
  available: number;
  initialized: boolean;
} {
  const engine = getOCREngine();
  return engine.getPoolStatus();
}

// Re-export entropy and confidence utilities for external use
export {
  calculateEntropy,
  analyzeEntropy,
  DEFAULT_ENTROPY_THRESHOLD,
} from './detection/entropyChecker';

export {
  getContextScore,
  CONTEXT_WORDS,
} from './detection/contextScoring';

export {
  calculateConfidence,
  DEFAULT_CONFIDENCE_THRESHOLD,
  getThresholdForSensitivity,
} from './detection/confidenceCalculator';

export type { EntropyAnalysis } from './detection/entropyChecker';
export type { ContextScore } from './detection/contextScoring';
export type { ConfidenceResult } from './detection/confidenceCalculator';
