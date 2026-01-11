import React from 'react';
import { DetectionMatch, SensitiveDataType } from '../../shared/types';

interface DetectionListProps {
  matches: DetectionMatch[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onToggleRedaction: (id: string) => void;
  onRedactAll: () => void;
  onUnredactAll: () => void;
}

const typeLabels: Record<SensitiveDataType, string> = {
  api_key: 'API Key',
  password: 'Password',
  token: 'Token',
  email: 'Email',
  phone: 'Phone',
  ssn: 'SSN',
  credit_card: 'Credit Card',
  private_key: 'Private Key',
  connection_string: 'Connection String',
  custom: 'Custom',
};

const typeIcons: Record<SensitiveDataType, string> = {
  api_key: '🔑',
  password: '🔒',
  token: '🎫',
  email: '📧',
  phone: '📱',
  ssn: '🆔',
  credit_card: '💳',
  private_key: '🔐',
  connection_string: '🔗',
  custom: '⚡',
};

function DetectionList({
  matches,
  selectedId,
  onSelect,
  onToggleRedaction,
  onRedactAll,
  onUnredactAll,
}: DetectionListProps) {
  const redactedCount = matches.filter(m => m.redacted).length;
  const allRedacted = redactedCount === matches.length;
  const noneRedacted = redactedCount === 0;

  if (matches.length === 0) {
    return (
      <div className="p-4 text-center">
        <div className="w-12 h-12 bg-dark-800 rounded-full flex items-center justify-center mx-auto mb-3">
          <svg className="w-6 h-6 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-dark-400 text-sm">No sensitive data detected</p>
        <p className="text-dark-500 text-xs mt-1">Your screenshot appears to be safe</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-dark-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-dark-200">
            Detected Items ({matches.length})
          </h3>
          <span className="text-xs text-dark-500">
            {redactedCount} redacted
          </span>
        </div>

        {/* Bulk actions */}
        <div className="flex gap-2">
          <button
            onClick={onRedactAll}
            disabled={allRedacted}
            className={`
              flex-1 px-3 py-1.5 text-xs font-medium rounded
              ${allRedacted
                ? 'bg-dark-800 text-dark-500 cursor-not-allowed'
                : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              }
            `}
          >
            Redact All
          </button>
          <button
            onClick={onUnredactAll}
            disabled={noneRedacted}
            className={`
              flex-1 px-3 py-1.5 text-xs font-medium rounded
              ${noneRedacted
                ? 'bg-dark-800 text-dark-500 cursor-not-allowed'
                : 'bg-dark-700 text-dark-300 hover:bg-dark-600'
              }
            `}
          >
            Show All
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {matches.map((match) => (
          <div
            key={match.id}
            onClick={() => onSelect(selectedId === match.id ? null : match.id)}
            className={`
              p-3 border-b border-dark-800 cursor-pointer transition-colors
              ${selectedId === match.id
                ? 'bg-primary-500/10'
                : 'hover:bg-dark-800/50'
              }
            `}
          >
            <div className="flex items-start gap-3">
              {/* Icon */}
              <span className="text-lg">{typeIcons[match.type]}</span>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-dark-200">
                    {match.patternName}
                  </span>
                  <span className="text-xs px-1.5 py-0.5 bg-dark-700 text-dark-400 rounded">
                    {typeLabels[match.type]}
                  </span>
                </div>
                <p className="text-xs text-dark-500 mt-0.5 truncate font-mono">
                  {match.text}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-dark-500">
                    {Math.round(match.confidence * 100)}% confidence
                  </span>
                </div>
              </div>

              {/* Toggle */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleRedaction(match.id);
                }}
                className={`
                  px-2 py-1 text-xs font-medium rounded transition-colors
                  ${match.redacted
                    ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                    : 'bg-dark-700 text-dark-400 hover:bg-dark-600'
                  }
                `}
              >
                {match.redacted ? 'Redacted' : 'Show'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default DetectionList;
