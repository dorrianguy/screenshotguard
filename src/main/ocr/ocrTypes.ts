/**
 * OCR Types for ScreenshotGuard
 * Defines data structures for OCR processing results
 */

/**
 * Bounding box for OCR elements
 */
export interface OCRBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Individual word recognized by OCR
 */
export interface OCRWord {
  /** The recognized text */
  text: string;
  /** Bounding box in image coordinates */
  bbox: OCRBoundingBox;
  /** Confidence score (0-100) */
  confidence: number;
  /** Baseline position for text alignment */
  baseline?: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}

/**
 * Line of text recognized by OCR (multiple words)
 */
export interface OCRLine {
  /** Full text of the line */
  text: string;
  /** Individual words in the line */
  words: OCRWord[];
  /** Bounding box enclosing the entire line */
  bbox: OCRBoundingBox;
  /** Average confidence for the line */
  confidence: number;
}

/**
 * Paragraph recognized by OCR (multiple lines)
 */
export interface OCRParagraph {
  /** Full text of the paragraph */
  text: string;
  /** Lines in the paragraph */
  lines: OCRLine[];
  /** Bounding box enclosing the entire paragraph */
  bbox: OCRBoundingBox;
  /** Average confidence for the paragraph */
  confidence: number;
}

/**
 * Complete OCR result for an image
 */
export interface OCRResult {
  /** Full extracted text */
  text: string;
  /** All lines detected */
  lines: OCRLine[];
  /** All words detected (flattened from lines) */
  words: OCRWord[];
  /** All paragraphs detected */
  paragraphs?: OCRParagraph[];
  /** Processing time in milliseconds */
  processingTime: number;
  /** Average confidence across all words */
  averageConfidence: number;
  /** Image dimensions */
  imageDimensions?: {
    width: number;
    height: number;
  };
}

/**
 * OCR progress callback data
 */
export interface OCRProgress {
  /** Current status/phase */
  status: 'loading' | 'recognizing' | 'complete';
  /** Progress percentage (0-100) */
  progress: number;
  /** Human-readable status message */
  message: string;
}

/**
 * OCR progress callback function type
 */
export type OCRProgressCallback = (progress: OCRProgress) => void;

/**
 * OCR engine configuration options
 */
export interface OCREngineOptions {
  /** Languages to use for recognition (default: 'eng') */
  languages?: string | string[];
  /** Number of workers in the pool (default: 2) */
  workerPoolSize?: number;
  /** Worker idle timeout in milliseconds (default: 30000) */
  workerIdleTimeout?: number;
  /** Enable text orientation detection */
  detectOrientation?: boolean;
  /** PSM (Page Segmentation Mode) - see Tesseract docs */
  pageSegMode?: number;
  /** OEM (OCR Engine Mode) - see Tesseract docs */
  ocrEngineMode?: number;
}

/**
 * Default OCR engine options
 */
export const DEFAULT_OCR_OPTIONS: OCREngineOptions = {
  languages: 'eng',
  workerPoolSize: 2,
  workerIdleTimeout: 30000,
  detectOrientation: false,
  pageSegMode: 3, // PSM.AUTO - Fully automatic page segmentation
  ocrEngineMode: 2, // OEM.LSTM_ONLY - Neural net LSTM engine only
};

/**
 * Secret match with OCR bounding box information
 */
export interface OCRSecretMatch {
  /** Pattern ID that matched */
  patternId: string;
  /** Pattern name */
  patternName: string;
  /** The matched text */
  matchedText: string;
  /** Masked version of the text for display */
  maskedText: string;
  /** Bounding box(es) covering the match (may span multiple words) */
  boundingBoxes: OCRBoundingBox[];
  /** Combined bounding box enclosing all matched areas */
  combinedBounds: OCRBoundingBox;
  /** Confidence score from OCR */
  ocrConfidence: number;
  /** Confidence score from pattern matching */
  patternConfidence: number;
  /** Combined confidence score */
  combinedConfidence: number;
  /** Index positions in the original text */
  textPosition: {
    start: number;
    end: number;
  };
  /** Context words around the match for scoring */
  contextWords?: string[];
}

/**
 * Result of finding secrets in OCR output
 */
export interface OCRSecretFindResult {
  /** All secret matches found */
  matches: OCRSecretMatch[];
  /** Total processing time */
  processingTime: number;
  /** Total text length analyzed */
  textLength: number;
  /** Number of patterns checked */
  patternsChecked: number;
}
