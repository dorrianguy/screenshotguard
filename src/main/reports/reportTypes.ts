/**
 * Report Types for ScreenshotGuard
 * Defines structures for JSON reports that document redaction activity
 * SECURITY: Reports NEVER contain plaintext secrets - only hashes and coordinates
 */

import { SensitiveDataType, PatternCategory } from '../../shared/types';

/**
 * Bounding box for a redacted region
 * Only contains coordinates, never the actual secret text
 */
export interface RedactedRegion {
  /** Unique identifier for this redaction */
  id: string;
  /** Type of sensitive data detected */
  type: SensitiveDataType;
  /** Pattern name that matched */
  patternName: string;
  /** Bounding box coordinates */
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Confidence score (0-100) */
  confidence: number;
  /** Entropy score of the matched text */
  entropyScore: number;
  /** Context score indicating surrounding secret-related keywords */
  contextScore: number;
  /** Salted SHA-256 hash for deduplication (NOT the actual secret) */
  secretHash: string;
  /** Was this region actually redacted (user may have toggled off) */
  wasRedacted: boolean;
}

/**
 * Summary of detections grouped by type
 */
export interface DetectionSummary {
  /** Total count of detections */
  totalCount: number;
  /** Count by sensitive data type */
  byType: Record<SensitiveDataType, number>;
  /** Count by category */
  byCategory: Record<PatternCategory, number>;
  /** Count by confidence level */
  byConfidence: {
    high: number;   // 80-100
    medium: number; // 50-79
    low: number;    // 0-49
  };
  /** Average confidence score */
  averageConfidence: number;
  /** Average entropy score */
  averageEntropy: number;
}

/**
 * Processing statistics
 */
export interface ProcessingStats {
  /** Time spent on OCR in milliseconds */
  ocrTimeMs: number;
  /** Time spent on pattern detection in milliseconds */
  detectionTimeMs: number;
  /** Time spent on entropy/context analysis in milliseconds */
  analysisTimeMs: number;
  /** Time spent on redaction rendering in milliseconds */
  redactionTimeMs: number;
  /** Total processing time in milliseconds */
  totalTimeMs: number;
  /** Number of patterns checked */
  patternsChecked: number;
  /** Words extracted by OCR */
  wordsExtracted: number;
}

/**
 * Source image metadata (no actual image data)
 */
export interface SourceMetadata {
  /** Original capture ID */
  captureId: string;
  /** Capture mode (region, window, fullscreen) */
  captureMode: 'region' | 'window' | 'fullscreen';
  /** Original dimensions */
  originalWidth: number;
  originalHeight: number;
  /** File path of source (if saved) */
  sourcePath?: string;
  /** File path of redacted output */
  redactedPath?: string;
}

/**
 * Complete redaction report
 * This is the main structure saved as .report.json
 */
export interface RedactionReport {
  /** Report format version */
  version: string;
  /** Unique report ID */
  reportId: string;
  /** ISO 8601 timestamp when report was generated */
  timestamp: string;
  /** Unix timestamp in milliseconds */
  timestampMs: number;
  /** Source image metadata */
  source: SourceMetadata;
  /** Detection summary */
  summary: DetectionSummary;
  /** Individual redacted regions (coordinates only, no plaintext) */
  regions: RedactedRegion[];
  /** Processing statistics */
  stats: ProcessingStats;
  /** Settings used for detection */
  settings: {
    sensitivityLevel: 'low' | 'medium' | 'high';
    confidenceThreshold: number;
    entropyThreshold: number;
    enabledPatternCount: number;
  };
  /** Installation-specific identifier (for cross-report deduplication) */
  installationId: string;
}

/**
 * Report settings that can be configured by user
 */
export interface ReportSettings {
  /** Whether to generate reports automatically */
  autoGenerate: boolean;
  /** Whether to include detailed stats */
  includeStats: boolean;
  /** Whether to include region coordinates */
  includeCoordinates: boolean;
  /** Minimum confidence to include in report */
  minConfidenceForReport: number;
  /** Custom report output directory (if different from image) */
  customOutputDir?: string;
}

/**
 * Default report settings
 */
export const DEFAULT_REPORT_SETTINGS: ReportSettings = {
  autoGenerate: true,
  includeStats: true,
  includeCoordinates: true,
  minConfidenceForReport: 30,
  customOutputDir: undefined,
};

/**
 * Report format version - increment when structure changes
 */
export const REPORT_VERSION = '1.0.0';
