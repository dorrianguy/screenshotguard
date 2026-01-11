/**
 * Report Viewer Component for ScreenshotGuard
 * Displays JSON report summary with detection breakdown
 *
 * SECURITY: This component only displays data from reports,
 * which never contain plaintext secrets.
 */

import React, { useState, useMemo } from 'react';
import {
  RedactionReport,
  RedactedRegion,
  DetectionSummary,
  ProcessingStats,
} from '../../main/reports/reportTypes';
import { SensitiveDataType, PatternCategory } from '../../shared/types';

interface ReportViewerProps {
  /** The report to display */
  report: RedactionReport;
  /** Callback when export is requested */
  onExport?: (format: 'json' | 'csv') => void;
  /** Whether to show detailed breakdown */
  showDetails?: boolean;
  /** Custom class name */
  className?: string;
}

/**
 * Type label mapping for display
 */
const TYPE_LABELS: Record<SensitiveDataType, string> = {
  api_key: 'API Key',
  password: 'Password',
  token: 'Token',
  email: 'Email',
  phone: 'Phone',
  ssn: 'SSN',
  credit_card: 'Credit Card',
  private_key: 'Private Key',
  connection_string: 'Connection String',
  webhook: 'Webhook',
  wallet: 'Wallet',
  financial: 'Financial',
  healthcare: 'Healthcare',
  identity: 'Identity',
  custom: 'Custom',
};

/**
 * Category icon mapping
 */
const CATEGORY_ICONS: Record<PatternCategory, string> = {
  security: '🔒',
  finance: '💰',
  personal: '👤',
  cloud: '☁️',
  cicd: '⚙️',
  database: '🗄️',
  communication: '💬',
  payment: '💳',
  healthcare: '🏥',
  identity: '🪪',
  general: '📄',
  custom: '⚡',
};

/**
 * Confidence level colors
 */
const CONFIDENCE_COLORS = {
  high: 'text-green-600 bg-green-100',
  medium: 'text-yellow-600 bg-yellow-100',
  low: 'text-red-600 bg-red-100',
};

export const ReportViewer: React.FC<ReportViewerProps> = ({
  report,
  onExport,
  showDetails = true,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'regions' | 'stats'>('summary');
  const [sortBy, setSortBy] = useState<'confidence' | 'type' | 'entropy'>('confidence');
  const [filterType, setFilterType] = useState<SensitiveDataType | 'all'>('all');

  // Memoized sorted and filtered regions
  const sortedRegions = useMemo(() => {
    let regions = [...report.regions];

    // Filter by type
    if (filterType !== 'all') {
      regions = regions.filter((r) => r.type === filterType);
    }

    // Sort
    switch (sortBy) {
      case 'confidence':
        regions.sort((a, b) => b.confidence - a.confidence);
        break;
      case 'type':
        regions.sort((a, b) => a.type.localeCompare(b.type));
        break;
      case 'entropy':
        regions.sort((a, b) => b.entropyScore - a.entropyScore);
        break;
    }

    return regions;
  }, [report.regions, sortBy, filterType]);

  // Get unique types for filter
  const uniqueTypes = useMemo(() => {
    const types = new Set(report.regions.map((r) => r.type));
    return Array.from(types);
  }, [report.regions]);

  // Format timestamp
  const formattedDate = new Date(report.timestampMs).toLocaleString();

  return (
    <div className={`report-viewer bg-white dark:bg-gray-800 rounded-lg shadow-lg ${className}`}>
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 p-4">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Redaction Report
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {formattedDate}
            </p>
          </div>
          {onExport && (
            <div className="flex gap-2">
              <button
                onClick={() => onExport('json')}
                className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
              >
                Export JSON
              </button>
              <button
                onClick={() => onExport('csv')}
                className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200"
              >
                Export CSV
              </button>
            </div>
          )}
        </div>

        {/* Quick stats */}
        <div className="mt-4 grid grid-cols-4 gap-4">
          <QuickStat
            label="Total Detections"
            value={report.summary.totalCount}
            icon="🎯"
          />
          <QuickStat
            label="High Confidence"
            value={report.summary.byConfidence.high}
            icon="✅"
            color="green"
          />
          <QuickStat
            label="Avg Confidence"
            value={`${report.summary.averageConfidence}%`}
            icon="📊"
          />
          <QuickStat
            label="Processing Time"
            value={`${report.stats.totalTimeMs}ms`}
            icon="⏱️"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex -mb-px">
          {(['summary', 'regions', 'stats'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 text-sm font-medium border-b-2 ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'summary' && (
          <SummaryTab summary={report.summary} />
        )}

        {activeTab === 'regions' && showDetails && (
          <RegionsTab
            regions={sortedRegions}
            sortBy={sortBy}
            onSortChange={setSortBy}
            filterType={filterType}
            onFilterChange={setFilterType}
            uniqueTypes={uniqueTypes}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            stats={report.stats}
            settings={report.settings}
            source={report.source}
          />
        )}
      </div>
    </div>
  );
};

/**
 * Quick stat card component
 */
const QuickStat: React.FC<{
  label: string;
  value: string | number;
  icon: string;
  color?: 'green' | 'yellow' | 'red';
}> = ({ label, value, icon, color }) => {
  const colorClass = color
    ? `text-${color}-600 dark:text-${color}-400`
    : 'text-gray-900 dark:text-white';

  return (
    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
      <div className="flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
      </div>
      <div className={`text-2xl font-semibold mt-1 ${colorClass}`}>{value}</div>
    </div>
  );
};

/**
 * Summary tab content
 */
const SummaryTab: React.FC<{ summary: DetectionSummary }> = ({ summary }) => {
  return (
    <div className="space-y-6">
      {/* Detection breakdown by type */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Detections by Type
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Object.entries(summary.byType)
            .filter(([, count]) => count > 0)
            .sort(([, a], [, b]) => b - a)
            .map(([type, count]) => (
              <div
                key={type}
                className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded px-3 py-2"
              >
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {TYPE_LABELS[type as SensitiveDataType] || type}
                </span>
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  {count}
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Detection breakdown by category */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Detections by Category
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Object.entries(summary.byCategory)
            .filter(([, count]) => count > 0)
            .sort(([, a], [, b]) => b - a)
            .map(([category, count]) => (
              <div
                key={category}
                className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded px-3 py-2"
              >
                <span className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <span>{CATEGORY_ICONS[category as PatternCategory] || '📄'}</span>
                  <span className="capitalize">{category}</span>
                </span>
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  {count}
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Confidence distribution */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Confidence Distribution
        </h3>
        <div className="flex gap-4">
          <ConfidenceBar
            label="High (80-100)"
            count={summary.byConfidence.high}
            total={summary.totalCount}
            color="green"
          />
          <ConfidenceBar
            label="Medium (50-79)"
            count={summary.byConfidence.medium}
            total={summary.totalCount}
            color="yellow"
          />
          <ConfidenceBar
            label="Low (0-49)"
            count={summary.byConfidence.low}
            total={summary.totalCount}
            color="red"
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Confidence distribution bar
 */
const ConfidenceBar: React.FC<{
  label: string;
  count: number;
  total: number;
  color: 'green' | 'yellow' | 'red';
}> = ({ label, count, total, color }) => {
  const percentage = total > 0 ? (count / total) * 100 : 0;

  const colorClasses = {
    green: 'bg-green-500',
    yellow: 'bg-yellow-500',
    red: 'bg-red-500',
  };

  return (
    <div className="flex-1">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-600 dark:text-gray-400">{label}</span>
        <span className="font-medium text-gray-900 dark:text-white">{count}</span>
      </div>
      <div className="h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
        <div
          className={`h-full ${colorClasses[color]} rounded-full transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

/**
 * Regions tab content
 */
const RegionsTab: React.FC<{
  regions: RedactedRegion[];
  sortBy: 'confidence' | 'type' | 'entropy';
  onSortChange: (sort: 'confidence' | 'type' | 'entropy') => void;
  filterType: SensitiveDataType | 'all';
  onFilterChange: (type: SensitiveDataType | 'all') => void;
  uniqueTypes: SensitiveDataType[];
}> = ({ regions, sortBy, onSortChange, filterType, onFilterChange, uniqueTypes }) => {
  return (
    <div>
      {/* Controls */}
      <div className="flex gap-4 mb-4">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600 dark:text-gray-400">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as typeof sortBy)}
            className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700"
          >
            <option value="confidence">Confidence</option>
            <option value="type">Type</option>
            <option value="entropy">Entropy</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600 dark:text-gray-400">Filter:</label>
          <select
            value={filterType}
            onChange={(e) => onFilterChange(e.target.value as SensitiveDataType | 'all')}
            className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700"
          >
            <option value="all">All Types</option>
            {uniqueTypes.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type] || type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Regions list */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {regions.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-center py-8">
            No regions match the current filter.
          </p>
        ) : (
          regions.map((region) => (
            <RegionCard key={region.id} region={region} />
          ))
        )}
      </div>
    </div>
  );
};

/**
 * Individual region card
 */
const RegionCard: React.FC<{ region: RedactedRegion }> = ({ region }) => {
  const confidenceLevel =
    region.confidence >= 80 ? 'high' : region.confidence >= 50 ? 'medium' : 'low';

  return (
    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
      <div className="flex justify-between items-start">
        <div>
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {region.patternName}
          </span>
          <span className="ml-2 text-xs px-2 py-0.5 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded">
            {TYPE_LABELS[region.type] || region.type}
          </span>
        </div>
        <span
          className={`text-xs px-2 py-0.5 rounded ${CONFIDENCE_COLORS[confidenceLevel]}`}
        >
          {region.confidence}%
        </span>
      </div>
      <div className="mt-2 flex gap-4 text-xs text-gray-500 dark:text-gray-400">
        <span>Entropy: {region.entropyScore.toFixed(2)}</span>
        <span>Context: {(region.contextScore * 100).toFixed(0)}%</span>
        <span>
          Position: ({region.bounds.x}, {region.bounds.y})
        </span>
        {region.wasRedacted && (
          <span className="text-green-600 dark:text-green-400">Redacted</span>
        )}
      </div>
    </div>
  );
};

/**
 * Stats tab content
 */
const StatsTab: React.FC<{
  stats: ProcessingStats;
  settings: RedactionReport['settings'];
  source: RedactionReport['source'];
}> = ({ stats, settings, source }) => {
  return (
    <div className="space-y-6">
      {/* Processing times */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Processing Times
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="OCR" value={`${stats.ocrTimeMs}ms`} />
          <StatCard label="Detection" value={`${stats.detectionTimeMs}ms`} />
          <StatCard label="Analysis" value={`${stats.analysisTimeMs}ms`} />
          <StatCard label="Redaction" value={`${stats.redactionTimeMs}ms`} />
        </div>
      </div>

      {/* Settings used */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Detection Settings
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Sensitivity"
            value={settings.sensitivityLevel.charAt(0).toUpperCase() + settings.sensitivityLevel.slice(1)}
          />
          <StatCard label="Confidence Threshold" value={`${settings.confidenceThreshold}%`} />
          <StatCard label="Entropy Threshold" value={settings.entropyThreshold.toFixed(1)} />
          <StatCard label="Patterns Enabled" value={settings.enabledPatternCount} />
        </div>
      </div>

      {/* Source info */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Source Information
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Capture Mode" value={source.captureMode} />
          <StatCard label="Dimensions" value={`${source.originalWidth}x${source.originalHeight}`} />
          <StatCard label="Words Extracted" value={stats.wordsExtracted || 'N/A'} />
          <StatCard label="Patterns Checked" value={stats.patternsChecked} />
        </div>
      </div>
    </div>
  );
};

/**
 * Simple stat card
 */
const StatCard: React.FC<{ label: string; value: string | number }> = ({ label, value }) => {
  return (
    <div className="bg-gray-50 dark:bg-gray-700 rounded px-3 py-2">
      <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
      <div className="text-lg font-medium text-gray-900 dark:text-white">{value}</div>
    </div>
  );
};

export default ReportViewer;
