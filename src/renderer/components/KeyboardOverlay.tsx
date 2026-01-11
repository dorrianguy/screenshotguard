import React, { useEffect, useState, useCallback } from 'react';

interface Shortcut {
  keys: string[];
  description: string;
  category: 'capture' | 'editing' | 'navigation' | 'general';
}

const SHORTCUTS: Shortcut[] = [
  // Capture shortcuts
  { keys: ['Ctrl', 'Shift', 'S'], description: 'Capture screen region', category: 'capture' },
  { keys: ['Ctrl', 'Shift', 'F'], description: 'Capture fullscreen', category: 'capture' },
  { keys: ['Ctrl', 'Shift', 'W'], description: 'Capture window', category: 'capture' },

  // Editing shortcuts
  { keys: ['Ctrl', 'C'], description: 'Copy to clipboard', category: 'editing' },
  { keys: ['Ctrl', 'S'], description: 'Save image', category: 'editing' },
  { keys: ['Ctrl', 'A'], description: 'Select all detections', category: 'editing' },
  { keys: ['Ctrl', 'D'], description: 'Deselect all', category: 'editing' },
  { keys: ['R'], description: 'Toggle redaction on selection', category: 'editing' },
  { keys: ['Ctrl', 'Z'], description: 'Undo redaction', category: 'editing' },

  // Navigation shortcuts
  { keys: ['Tab'], description: 'Next detection', category: 'navigation' },
  { keys: ['Shift', 'Tab'], description: 'Previous detection', category: 'navigation' },
  { keys: ['Escape'], description: 'Clear selection / Close overlay', category: 'navigation' },
  { keys: ['1'], description: 'Go to Home', category: 'navigation' },
  { keys: ['2'], description: 'Go to Current Capture', category: 'navigation' },
  { keys: ['3'], description: 'Go to Patterns', category: 'navigation' },
  { keys: ['4'], description: 'Go to Settings', category: 'navigation' },

  // General shortcuts
  { keys: ['?'], description: 'Show keyboard shortcuts', category: 'general' },
  { keys: ['Ctrl', 'Q'], description: 'Quit application', category: 'general' },
  { keys: ['F11'], description: 'Toggle fullscreen', category: 'general' },
  { keys: ['Ctrl', ','], description: 'Open settings', category: 'general' },
];

const CATEGORY_LABELS = {
  capture: 'Capture',
  editing: 'Editing',
  navigation: 'Navigation',
  general: 'General',
};

const CATEGORY_ICONS = {
  capture: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  editing: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  ),
  navigation: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
    </svg>
  ),
  general: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
};

interface KeyboardOverlayProps {
  isOpen?: boolean;
  onClose?: () => void;
}

function KeyboardOverlay({ isOpen: controlledIsOpen, onClose }: KeyboardOverlayProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? internalIsOpen;

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      setInternalIsOpen(false);
    }
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Open with '?' (Shift + /)
      if (e.key === '?' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (controlledIsOpen === undefined) {
          setInternalIsOpen(prev => !prev);
        }
      }

      // Close with Escape
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose, controlledIsOpen]);

  if (!isOpen) return null;

  const categories = ['capture', 'editing', 'navigation', 'general'] as const;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-dark-950/80 backdrop-blur-sm animate-fade-in"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative bg-dark-900 border border-dark-700 rounded-2xl shadow-2xl max-w-3xl w-full mx-4 max-h-[80vh] overflow-hidden animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Keyboard Shortcuts</h2>
              <p className="text-sm text-dark-400">Press <kbd className="px-1.5 py-0.5 bg-dark-800 rounded text-xs text-dark-300">?</kbd> to toggle</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg hover:bg-dark-800 text-dark-400 hover:text-dark-200 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            aria-label="Close"
            tabIndex={0}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(80vh-80px)]">
          <div className="grid grid-cols-2 gap-6">
            {categories.map(category => (
              <div key={category}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-primary-400">{CATEGORY_ICONS[category]}</span>
                  <h3 className="text-sm font-semibold text-dark-200 uppercase tracking-wider">
                    {CATEGORY_LABELS[category]}
                  </h3>
                </div>
                <div className="space-y-2">
                  {SHORTCUTS.filter(s => s.category === category).map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between py-2 px-3 rounded-lg bg-dark-800/50 hover:bg-dark-800 transition-colors"
                    >
                      <span className="text-sm text-dark-300">{shortcut.description}</span>
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, keyIndex) => (
                          <React.Fragment key={keyIndex}>
                            <kbd className="px-2 py-1 bg-dark-700 border border-dark-600 rounded text-xs font-mono text-dark-200 min-w-[24px] text-center shadow-sm">
                              {key}
                            </kbd>
                            {keyIndex < shortcut.keys.length - 1 && (
                              <span className="text-dark-500 text-xs">+</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-dark-800 bg-dark-800/50">
          <p className="text-xs text-dark-500 text-center">
            Press <kbd className="px-1.5 py-0.5 bg-dark-700 rounded text-dark-400">Escape</kbd> or click outside to close
          </p>
        </div>
      </div>
    </div>
  );
}

// Hook to manage keyboard overlay state
export function useKeyboardOverlay() {
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen(prev => !prev), []);

  return { isOpen, open, close, toggle };
}

export default KeyboardOverlay;
