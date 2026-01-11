/**
 * Detection Module Index
 * Exports all entropy, context, and confidence utilities
 */

// Entropy checker exports
export {
  calculateEntropy,
  calculateNormalizedEntropy,
  isLikelySecret,
  analyzeEntropy,
  batchAnalyzeEntropy,
  DEFAULT_ENTROPY_THRESHOLD,
  MIN_LENGTH_FOR_ENTROPY,
} from './entropyChecker';

export type {
  EntropyAnalysis,
  CharsetAnalysis,
} from './entropyChecker';

// Context scoring exports
export {
  getContextScore,
  batchAnalyzeContext,
  hasHighPriorityContext,
  findContextWords,
  getQuickContextScore,
  CONTEXT_WORDS,
  DEFAULT_CONTEXT_WINDOW,
} from './contextScoring';

export type {
  ContextScore,
  ContextWord,
} from './contextScoring';

// Confidence calculator exports
export {
  calculateConfidence,
  quickConfidenceEstimate,
  meetsConfidenceThreshold,
  batchCalculateConfidence,
  filterByConfidence,
  sortByConfidence,
  getThresholdForSensitivity,
  DEFAULT_CONFIDENCE_THRESHOLD,
  MINIMUM_CONFIDENCE,
  DEFAULT_WEIGHTS,
} from './confidenceCalculator';

export type {
  ConfidenceInput,
  ConfidenceResult,
  ConfidenceFactor,
  ConfidenceWeights,
} from './confidenceCalculator';
