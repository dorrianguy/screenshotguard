/**
 * OCR Module for ScreenshotGuard
 * Exports all OCR-related functionality
 */

// Types
export type {
  OCRBoundingBox,
  OCRWord,
  OCRLine,
  OCRParagraph,
  OCRResult,
  OCRProgress,
  OCRProgressCallback,
  OCREngineOptions,
  OCRSecretMatch,
  OCRSecretFindResult,
} from './ocrTypes';

export { DEFAULT_OCR_OPTIONS } from './ocrTypes';

// OCR Engine
export {
  OCREngine,
  getOCREngine,
  extractText,
  terminateOCREngine,
} from './ocrEngine';

// Text Matcher
export {
  findSecretsInOCR,
  quickSecretCheck,
} from './textMatcher';
