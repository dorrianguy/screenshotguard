import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  helpTopics,
  HelpTopic,
  getTopicById,
  keyboardShortcuts,
} from '../../shared/helpContent';

interface TourStep {
  id: string;
  title: string;
  description: string;
  targetSelector?: string;
  position: 'top' | 'bottom' | 'left' | 'right' | 'center';
  highlightPadding?: number;
}

const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to ScreenshotGuard',
    description:
      'This quick tour will show you the key features. You can skip this at any time by pressing Escape.',
    position: 'center',
  },
  {
    id: 'new-capture',
    title: 'Capture Screenshots',
    description:
      'Click here to capture a new screenshot, or use Ctrl+Shift+S for a quick region capture.',
    targetSelector: '[data-tour="new-capture"]',
    position: 'right',
    highlightPadding: 8,
  },
  {
    id: 'sidebar-nav',
    title: 'Navigation',
    description:
      'Use the sidebar to navigate between Home, Current Capture, Patterns, and Settings.',
    targetSelector: '[data-tour="sidebar"]',
    position: 'right',
    highlightPadding: 4,
  },
  {
    id: 'detection-patterns',
    title: 'Detection Patterns',
    description:
      'View and customize the patterns used to detect sensitive data. Add your own patterns for company-specific secrets.',
    targetSelector: '[data-tour="patterns-nav"]',
    position: 'right',
    highlightPadding: 4,
  },
  {
    id: 'settings',
    title: 'Settings',
    description:
      'Configure redaction styles, sensitivity levels, keyboard shortcuts, and more.',
    targetSelector: '[data-tour="settings-nav"]',
    position: 'right',
    highlightPadding: 4,
  },
  {
    id: 'keyboard-shortcuts',
    title: 'Keyboard Shortcuts',
    description:
      'Use these shortcuts for quick captures:\n- Ctrl+Shift+S: Region\n- Ctrl+Shift+F: Fullscreen\n- Ctrl+Shift+W: Window',
    position: 'center',
  },
  {
    id: 'complete',
    title: 'Ready to Go!',
    description:
      "You're all set! Press F1 anytime to open the help documentation. Start by taking your first capture.",
    position: 'center',
  },
];

interface HelpOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'tour' | 'shortcuts' | 'topic';
  initialTopicId?: string;
  onOpenFullHelp?: () => void;
}

export function HelpOverlay({
  isOpen,
  onClose,
  mode = 'tour',
  initialTopicId,
  onOpenFullHelp,
}: HelpOverlayProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(
    initialTopicId ? getTopicById(initialTopicId) || null : null
  );
  const overlayRef = useRef<HTMLDivElement>(null);

  const currentStep = tourSteps[currentStepIndex];

  // Handle keyboard events
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowRight':
        case 'Enter':
          if (mode === 'tour' && currentStepIndex < tourSteps.length - 1) {
            setCurrentStepIndex((prev) => prev + 1);
          }
          break;
        case 'ArrowLeft':
          if (mode === 'tour' && currentStepIndex > 0) {
            setCurrentStepIndex((prev) => prev - 1);
          }
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mode, currentStepIndex, onClose]);

  // Update highlight position for tour mode
  useEffect(() => {
    if (!isOpen || mode !== 'tour' || !currentStep.targetSelector) {
      setHighlightRect(null);
      return;
    }

    const updateHighlight = () => {
      const element = document.querySelector(currentStep.targetSelector!);
      if (element) {
        const rect = element.getBoundingClientRect();
        const padding = currentStep.highlightPadding || 0;
        setHighlightRect(
          new DOMRect(
            rect.x - padding,
            rect.y - padding,
            rect.width + padding * 2,
            rect.height + padding * 2
          )
        );
      } else {
        setHighlightRect(null);
      }
    };

    updateHighlight();
    window.addEventListener('resize', updateHighlight);
    return () => window.removeEventListener('resize', updateHighlight);
  }, [isOpen, mode, currentStep]);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
      if (initialTopicId) {
        setSelectedTopic(getTopicById(initialTopicId) || null);
      }
    }
  }, [isOpen, initialTopicId]);

  const handleNext = () => {
    if (currentStepIndex < tourSteps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[100] animate-fade-in"
      onClick={(e) => {
        if (e.target === overlayRef.current) {
          onClose();
        }
      }}
    >
      {/* Backdrop with spotlight cutout for tour mode */}
      {mode === 'tour' && highlightRect ? (
        <SpotlightBackdrop rect={highlightRect} />
      ) : (
        <div className="absolute inset-0 bg-dark-950/90 backdrop-blur-sm" />
      )}

      {/* Content based on mode */}
      {mode === 'tour' && (
        <TourContent
          step={currentStep}
          stepIndex={currentStepIndex}
          totalSteps={tourSteps.length}
          highlightRect={highlightRect}
          onNext={handleNext}
          onPrev={handlePrev}
          onSkip={handleSkip}
        />
      )}

      {mode === 'shortcuts' && (
        <ShortcutsPanel onClose={onClose} />
      )}

      {mode === 'topic' && selectedTopic && (
        <TopicPanel
          topic={selectedTopic}
          onClose={onClose}
          onOpenFullHelp={onOpenFullHelp}
          onSelectTopic={(id) => setSelectedTopic(getTopicById(id) || null)}
        />
      )}

      {/* Close button always visible */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 p-2 text-dark-400 hover:text-white transition-colors"
        title="Close (Esc)"
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// Spotlight backdrop with cutout for highlighted element
function SpotlightBackdrop({ rect }: { rect: DOMRect }) {
  return (
    <svg className="absolute inset-0 w-full h-full">
      <defs>
        <mask id="spotlight-mask">
          <rect width="100%" height="100%" fill="white" />
          <rect
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            rx={8}
            fill="black"
          />
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill="rgba(2, 6, 23, 0.9)"
        mask="url(#spotlight-mask)"
      />
      {/* Glow around spotlight */}
      <rect
        x={rect.x - 2}
        y={rect.y - 2}
        width={rect.width + 4}
        height={rect.height + 4}
        rx={10}
        fill="none"
        stroke="rgba(14, 165, 233, 0.5)"
        strokeWidth={2}
        className="animate-pulse"
      />
    </svg>
  );
}

// Tour step content
interface TourContentProps {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  highlightRect: DOMRect | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

function TourContent({
  step,
  stepIndex,
  totalSteps,
  highlightRect,
  onNext,
  onPrev,
  onSkip,
}: TourContentProps) {
  const getPosition = useCallback(() => {
    if (step.position === 'center' || !highlightRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const gap = 16;
    switch (step.position) {
      case 'right':
        return {
          top: highlightRect.top + highlightRect.height / 2,
          left: highlightRect.right + gap,
          transform: 'translateY(-50%)',
        };
      case 'left':
        return {
          top: highlightRect.top + highlightRect.height / 2,
          right: window.innerWidth - highlightRect.left + gap,
          transform: 'translateY(-50%)',
        };
      case 'bottom':
        return {
          top: highlightRect.bottom + gap,
          left: highlightRect.left + highlightRect.width / 2,
          transform: 'translateX(-50%)',
        };
      case 'top':
        return {
          bottom: window.innerHeight - highlightRect.top + gap,
          left: highlightRect.left + highlightRect.width / 2,
          transform: 'translateX(-50%)',
        };
      default:
        return {};
    }
  }, [step.position, highlightRect]);

  const isLastStep = stepIndex === totalSteps - 1;

  return (
    <div
      className="absolute z-10 bg-dark-800 border border-dark-700 rounded-xl shadow-2xl p-6 max-w-md animate-slide-in"
      style={getPosition()}
    >
      {/* Progress indicator */}
      <div className="flex items-center gap-1 mb-4">
        {tourSteps.map((_, i) => (
          <div
            key={i}
            className={`h-1 rounded-full transition-all ${
              i === stepIndex
                ? 'w-6 bg-primary-500'
                : i < stepIndex
                ? 'w-2 bg-primary-500/50'
                : 'w-2 bg-dark-600'
            }`}
          />
        ))}
      </div>

      {/* Content */}
      <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
      <p className="text-dark-400 text-sm whitespace-pre-line">{step.description}</p>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <button
          onClick={onSkip}
          className="text-sm text-dark-500 hover:text-dark-400 transition-colors"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-2">
          {stepIndex > 0 && (
            <button
              onClick={onPrev}
              className="px-4 py-2 text-sm text-dark-300 hover:text-white transition-colors"
            >
              Back
            </button>
          )}
          <button
            onClick={onNext}
            className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {isLastStep ? 'Get Started' : 'Next'}
          </button>
        </div>
      </div>

      {/* Keyboard hint */}
      <p className="text-xs text-dark-600 mt-4 text-center">
        Use arrow keys to navigate, Esc to close
      </p>
    </div>
  );
}

// Keyboard shortcuts panel
function ShortcutsPanel({ onClose }: { onClose: () => void }) {
  const shortcutGroups = [
    {
      title: 'Capture',
      shortcuts: [
        { keys: keyboardShortcuts.capture.region, label: 'Region capture' },
        { keys: keyboardShortcuts.capture.fullscreen, label: 'Fullscreen capture' },
        { keys: keyboardShortcuts.capture.window, label: 'Window capture' },
      ],
    },
    {
      title: 'General',
      shortcuts: [
        { keys: keyboardShortcuts.general.help, label: 'Open help' },
        { keys: keyboardShortcuts.general.settings, label: 'Open settings' },
        { keys: keyboardShortcuts.general.save, label: 'Save image' },
        { keys: keyboardShortcuts.general.copy, label: 'Copy to clipboard' },
      ],
    },
    {
      title: 'Editing',
      shortcuts: [
        { keys: keyboardShortcuts.general.undo, label: 'Undo' },
        { keys: keyboardShortcuts.general.redo, label: 'Redo' },
        { keys: keyboardShortcuts.redaction.selectAll, label: 'Select all detections' },
        { keys: keyboardShortcuts.redaction.toggleRedaction, label: 'Toggle redaction' },
        { keys: keyboardShortcuts.redaction.applyRedaction, label: 'Apply redactions' },
      ],
    },
  ];

  return (
    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-dark-800 border border-dark-700 rounded-xl shadow-2xl p-6 max-w-lg w-full animate-slide-in">
      <h2 className="text-xl font-semibold text-white mb-6">Keyboard Shortcuts</h2>

      <div className="space-y-6">
        {shortcutGroups.map((group) => (
          <div key={group.title}>
            <h3 className="text-sm font-medium text-dark-400 uppercase tracking-wider mb-3">
              {group.title}
            </h3>
            <div className="space-y-2">
              {group.shortcuts.map((shortcut) => (
                <div
                  key={shortcut.keys}
                  className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-dark-700/50 transition-colors"
                >
                  <span className="text-dark-300">{shortcut.label}</span>
                  <ShortcutKeys keys={shortcut.keys} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-4 border-t border-dark-700 text-center">
        <button
          onClick={onClose}
          className="text-sm text-dark-500 hover:text-dark-400 transition-colors"
        >
          Press Esc to close
        </button>
      </div>
    </div>
  );
}

// Render keyboard shortcut keys
function ShortcutKeys({ keys }: { keys: string }) {
  const parts = keys.split('+');
  return (
    <div className="flex items-center gap-1">
      {parts.map((key, i) => (
        <React.Fragment key={key}>
          <kbd className="px-2 py-1 bg-dark-700 rounded text-xs text-dark-300 font-mono min-w-[24px] text-center">
            {key}
          </kbd>
          {i < parts.length - 1 && <span className="text-dark-600">+</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

// Single topic panel for quick help
interface TopicPanelProps {
  topic: HelpTopic;
  onClose: () => void;
  onOpenFullHelp?: () => void;
  onSelectTopic: (id: string) => void;
}

function TopicPanel({ topic, onClose, onOpenFullHelp, onSelectTopic }: TopicPanelProps) {
  const relatedTopics = topic.relatedTopics
    .map((id) => getTopicById(id))
    .filter((t): t is HelpTopic => t !== undefined);

  return (
    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-dark-800 border border-dark-700 rounded-xl shadow-2xl p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto animate-slide-in">
      {/* Category badge */}
      <div className="inline-block px-2 py-1 bg-primary-500/20 text-primary-400 text-xs font-medium rounded-full mb-3 capitalize">
        {topic.category.replace('-', ' ')}
      </div>

      {/* Title */}
      <h2 className="text-xl font-semibold text-white mb-2">{topic.title}</h2>
      <p className="text-dark-400 mb-4">{topic.shortDescription}</p>

      {/* Keyboard shortcut if available */}
      {topic.keyboardShortcut && (
        <div className="flex items-center gap-2 mb-4 p-3 bg-dark-700/50 rounded-lg">
          <span className="text-sm text-dark-400">Shortcut:</span>
          <ShortcutKeys keys={topic.keyboardShortcut} />
        </div>
      )}

      {/* Content */}
      <div className="prose prose-invert prose-sm max-w-none">
        {/* Simple markdown-like rendering */}
        {topic.fullContent.split('\n\n').map((paragraph, i) => {
          if (paragraph.startsWith('**') && paragraph.endsWith('**')) {
            return (
              <h4 key={i} className="text-white font-medium mt-4 mb-2">
                {paragraph.replace(/\*\*/g, '')}
              </h4>
            );
          }
          if (paragraph.startsWith('- ')) {
            const items = paragraph.split('\n').filter((line) => line.startsWith('- '));
            return (
              <ul key={i} className="list-disc list-inside text-dark-400 space-y-1">
                {items.map((item, j) => (
                  <li key={j}>{item.substring(2)}</li>
                ))}
              </ul>
            );
          }
          return (
            <p key={i} className="text-dark-400 mb-3">
              {paragraph}
            </p>
          );
        })}
      </div>

      {/* Related topics */}
      {relatedTopics.length > 0 && (
        <div className="mt-6 pt-4 border-t border-dark-700">
          <h4 className="text-sm font-medium text-dark-400 mb-2">Related Topics</h4>
          <div className="flex flex-wrap gap-2">
            {relatedTopics.map((related) => (
              <button
                key={related.id}
                onClick={() => onSelectTopic(related.id)}
                className="px-3 py-1.5 bg-dark-700 hover:bg-dark-600 text-dark-300 text-sm rounded-lg transition-colors"
              >
                {related.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 pt-4 border-t border-dark-700 flex justify-between">
        {onOpenFullHelp && (
          <button
            onClick={onOpenFullHelp}
            className="text-sm text-primary-400 hover:text-primary-300 transition-colors"
          >
            Open full documentation
          </button>
        )}
        <button
          onClick={onClose}
          className="text-sm text-dark-500 hover:text-dark-400 transition-colors ml-auto"
        >
          Close (Esc)
        </button>
      </div>
    </div>
  );
}

export default HelpOverlay;
