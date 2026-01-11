import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  SecretPattern,
  SensitiveDataType,
  PatternSeverity,
  PatternCategory,
  PatternMatchType,
} from '../../shared/types';
import { CATEGORY_LABELS, SEVERITY_CONFIG } from '../../shared/patternSchema';

// Type labels for dropdown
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

interface PatternBuilderProps {
  pattern: SecretPattern | null;
  onSave: (pattern: SecretPattern) => void;
  onCancel: () => void;
}

interface MatchInfo {
  text: string;
  start: number;
  end: number;
}

function PatternBuilder({ pattern, onSave, onCancel }: PatternBuilderProps) {
  // Form state
  const [name, setName] = useState(pattern?.name || '');
  const [type, setType] = useState<SensitiveDataType>(pattern?.type || 'custom');
  const [matchType, setMatchType] = useState<PatternMatchType>(pattern?.matchType || 'regex');
  const [patternText, setPatternText] = useState(pattern?.regex || '');
  const [description, setDescription] = useState(pattern?.description || '');
  const [category, setCategory] = useState<PatternCategory>(pattern?.category || 'custom');
  const [severity, setSeverity] = useState<PatternSeverity>(pattern?.severity || 'medium');

  // Test area state
  const [testText, setTestText] = useState('');
  const [regexError, setRegexError] = useState<string | null>(null);

  // Calculate matches in real-time
  const matches = useMemo((): MatchInfo[] => {
    if (!patternText.trim() || !testText) {
      setRegexError(null);
      return [];
    }

    try {
      let regex: RegExp;
      if (matchType === 'keyword') {
        // Escape special regex chars for keyword matching
        const escaped = patternText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        regex = new RegExp(escaped, 'gi');
      } else {
        regex = new RegExp(patternText, 'g');
      }
      setRegexError(null);

      const results: MatchInfo[] = [];
      let match: RegExpExecArray | null;

      while ((match = regex.exec(testText)) !== null) {
        results.push({
          text: match[0],
          start: match.index,
          end: match.index + match[0].length,
        });
        // Prevent infinite loops on zero-length matches
        if (match[0].length === 0) {
          regex.lastIndex++;
        }
      }

      return results;
    } catch (e) {
      setRegexError(e instanceof Error ? e.message : 'Invalid pattern');
      return [];
    }
  }, [patternText, testText, matchType]);

  // Render test text with highlighted matches
  const highlightedText = useMemo(() => {
    if (!testText || matches.length === 0) {
      return testText;
    }

    const parts: React.ReactNode[] = [];
    let lastIndex = 0;

    matches.forEach((match, i) => {
      // Add text before match
      if (match.start > lastIndex) {
        parts.push(
          <span key={`text-${i}`}>
            {testText.slice(lastIndex, match.start)}
          </span>
        );
      }
      // Add highlighted match
      parts.push(
        <mark
          key={`match-${i}`}
          className="bg-green-500/30 text-green-300 rounded px-0.5"
        >
          {match.text}
        </mark>
      );
      lastIndex = match.end;
    });

    // Add remaining text
    if (lastIndex < testText.length) {
      parts.push(
        <span key="text-end">
          {testText.slice(lastIndex)}
        </span>
      );
    }

    return parts;
  }, [testText, matches]);

  // Form validation
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!patternText.trim()) {
      newErrors.pattern = 'Pattern is required';
    } else if (matchType === 'regex') {
      try {
        new RegExp(patternText);
      } catch {
        newErrors.pattern = 'Invalid regex pattern';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, patternText, matchType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    onSave({
      id: pattern?.id || '',
      name: name.trim(),
      type,
      regex: patternText.trim(),
      matchType,
      description: description.trim(),
      enabled: pattern?.enabled ?? true,
      builtIn: false,
      category,
      severity,
    });
  };

  // Sample test texts for common pattern types
  const getSampleText = (type: SensitiveDataType): string => {
    const samples: Record<string, string> = {
      api_key: 'API_KEY=sk_live_abcdef1234567890\nAWS Access Key: AKIAIOSFODNN7EXAMPLE',
      password: 'password: "MySecretPass123!"\nPASSWORD=admin123',
      token: 'Authorization: Bearer ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\nToken: gho_abcdefghijklmnopqrstuvwxyz123456',
      email: 'Contact: john.doe@example.com\nEmail: support@company.org',
      phone: 'Phone: (555) 123-4567\nMobile: +1-800-555-1234',
      ssn: 'SSN: 123-45-6789\nSocial: 987654321',
      credit_card: 'Card: 4111-1111-1111-1111\nCC: 5500 0000 0000 0004',
      private_key: '-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA...',
      connection_string: 'postgres://user:password@localhost:5432/db\nmongodb+srv://admin:secret@cluster.mongodb.net',
    };
    return samples[type] || 'Enter your test text here...';
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-900 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl border border-dark-800 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-dark-800 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {pattern ? 'Edit Pattern' : 'Create New Pattern'}
          </h2>
          <button
            onClick={onCancel}
            className="p-1.5 hover:bg-dark-700 rounded transition-colors"
          >
            <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info Row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-dark-300 mb-1.5">
                  Pattern Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., GitHub Token"
                  className={`w-full px-3 py-2 bg-dark-800 border rounded-lg text-sm text-dark-200 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 ${
                    errors.name ? 'border-red-500' : 'border-dark-700'
                  }`}
                />
                {errors.name && (
                  <p className="text-xs text-red-400 mt-1">{errors.name}</p>
                )}
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-dark-300 mb-1.5">
                  Data Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as SensitiveDataType)}
                  className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  {Object.entries(TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pattern Type Toggle */}
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1.5">
                Match Type
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMatchType('regex')}
                  className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    matchType === 'regex'
                      ? 'bg-primary-500 text-white'
                      : 'bg-dark-800 text-dark-400 hover:bg-dark-700'
                  }`}
                >
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                    Regex
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMatchType('keyword')}
                  className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    matchType === 'keyword'
                      ? 'bg-primary-500 text-white'
                      : 'bg-dark-800 text-dark-400 hover:bg-dark-700'
                  }`}
                >
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    Keyword
                  </span>
                </button>
              </div>
              <p className="text-xs text-dark-500 mt-1.5">
                {matchType === 'regex'
                  ? 'Use JavaScript regular expression syntax for flexible matching'
                  : 'Match exact text (case-insensitive) - special characters are escaped automatically'}
              </p>
            </div>

            {/* Pattern Input with Syntax Highlighting */}
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1.5">
                {matchType === 'regex' ? 'Regex Pattern' : 'Keyword'} <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={patternText}
                  onChange={(e) => setPatternText(e.target.value)}
                  placeholder={matchType === 'regex' ? 'e.g., ghp_[a-zA-Z0-9]{36}' : 'e.g., password'}
                  className={`w-full px-3 py-2 bg-dark-800 border rounded-lg text-sm text-dark-200 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 font-mono pattern-input ${
                    errors.pattern || regexError ? 'border-red-500' : 'border-dark-700'
                  }`}
                  spellCheck={false}
                />
                {(errors.pattern || regexError) && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                )}
              </div>
              {(errors.pattern || regexError) && (
                <p className="text-xs text-red-400 mt-1">{errors.pattern || regexError}</p>
              )}
            </div>

            {/* Live Test Area - regex101 style */}
            <div className="bg-dark-850 rounded-lg border border-dark-700 overflow-hidden">
              <div className="px-3 py-2 bg-dark-800 border-b border-dark-700 flex items-center justify-between">
                <span className="text-sm font-medium text-dark-300">
                  Test Your Pattern
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTestText(getSampleText(type))}
                    className="text-xs text-primary-400 hover:text-primary-300 transition-colors"
                  >
                    Load Sample
                  </button>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                    matches.length > 0
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-dark-700 text-dark-400'
                  }`}>
                    {matches.length} match{matches.length !== 1 ? 'es' : ''}
                  </span>
                </div>
              </div>
              <div className="relative">
                {/* Highlighted overlay */}
                <div
                  className="absolute inset-0 p-3 text-sm font-mono whitespace-pre-wrap break-all text-dark-200 pointer-events-none overflow-hidden"
                  style={{ lineHeight: '1.5' }}
                >
                  {highlightedText || <span className="text-dark-600">Paste sample text to test matches...</span>}
                </div>
                {/* Invisible textarea for input */}
                <textarea
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  placeholder="Paste sample text to test your pattern..."
                  rows={4}
                  className="w-full p-3 bg-transparent text-transparent caret-white text-sm font-mono resize-none focus:outline-none"
                  style={{ lineHeight: '1.5' }}
                  spellCheck={false}
                />
              </div>
              {/* Match details */}
              {matches.length > 0 && (
                <div className="px-3 py-2 bg-dark-800 border-t border-dark-700">
                  <div className="flex flex-wrap gap-2">
                    {matches.slice(0, 10).map((match, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-1 bg-green-500/20 text-green-300 rounded font-mono"
                      >
                        "{match.text.length > 30 ? match.text.slice(0, 30) + '...' : match.text}"
                      </span>
                    ))}
                    {matches.length > 10 && (
                      <span className="text-xs px-2 py-1 bg-dark-700 text-dark-400 rounded">
                        +{matches.length - 10} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Category and Severity Row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-dark-300 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PatternCategory)}
                  className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              {/* Severity */}
              <div>
                <label className="block text-sm font-medium text-dark-300 mb-1.5">
                  Severity
                </label>
                <div className="flex gap-2">
                  {(['low', 'medium', 'high'] as PatternSeverity[]).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverity(sev)}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        severity === sev
                          ? `${SEVERITY_CONFIG[sev].bgColor} ${SEVERITY_CONFIG[sev].color} ring-1 ring-current`
                          : 'bg-dark-800 text-dark-400 hover:bg-dark-700'
                      }`}
                    >
                      {SEVERITY_CONFIG[sev].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of what this pattern detects..."
                rows={2}
                className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-200 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
              />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-dark-800 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm text-dark-400 hover:text-dark-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!!regexError}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 disabled:bg-dark-600 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            {pattern ? 'Save Changes' : 'Create Pattern'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PatternBuilder;
