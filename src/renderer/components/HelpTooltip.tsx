import React, { useState, useRef, useEffect, useCallback } from 'react';
import { tooltipContent, TooltipContent, getTopicById } from '../../shared/helpContent';

interface HelpTooltipProps {
  /** The element ID to look up tooltip content */
  elementId?: string;
  /** Custom tooltip content (overrides elementId lookup) */
  content?: {
    title: string;
    description: string;
    keyboardShortcut?: string;
  };
  /** Position of tooltip relative to trigger element */
  position?: 'top' | 'bottom' | 'left' | 'right';
  /** Delay before showing tooltip (ms) */
  delay?: number;
  /** Children to wrap with tooltip */
  children: React.ReactNode;
  /** Show the help icon indicator */
  showHelpIcon?: boolean;
  /** Callback when "Learn more" is clicked */
  onLearnMore?: (topicId: string) => void;
  /** Additional class names for the wrapper */
  className?: string;
}

export function HelpTooltip({
  elementId,
  content: customContent,
  position = 'top',
  delay = 400,
  children,
  showHelpIcon = false,
  onLearnMore,
  className = '',
}: HelpTooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Get content from predefined tooltips or use custom content
  const resolvedContent = customContent || (elementId ? tooltipContent[elementId] : null);

  const calculatePosition = useCallback(() => {
    if (!triggerRef.current || !tooltipRef.current) return;

    const triggerRect = triggerRef.current.getBoundingClientRect();
    const tooltipRect = tooltipRef.current.getBoundingClientRect();
    const gap = 8;

    let top = 0;
    let left = 0;

    switch (position) {
      case 'top':
        top = triggerRect.top - tooltipRect.height - gap;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'bottom':
        top = triggerRect.bottom + gap;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'left':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.left - tooltipRect.width - gap;
        break;
      case 'right':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.right + gap;
        break;
    }

    // Keep tooltip within viewport
    const padding = 8;
    left = Math.max(padding, Math.min(left, window.innerWidth - tooltipRect.width - padding));
    top = Math.max(padding, Math.min(top, window.innerHeight - tooltipRect.height - padding));

    setTooltipPosition({ top, left });
  }, [position]);

  useEffect(() => {
    if (isVisible) {
      calculatePosition();
      window.addEventListener('scroll', calculatePosition);
      window.addEventListener('resize', calculatePosition);
    }
    return () => {
      window.removeEventListener('scroll', calculatePosition);
      window.removeEventListener('resize', calculatePosition);
    };
  }, [isVisible, calculatePosition]);

  const handleMouseEnter = () => {
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
    }, delay);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  };

  const handleLearnMoreClick = () => {
    const topicId = (resolvedContent as TooltipContent)?.learnMoreTopicId;
    if (topicId && onLearnMore) {
      onLearnMore(topicId);
    }
  };

  if (!resolvedContent) {
    return <>{children}</>;
  }

  const topicId = (resolvedContent as TooltipContent)?.learnMoreTopicId;
  const hasLearnMore = topicId && onLearnMore && getTopicById(topicId);

  return (
    <div
      ref={triggerRef}
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}

      {showHelpIcon && (
        <button
          className="ml-1.5 w-4 h-4 rounded-full bg-dark-700 hover:bg-dark-600 text-dark-400 hover:text-dark-300 flex items-center justify-center text-xs transition-colors"
          onMouseEnter={handleMouseEnter}
          onClick={(e) => {
            e.stopPropagation();
            if (hasLearnMore) handleLearnMoreClick();
          }}
        >
          ?
        </button>
      )}

      {isVisible && (
        <div
          ref={tooltipRef}
          className="fixed z-50 pointer-events-auto animate-fade-in"
          style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
          onMouseEnter={() => setIsVisible(true)}
          onMouseLeave={handleMouseLeave}
        >
          <div className="bg-dark-800 border border-dark-700 rounded-lg shadow-xl max-w-xs p-3">
            {/* Title */}
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-white text-sm">
                {resolvedContent.title}
              </span>
              {resolvedContent.keyboardShortcut && (
                <kbd className="px-1.5 py-0.5 bg-dark-700 rounded text-xs text-dark-400 font-mono">
                  {resolvedContent.keyboardShortcut}
                </kbd>
              )}
            </div>

            {/* Description */}
            <p className="text-sm text-dark-400 leading-relaxed">
              {resolvedContent.description}
            </p>

            {/* Learn more link */}
            {hasLearnMore && (
              <button
                onClick={handleLearnMoreClick}
                className="mt-2 text-xs text-primary-400 hover:text-primary-300 transition-colors"
              >
                Learn more
              </button>
            )}

            {/* Arrow */}
            <TooltipArrow position={position} />
          </div>
        </div>
      )}
    </div>
  );
}

function TooltipArrow({ position }: { position: 'top' | 'bottom' | 'left' | 'right' }) {
  const baseClasses = 'absolute w-2 h-2 bg-dark-800 border-dark-700 transform rotate-45';

  switch (position) {
    case 'top':
      return (
        <div
          className={`${baseClasses} -bottom-1 left-1/2 -translate-x-1/2 border-r border-b`}
        />
      );
    case 'bottom':
      return (
        <div
          className={`${baseClasses} -top-1 left-1/2 -translate-x-1/2 border-l border-t`}
        />
      );
    case 'left':
      return (
        <div
          className={`${baseClasses} -right-1 top-1/2 -translate-y-1/2 border-t border-r`}
        />
      );
    case 'right':
      return (
        <div
          className={`${baseClasses} -left-1 top-1/2 -translate-y-1/2 border-b border-l`}
        />
      );
  }
}

// Keyboard shortcut hint component for inline usage
interface KeyboardHintProps {
  shortcut: string;
  className?: string;
}

export function KeyboardHint({ shortcut, className = '' }: KeyboardHintProps) {
  // Parse shortcut into individual keys
  const keys = shortcut.split('+').map((key) => {
    switch (key.toLowerCase()) {
      case 'commandorcontrol':
      case 'ctrl':
        return 'Ctrl';
      case 'shift':
        return 'Shift';
      case 'alt':
        return 'Alt';
      case 'meta':
      case 'cmd':
        return 'Cmd';
      default:
        return key;
    }
  });

  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {keys.map((key, index) => (
        <React.Fragment key={key}>
          <kbd className="px-1.5 py-0.5 bg-dark-700 rounded text-xs text-dark-400 font-mono">
            {key}
          </kbd>
          {index < keys.length - 1 && (
            <span className="text-dark-600 text-xs">+</span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
}

// Help icon button that can be placed anywhere
interface HelpIconButtonProps {
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function HelpIconButton({ onClick, size = 'md', className = '' }: HelpIconButtonProps) {
  const sizeClasses = {
    sm: 'w-4 h-4 text-xs',
    md: 'w-5 h-5 text-sm',
    lg: 'w-6 h-6 text-base',
  };

  return (
    <button
      onClick={onClick}
      className={`
        ${sizeClasses[size]}
        rounded-full bg-dark-800 hover:bg-dark-700 border border-dark-700 hover:border-dark-600
        text-dark-400 hover:text-primary-400
        flex items-center justify-center
        transition-all duration-200
        focus:outline-none focus:ring-2 focus:ring-primary-500/50
        ${className}
      `}
      title="Help (F1)"
    >
      <svg
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        className="w-3/4 h-3/4"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    </button>
  );
}

export default HelpTooltip;
