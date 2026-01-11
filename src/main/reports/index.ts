/**
 * Reports Module Index
 * Exports all report generation and hash utilities
 */

// Type exports
export type {
  RedactionReport,
  RedactedRegion,
  DetectionSummary,
  ProcessingStats,
  SourceMetadata,
  ReportSettings,
} from './reportTypes';

// Constant exports
export { REPORT_VERSION, DEFAULT_REPORT_SETTINGS } from './reportTypes';

// Report generator exports
export {
  generateReport,
  saveReport,
  loadReport,
  findReportForImage,
  findReportsWithSecretHash,
  mergeSummaries,
} from './reportGenerator';

export type {
  ProcessingTiming,
  ExtendedDetectionMatch,
  RedactionResultData,
  DetectionSettings,
} from './reportGenerator';

// Hash generator exports
export {
  hashSecret,
  hashSecretWithContext,
  hashSecretCompact,
  compareHashes,
  getInstallationSalt,
  getInstallationId,
  clearSaltCache,
  resetInstallationSalt,
} from './hashGenerator';
