/**
 * Report Generator for ScreenshotGuard
 * Generates JSON reports documenting redaction activity
 *
 * SECURITY: Reports contain ONLY:
 * - Coordinates of redacted regions
 * - Hashed secrets (for deduplication)
 * - Statistics and metadata
 * - NEVER plaintext secrets
 */

import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  RedactionReport,
  RedactedRegion,
  DetectionSummary,
  ProcessingStats,
  SourceMetadata,
  REPORT_VERSION,
} from './reportTypes';
import { hashSecret, getInstallationId } from './hashGenerator';
import { CaptureResult, DetectionResult, DetectionMatch, SensitiveDataType, PatternCategory } from '../../shared/types';

/**
 * Timing data collected during processing
 */
export interface ProcessingTiming {
  ocrStartMs?: number;
  ocrEndMs?: number;
  detectionStartMs?: number;
  detectionEndMs?: number;
  analysisStartMs?: number;
  analysisEndMs?: number;
  redactionStartMs?: number;
  redactionEndMs?: number;
}

/**
 * Extended detection match with entropy and context scores
 */
export interface ExtendedDetectionMatch extends DetectionMatch {
  /** Shannon entropy score */
  entropyScore: number;
  /** Context word proximity score */
  contextScore: number;
  /** Original plaintext (only used internally, NEVER persisted) */
  _originalText?: string;
}

/**
 * Redaction result data
 */
export interface RedactionResultData {
  /** Number of regions that were redacted */
  redactedCount: number;
  /** Output file path */
  outputPath?: string;
}

/**
 * Detection settings used during processing
 */
export interface DetectionSettings {
  sensitivityLevel: 'low' | 'medium' | 'high';
  confidenceThreshold: number;
  entropyThreshold: number;
  enabledPatternCount: number;
}

/**
 * Generate a complete redaction report
 *
 * @param capture - Original capture data
 * @param detection - Detection result with matches
 * @param redaction - Redaction result
 * @param timing - Processing timing data
 * @param settings - Detection settings used
 * @returns Complete redaction report (safe to persist)
 */
export function generateReport(
  capture: CaptureResult,
  detection: DetectionResult,
  redaction: RedactionResultData,
  timing: ProcessingTiming,
  settings: DetectionSettings
): RedactionReport {
  const now = new Date();

  // Build source metadata
  const source: SourceMetadata = {
    captureId: capture.id,
    captureMode: capture.mode,
    originalWidth: capture.width,
    originalHeight: capture.height,
    redactedPath: redaction.outputPath,
  };

  // Build regions (with hashed secrets, no plaintext)
  const regions = buildRedactedRegions(detection.matches);

  // Build summary statistics
  const summary = buildDetectionSummary(detection.matches);

  // Build processing stats
  const stats = buildProcessingStats(timing, detection.matches.length);

  const report: RedactionReport = {
    version: REPORT_VERSION,
    reportId: uuidv4(),
    timestamp: now.toISOString(),
    timestampMs: now.getTime(),
    source,
    summary,
    regions,
    stats,
    settings: {
      sensitivityLevel: settings.sensitivityLevel,
      confidenceThreshold: settings.confidenceThreshold,
      entropyThreshold: settings.entropyThreshold,
      enabledPatternCount: settings.enabledPatternCount,
    },
    installationId: getInstallationId(),
  };

  return report;
}

/**
 * Build redacted regions from detection matches
 * Hashes all secret text for safe storage
 */
function buildRedactedRegions(matches: DetectionMatch[]): RedactedRegion[] {
  return matches.map((match) => {
    // Get entropy and context scores if available
    const extendedMatch = match as ExtendedDetectionMatch;
    const entropyScore = extendedMatch.entropyScore ?? 0;
    const contextScore = extendedMatch.contextScore ?? 0;

    // Get original text for hashing (falls back to masked text if not available)
    const originalText = extendedMatch._originalText || match.text;

    return {
      id: match.id,
      type: match.type,
      patternName: match.patternName,
      bounds: { ...match.bounds },
      confidence: Math.round(match.confidence * 100), // Convert to 0-100
      entropyScore: Math.round(entropyScore * 100) / 100,
      contextScore: Math.round(contextScore * 100) / 100,
      secretHash: hashSecret(originalText),
      wasRedacted: match.redacted,
    };
  });
}

/**
 * Build detection summary statistics
 */
function buildDetectionSummary(matches: DetectionMatch[]): DetectionSummary {
  // Initialize counters
  const byType: Record<SensitiveDataType, number> = {} as Record<SensitiveDataType, number>;
  const byCategory: Record<PatternCategory, number> = {} as Record<PatternCategory, number>;
  const byConfidence = { high: 0, medium: 0, low: 0 };

  let totalConfidence = 0;
  let totalEntropy = 0;

  for (const match of matches) {
    // Count by type
    byType[match.type] = (byType[match.type] || 0) + 1;

    // Count by confidence level
    const confidencePercent = match.confidence * 100;
    if (confidencePercent >= 80) {
      byConfidence.high++;
    } else if (confidencePercent >= 50) {
      byConfidence.medium++;
    } else {
      byConfidence.low++;
    }

    totalConfidence += match.confidence;

    // Get entropy if available
    const extendedMatch = match as ExtendedDetectionMatch;
    if (extendedMatch.entropyScore !== undefined) {
      totalEntropy += extendedMatch.entropyScore;
    }
  }

  // Map types to categories (simplified - could be more sophisticated)
  const typeToCategory: Record<SensitiveDataType, PatternCategory> = {
    api_key: 'security',
    password: 'security',
    token: 'security',
    private_key: 'security',
    connection_string: 'database',
    webhook: 'communication',
    wallet: 'payment',
    financial: 'finance',
    healthcare: 'healthcare',
    identity: 'identity',
    email: 'personal',
    phone: 'personal',
    ssn: 'identity',
    credit_card: 'finance',
    custom: 'custom',
  };

  for (const [type, count] of Object.entries(byType)) {
    const category = typeToCategory[type as SensitiveDataType] || 'general';
    byCategory[category] = (byCategory[category] || 0) + count;
  }

  return {
    totalCount: matches.length,
    byType,
    byCategory,
    byConfidence,
    averageConfidence: matches.length > 0
      ? Math.round((totalConfidence / matches.length) * 100)
      : 0,
    averageEntropy: matches.length > 0
      ? Math.round((totalEntropy / matches.length) * 100) / 100
      : 0,
  };
}

/**
 * Build processing statistics from timing data
 */
function buildProcessingStats(timing: ProcessingTiming, patternsChecked: number): ProcessingStats {
  const ocrTimeMs = timing.ocrEndMs && timing.ocrStartMs
    ? timing.ocrEndMs - timing.ocrStartMs
    : 0;

  const detectionTimeMs = timing.detectionEndMs && timing.detectionStartMs
    ? timing.detectionEndMs - timing.detectionStartMs
    : 0;

  const analysisTimeMs = timing.analysisEndMs && timing.analysisStartMs
    ? timing.analysisEndMs - timing.analysisStartMs
    : 0;

  const redactionTimeMs = timing.redactionEndMs && timing.redactionStartMs
    ? timing.redactionEndMs - timing.redactionStartMs
    : 0;

  const totalTimeMs = ocrTimeMs + detectionTimeMs + analysisTimeMs + redactionTimeMs;

  return {
    ocrTimeMs,
    detectionTimeMs,
    analysisTimeMs,
    redactionTimeMs,
    totalTimeMs,
    patternsChecked,
    wordsExtracted: 0, // Will be set by caller if available
  };
}

/**
 * Save report to disk alongside the redacted image
 *
 * @param report - The report to save
 * @param imagePath - Path to the redacted image
 * @returns Path to the saved report
 */
export function saveReport(report: RedactionReport, imagePath: string): string {
  const reportPath = imagePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.report.json');

  const jsonContent = JSON.stringify(report, null, 2);
  fs.writeFileSync(reportPath, jsonContent, 'utf-8');

  return reportPath;
}

/**
 * Load a report from disk
 *
 * @param reportPath - Path to the report JSON file
 * @returns Parsed report
 */
export function loadReport(reportPath: string): RedactionReport {
  const content = fs.readFileSync(reportPath, 'utf-8');
  return JSON.parse(content) as RedactionReport;
}

/**
 * Find report for an image file
 *
 * @param imagePath - Path to the image file
 * @returns Report if found, null otherwise
 */
export function findReportForImage(imagePath: string): RedactionReport | null {
  const reportPath = imagePath.replace(/\.(png|jpg|jpeg|webp)$/i, '.report.json');

  if (fs.existsSync(reportPath)) {
    try {
      return loadReport(reportPath);
    } catch (error) {
      console.warn('Failed to load report:', error);
    }
  }

  return null;
}

/**
 * Check if a secret hash appears in any of the given reports
 * Useful for identifying recurring secrets across captures
 *
 * @param secretHash - Hash to search for
 * @param reports - Reports to search
 * @returns Reports containing the hash
 */
export function findReportsWithSecretHash(
  secretHash: string,
  reports: RedactionReport[]
): RedactionReport[] {
  return reports.filter((report) =>
    report.regions.some((region) => region.secretHash === secretHash)
  );
}

/**
 * Merge summaries from multiple reports
 * Useful for aggregate statistics
 */
export function mergeSummaries(reports: RedactionReport[]): DetectionSummary {
  const merged: DetectionSummary = {
    totalCount: 0,
    byType: {} as Record<SensitiveDataType, number>,
    byCategory: {} as Record<PatternCategory, number>,
    byConfidence: { high: 0, medium: 0, low: 0 },
    averageConfidence: 0,
    averageEntropy: 0,
  };

  let totalConfidence = 0;
  let totalEntropy = 0;

  for (const report of reports) {
    merged.totalCount += report.summary.totalCount;

    // Merge by type
    for (const [type, count] of Object.entries(report.summary.byType)) {
      merged.byType[type as SensitiveDataType] =
        (merged.byType[type as SensitiveDataType] || 0) + count;
    }

    // Merge by category
    for (const [category, count] of Object.entries(report.summary.byCategory)) {
      merged.byCategory[category as PatternCategory] =
        (merged.byCategory[category as PatternCategory] || 0) + count;
    }

    // Merge confidence counts
    merged.byConfidence.high += report.summary.byConfidence.high;
    merged.byConfidence.medium += report.summary.byConfidence.medium;
    merged.byConfidence.low += report.summary.byConfidence.low;

    // Sum for averages
    totalConfidence += report.summary.averageConfidence * report.summary.totalCount;
    totalEntropy += report.summary.averageEntropy * report.summary.totalCount;
  }

  // Calculate averages
  if (merged.totalCount > 0) {
    merged.averageConfidence = Math.round(totalConfidence / merged.totalCount);
    merged.averageEntropy = Math.round((totalEntropy / merged.totalCount) * 100) / 100;
  }

  return merged;
}
