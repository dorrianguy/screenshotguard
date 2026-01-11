import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  contextualTips,
  ContextualTip,
  TipTrigger,
  getTopicById,
} from '../../shared/helpContent';

// Local storage key for tip state
const TIP_STATE_KEY = 'screenshotguard-tip-state';

interface TipState {
  dismissedTips: string[];
  shownTips: string[];
  featureUsage: Record<string, number>;
  lastPageVisit: Record<string, number>;
}

interface ContextualTipsProviderProps {
  children: React.ReactNode;
  currentPage: string;
  onOpenHelpTopic?: (topicId: string) => void;
}

interface ContextualTipsContextValue {
  activeTip: ContextualTip | null;
  dismissTip: (tipId: string) => void;
  trackFeatureUse: (feature: string) => void;
  trackAction: (action: string) => void;
  resetTips: () => void;
}

const ContextualTipsContext = React.createContext<ContextualTipsContextValue | null>(null);

export function useContextualTips() {
  const context = React.useContext(ContextualTipsContext);
  if (!context) {
    throw new Error('useContextualTips must be used within ContextualTipsProvider');
  }
  return context;
}

// Load tip state from local storage
function loadTipState(): TipState {
  try {
    const stored = localStorage.getItem(TIP_STATE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore parsing errors
  }
  return {
    dismissedTips: [],
    shownTips: [],
    featureUsage: {},
    lastPageVisit: {},
  };
}

// Save tip state to local storage
function saveTipState(state: TipState): void {
  try {
    localStorage.setItem(TIP_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function ContextualTipsProvider({
  children,
  currentPage,
  onOpenHelpTopic,
}: ContextualTipsProviderProps) {
  const [tipState, setTipState] = useState<TipState>(loadTipState);
  const [activeTip, setActiveTip] = useState<ContextualTip | null>(null);
  const [pendingActions, setPendingActions] = useState<string[]>([]);
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pageEntryTimeRef = useRef<number>(Date.now());

  // Save state whenever it changes
  useEffect(() => {
    saveTipState(tipState);
  }, [tipState]);

  // Check if a tip should be shown based on its trigger condition
  const shouldShowTip = useCallback(
    (tip: ContextualTip): boolean => {
      // Don't show dismissed tips
      if (tipState.dismissedTips.includes(tip.id)) {
        return false;
      }

      // Don't show "show once" tips that have been shown
      if (tip.showOnce && tipState.shownTips.includes(tip.id)) {
        return false;
      }

      // Check trigger condition
      const trigger = tip.triggerCondition;
      switch (trigger.type) {
        case 'first-visit':
          return (
            currentPage === trigger.page &&
            !tipState.lastPageVisit[trigger.page]
          );

        case 'feature-use':
          return (
            (tipState.featureUsage[trigger.feature] || 0) >= trigger.count
          );

        case 'action':
          return pendingActions.includes(trigger.action);

        case 'idle':
          // Idle tips are handled separately via timer
          return false;

        default:
          return false;
      }
    },
    [tipState, currentPage, pendingActions]
  );

  // Find the highest priority tip to show
  const findTipToShow = useCallback((): ContextualTip | null => {
    const eligibleTips = contextualTips.filter(shouldShowTip);
    if (eligibleTips.length === 0) return null;

    // Sort by priority (high > medium > low)
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    eligibleTips.sort(
      (a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]
    );

    return eligibleTips[0];
  }, [shouldShowTip]);

  // Update active tip when conditions change
  useEffect(() => {
    const tip = findTipToShow();
    if (tip && tip.id !== activeTip?.id) {
      setActiveTip(tip);
      // Mark as shown
      if (!tipState.shownTips.includes(tip.id)) {
        setTipState((prev) => ({
          ...prev,
          shownTips: [...prev.shownTips, tip.id],
        }));
      }
    }
    // Clear pending actions after processing
    if (pendingActions.length > 0) {
      setPendingActions([]);
    }
  }, [findTipToShow, tipState.shownTips, pendingActions, activeTip?.id]);

  // Track page visits
  useEffect(() => {
    pageEntryTimeRef.current = Date.now();
    setTipState((prev) => ({
      ...prev,
      lastPageVisit: {
        ...prev.lastPageVisit,
        [currentPage]: Date.now(),
      },
    }));

    // Set up idle timer for current page
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }

    const idleTips = contextualTips.filter(
      (tip) =>
        tip.triggerCondition.type === 'idle' &&
        (tip.triggerCondition as { type: 'idle'; page: string; durationMs: number }).page ===
          currentPage &&
        !tipState.dismissedTips.includes(tip.id)
    );

    if (idleTips.length > 0) {
      const tip = idleTips[0];
      const trigger = tip.triggerCondition as {
        type: 'idle';
        page: string;
        durationMs: number;
      };
      idleTimerRef.current = setTimeout(() => {
        if (!tipState.dismissedTips.includes(tip.id)) {
          setActiveTip(tip);
          setTipState((prev) => ({
            ...prev,
            shownTips: [...prev.shownTips, tip.id],
          }));
        }
      }, trigger.durationMs);
    }

    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
    };
  }, [currentPage, tipState.dismissedTips]);

  const dismissTip = useCallback((tipId: string) => {
    setTipState((prev) => ({
      ...prev,
      dismissedTips: [...prev.dismissedTips, tipId],
    }));
    setActiveTip(null);
  }, []);

  const trackFeatureUse = useCallback((feature: string) => {
    setTipState((prev) => ({
      ...prev,
      featureUsage: {
        ...prev.featureUsage,
        [feature]: (prev.featureUsage[feature] || 0) + 1,
      },
    }));
  }, []);

  const trackAction = useCallback((action: string) => {
    setPendingActions((prev) => [...prev, action]);
  }, []);

  const resetTips = useCallback(() => {
    const newState: TipState = {
      dismissedTips: [],
      shownTips: [],
      featureUsage: {},
      lastPageVisit: {},
    };
    setTipState(newState);
    setActiveTip(null);
  }, []);

  const contextValue: ContextualTipsContextValue = {
    activeTip,
    dismissTip,
    trackFeatureUse,
    trackAction,
    resetTips,
  };

  return (
    <ContextualTipsContext.Provider value={contextValue}>
      {children}
      {activeTip && (
        <TipNotification
          tip={activeTip}
          onDismiss={() => dismissTip(activeTip.id)}
          onLearnMore={
            activeTip.learnMoreTopicId && onOpenHelpTopic
              ? () => {
                  onOpenHelpTopic(activeTip.learnMoreTopicId!);
                  dismissTip(activeTip.id);
                }
              : undefined
          }
        />
      )}
    </ContextualTipsContext.Provider>
  );
}

// Tip notification component
interface TipNotificationProps {
  tip: ContextualTip;
  onDismiss: () => void;
  onLearnMore?: () => void;
}

function TipNotification({ tip, onDismiss, onLearnMore }: TipNotificationProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Slight delay for enter animation
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(onDismiss, 200);
  };

  const getPriorityColor = () => {
    switch (tip.priority) {
      case 'high':
        return 'border-l-primary-500';
      case 'medium':
        return 'border-l-amber-500';
      case 'low':
        return 'border-l-dark-600';
    }
  };

  const getPriorityIcon = () => {
    switch (tip.priority) {
      case 'high':
        return (
          <div className="w-8 h-8 bg-primary-500/20 rounded-full flex items-center justify-center">
            <svg className="w-4 h-4 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
      case 'medium':
        return (
          <div className="w-8 h-8 bg-amber-500/20 rounded-full flex items-center justify-center">
            <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
        );
      case 'low':
        return (
          <div className="w-8 h-8 bg-dark-700 rounded-full flex items-center justify-center">
            <svg className="w-4 h-4 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
    }
  };

  return (
    <div
      className={`
        fixed bottom-4 right-4 z-50 max-w-sm
        transform transition-all duration-200
        ${isVisible && !isExiting ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}
      `}
    >
      <div
        className={`
          bg-dark-800 border border-dark-700 border-l-4 ${getPriorityColor()}
          rounded-lg shadow-xl p-4
        `}
      >
        <div className="flex items-start gap-3">
          {getPriorityIcon()}

          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium text-white mb-1">{tip.title}</h4>
            <p className="text-sm text-dark-400 leading-relaxed">{tip.message}</p>

            <div className="flex items-center gap-3 mt-3">
              {onLearnMore && (
                <button
                  onClick={onLearnMore}
                  className="text-xs text-primary-400 hover:text-primary-300 transition-colors"
                >
                  Learn more
                </button>
              )}
              {tip.dismissible && (
                <button
                  onClick={handleDismiss}
                  className="text-xs text-dark-500 hover:text-dark-400 transition-colors"
                >
                  Got it
                </button>
              )}
            </div>
          </div>

          {tip.dismissible && (
            <button
              onClick={handleDismiss}
              className="text-dark-500 hover:text-dark-400 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Hook for manually triggering tips based on actions
export function useTipTrigger() {
  const { trackAction, trackFeatureUse } = useContextualTips();

  return {
    // Call when user performs an action that might trigger a tip
    onAction: trackAction,
    // Call when user uses a feature (for counting-based tips)
    onFeatureUse: trackFeatureUse,
    // Convenience methods for common actions
    onFirstDetection: () => trackAction('first-detection'),
    onCapture: () => trackFeatureUse('capture'),
    onRedact: () => trackFeatureUse('redact'),
    onManualRedact: () => trackFeatureUse('manual-redact'),
    onDismissDetection: () => trackFeatureUse('dismiss-detection'),
  };
}

// Component to reset tips (for settings/debugging)
interface TipResetButtonProps {
  className?: string;
}

export function TipResetButton({ className = '' }: TipResetButtonProps) {
  const { resetTips } = useContextualTips();

  return (
    <button
      onClick={resetTips}
      className={`text-sm text-dark-500 hover:text-dark-400 transition-colors ${className}`}
    >
      Reset all tips
    </button>
  );
}

export default ContextualTipsProvider;
