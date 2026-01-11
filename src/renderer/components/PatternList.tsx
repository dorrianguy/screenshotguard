import React, { useState, useMemo, useRef } from 'react';
import {
  SecretPattern,
  SensitiveDataType,
  PatternCategory,
  PatternSeverity,
} from '../../shared/types';
import {
  CATEGORY_LABELS,
  SEVERITY_CONFIG,
  createExportFile,
  validateExportFile,
  sanitizeImportedPattern,
  exportToPattern,
  PATTERN_FILE_EXTENSION,
} from '../../shared/patternSchema';
import { v4 as uuidv4 } from 'uuid';

// Type labels and icons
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

const TYPE_ICONS: Record<SensitiveDataType, string> = {
  api_key: '1F511', // key
  password: '1F512', // lock
  token: '1F3AB', // ticket
  email: '1F4E7', // email
  phone: '1F4F1', // phone
  ssn: '1F194', // ID
  credit_card: '1F4B3', // credit card
  private_key: '1F510', // locked with key
  connection_string: '1F517', // link
  webhook: '1F310', // globe
  wallet: '1F4B0', // money bag
  financial: '1F4B5', // dollar
  healthcare: '2695', // medical
  identity: '1F464', // person
  custom: '26A1', // lightning
};

// Helper to render emoji from code point
const Emoji = ({ code }: { code: string }) => (
  <span>{String.fromCodePoint(parseInt(code, 16))}</span>
);

interface PatternListProps {
  patterns: SecretPattern[];
  onToggle: (id: string) => void;
  onEdit: (pattern: SecretPattern) => void;
  onDelete: (id: string) => void;
  onImport: (patterns: SecretPattern[]) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  filterCategory: PatternCategory | 'all';
  onFilterChange: (category: PatternCategory | 'all') => void;
}

function PatternList({
  patterns,
  onToggle,
  onEdit,
  onDelete,
  onImport,
  searchQuery,
  onSearchChange,
  filterCategory,
  onFilterChange,
}: PatternListProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  // Filter patterns
  const filteredPatterns = useMemo(() => {
    return patterns.filter(p => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.regex.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        filterCategory === 'all' || p.category === filterCategory;
      return matchesSearch && matchesCategory;
    });
  }, [patterns, searchQuery, filterCategory]);

  // Separate built-in and custom patterns
  const builtInPatterns = filteredPatterns.filter(p => p.builtIn);
  const customPatterns = filteredPatterns.filter(p => !p.builtIn);

  // Export patterns to JSON file
  const handleExport = () => {
    const customOnly = patterns.filter(p => !p.builtIn);
    if (customOnly.length === 0) {
      setImportError('No custom patterns to export');
      setTimeout(() => setImportError(null), 3000);
      return;
    }

    const exportData = createExportFile(customOnly);
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `screenshotguard-patterns${PATTERN_FILE_EXTENSION}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setImportSuccess(`Exported ${customOnly.length} pattern(s)`);
    setTimeout(() => setImportSuccess(null), 3000);
  };

  // Import patterns from JSON file
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be selected again
    e.target.value = '';

    try {
      const text = await file.text();
      let data: unknown;

      try {
        data = JSON.parse(text);
      } catch {
        setImportError('Invalid JSON file');
        setTimeout(() => setImportError(null), 5000);
        return;
      }

      // Validate the file
      const validation = validateExportFile(data);
      if (!validation.valid) {
        setImportError(validation.errors.join('\n'));
        setTimeout(() => setImportError(null), 5000);
        return;
      }

      // Warn about any issues
      if (validation.warnings.length > 0) {
        console.warn('Import warnings:', validation.warnings);
      }

      // Convert to SecretPattern objects
      const file = data as { patterns: unknown[] };
      const importedPatterns: SecretPattern[] = file.patterns.map((p) => {
        const sanitized = sanitizeImportedPattern(p as Record<string, unknown>);
        return exportToPattern(sanitized, uuidv4());
      });

      // Check for duplicates by name
      const existingNames = new Set(patterns.map(p => p.name.toLowerCase()));
      const newPatterns = importedPatterns.filter(
        p => !existingNames.has(p.name.toLowerCase())
      );
      const skippedCount = importedPatterns.length - newPatterns.length;

      if (newPatterns.length === 0) {
        setImportError('All patterns already exist (by name)');
        setTimeout(() => setImportError(null), 5000);
        return;
      }

      onImport(newPatterns);

      let message = `Imported ${newPatterns.length} pattern(s)`;
      if (skippedCount > 0) {
        message += ` (${skippedCount} skipped as duplicates)`;
      }
      setImportSuccess(message);
      setTimeout(() => setImportSuccess(null), 3000);
    } catch (err) {
      setImportError(`Failed to import: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setTimeout(() => setImportError(null), 5000);
    }
  };

  // Delete confirmation
  const handleDeleteClick = (id: string) => {
    setShowDeleteConfirm(id);
  };

  const confirmDelete = () => {
    if (showDeleteConfirm) {
      onDelete(showDeleteConfirm);
      setShowDeleteConfirm(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".sgpatterns,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Toolbar */}
      <div className="p-4 border-b border-dark-800 space-y-3">
        {/* Search and Filter */}
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <svg
              className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              placeholder="Search patterns..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-200 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => onFilterChange(e.target.value as PatternCategory | 'all')}
            className="px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          >
            <option value="all">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        {/* Import/Export buttons */}
        <div className="flex gap-2">
          <button
            onClick={handleImportClick}
            className="flex items-center gap-2 px-3 py-1.5 bg-dark-800 hover:bg-dark-700 border border-dark-700 rounded-lg text-sm text-dark-300 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Import
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3 py-1.5 bg-dark-800 hover:bg-dark-700 border border-dark-700 rounded-lg text-sm text-dark-300 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export
          </button>
        </div>

        {/* Status messages */}
        {importError && (
          <div className="p-2 bg-red-500/20 border border-red-500/50 rounded-lg text-sm text-red-400">
            {importError}
          </div>
        )}
        {importSuccess && (
          <div className="p-2 bg-green-500/20 border border-green-500/50 rounded-lg text-sm text-green-400">
            {importSuccess}
          </div>
        )}
      </div>

      {/* Pattern List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Custom Patterns */}
        {customPatterns.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-dark-400 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
              Custom Patterns ({customPatterns.length})
            </h2>
            <div className="space-y-2">
              {customPatterns.map((pattern) => (
                <PatternCard
                  key={pattern.id}
                  pattern={pattern}
                  onToggle={() => onToggle(pattern.id)}
                  onEdit={() => onEdit(pattern)}
                  onDelete={() => handleDeleteClick(pattern.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Built-in Patterns */}
        {builtInPatterns.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-dark-400 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Built-in Patterns ({builtInPatterns.length})
            </h2>
            <div className="space-y-2">
              {builtInPatterns.map((pattern) => (
                <PatternCard
                  key={pattern.id}
                  pattern={pattern}
                  onToggle={() => onToggle(pattern.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {filteredPatterns.length === 0 && (
          <div className="text-center py-12">
            <svg
              className="w-12 h-12 text-dark-600 mx-auto mb-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <p className="text-dark-500">No patterns found</p>
            <p className="text-sm text-dark-600 mt-1">
              Try adjusting your search or filters
            </p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-dark-900 rounded-xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-dark-800">
            <h3 className="text-lg font-semibold text-white mb-2">Delete Pattern?</h3>
            <p className="text-sm text-dark-400 mb-4">
              This action cannot be undone. The pattern will be permanently removed.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="px-4 py-2 text-sm text-dark-400 hover:text-dark-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Pattern Card Component
interface PatternCardProps {
  pattern: SecretPattern;
  onToggle: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

function PatternCard({ pattern, onToggle, onEdit, onDelete }: PatternCardProps) {
  const severityConfig = SEVERITY_CONFIG[pattern.severity || 'medium'];

  return (
    <div
      className={`p-4 bg-dark-800 rounded-lg border transition-all ${
        pattern.enabled
          ? 'border-dark-700'
          : 'border-dark-800 opacity-60'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <span className="text-xl flex-shrink-0">
          <Emoji code={TYPE_ICONS[pattern.type]} />
        </span>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-medium text-dark-200">{pattern.name}</h3>
            <span className="text-xs px-1.5 py-0.5 bg-dark-700 text-dark-400 rounded">
              {TYPE_LABELS[pattern.type]}
            </span>
            {pattern.builtIn && (
              <span className="text-xs px-1.5 py-0.5 bg-primary-500/20 text-primary-400 rounded">
                Built-in
              </span>
            )}
            {pattern.severity && (
              <span className={`text-xs px-1.5 py-0.5 rounded ${severityConfig.bgColor} ${severityConfig.color}`}>
                {severityConfig.label}
              </span>
            )}
            {pattern.category && pattern.category !== 'custom' && (
              <span className="text-xs px-1.5 py-0.5 bg-dark-700 text-dark-500 rounded">
                {CATEGORY_LABELS[pattern.category]}
              </span>
            )}
            {pattern.matchType === 'keyword' && (
              <span className="text-xs px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded">
                Keyword
              </span>
            )}
          </div>

          {/* Description */}
          <p className="text-xs text-dark-500 mt-1 line-clamp-1">
            {pattern.description}
          </p>

          {/* Pattern preview */}
          <code className="text-xs text-dark-600 mt-2 block truncate font-mono">
            {pattern.regex}
          </code>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {!pattern.builtIn && onEdit && (
            <button
              onClick={onEdit}
              className="p-1.5 hover:bg-dark-700 rounded transition-colors"
              title="Edit"
            >
              <svg
                className="w-4 h-4 text-dark-400 hover:text-dark-200"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </button>
          )}
          {!pattern.builtIn && onDelete && (
            <button
              onClick={onDelete}
              className="p-1.5 hover:bg-red-500/20 rounded transition-colors"
              title="Delete"
            >
              <svg
                className="w-4 h-4 text-dark-400 hover:text-red-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          )}
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={pattern.enabled}
              onChange={onToggle}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-dark-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white" />
          </label>
        </div>
      </div>
    </div>
  );
}

export default PatternList;
