import React, { useState } from 'react';

interface BulkActionsProps {
  selectedCount: number;
  totalCount: number;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onDelete: () => void;
  onExport: () => void;
  onReRedact: () => void;
}

function BulkActions({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeselectAll,
  onDelete,
  onExport,
  onReRedact,
}: BulkActionsProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (selectedCount === 0) {
    return null;
  }

  const handleDelete = () => {
    if (showDeleteConfirm) {
      onDelete();
      setShowDeleteConfirm(false);
    } else {
      setShowDeleteConfirm(true);
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-dark-800/80 backdrop-blur-sm border-b border-dark-700 sticky top-0 z-10">
      <div className="flex items-center gap-4">
        {/* Selection info */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary-500/20 text-primary-400">
            <span className="text-sm font-medium">{selectedCount}</span>
          </div>
          <span className="text-sm text-dark-300">
            {selectedCount === 1 ? 'item selected' : 'items selected'}
          </span>
        </div>

        {/* Select/Deselect all */}
        <div className="flex items-center gap-2">
          {selectedCount < totalCount && (
            <button
              onClick={onSelectAll}
              className="text-sm text-primary-400 hover:text-primary-300 transition-colors"
            >
              Select All ({totalCount})
            </button>
          )}
          {selectedCount > 0 && (
            <button
              onClick={onDeselectAll}
              className="text-sm text-dark-400 hover:text-dark-300 transition-colors"
            >
              Deselect All
            </button>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Re-Redact */}
        <button
          onClick={onReRedact}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-dark-700 hover:bg-dark-600 text-dark-300 transition-colors"
          title="Re-apply redaction patterns to selected captures"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Re-Redact</span>
        </button>

        {/* Export */}
        <button
          onClick={onExport}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-dark-700 hover:bg-dark-600 text-dark-300 transition-colors"
          title="Export selected captures"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <span>Export</span>
        </button>

        {/* Delete */}
        {showDeleteConfirm ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-red-400">Delete {selectedCount} item(s)?</span>
            <button
              onClick={handleDelete}
              className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-red-500 hover:bg-red-600 text-white transition-colors"
            >
              Confirm
            </button>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-dark-700 hover:bg-dark-600 text-dark-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={handleDelete}
            className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-dark-700 hover:bg-red-500/20 text-dark-300 hover:text-red-400 transition-colors"
            title="Delete selected captures"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default BulkActions;
