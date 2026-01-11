import React from 'react';

export type OCRProgressStage = 'idle' | 'loading' | 'extracting' | 'analyzing' | 'complete' | 'error';

interface OCRProgressProps {
  /** Current stage of OCR processing */
  stage: OCRProgressStage;
  /** Progress percentage (0-100) */
  progress: number;
  /** Optional custom message to display */
  message?: string;
  /** Whether to show the progress indicator */
  visible?: boolean;
  /** Compact mode - just shows a small indicator */
  compact?: boolean;
  /** Optional error message */
  error?: string;
}

const stageConfig: Record<OCRProgressStage, { label: string; color: string; icon: string }> = {
  idle: {
    label: 'Ready',
    color: 'bg-gray-500',
    icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  loading: {
    label: 'Preparing...',
    color: 'bg-blue-500',
    icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  },
  extracting: {
    label: 'Extracting text...',
    color: 'bg-amber-500',
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  },
  analyzing: {
    label: 'Analyzing...',
    color: 'bg-purple-500',
    icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
  },
  complete: {
    label: 'Complete',
    color: 'bg-green-500',
    icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  error: {
    label: 'Error',
    color: 'bg-red-500',
    icon: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  },
};

function OCRProgress({
  stage,
  progress,
  message,
  visible = true,
  compact = false,
  error,
}: OCRProgressProps) {
  if (!visible) return null;

  const config = stageConfig[stage];
  const displayMessage = error || message || config.label;

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2">
        {/* Spinner or icon */}
        {(stage === 'loading' || stage === 'extracting' || stage === 'analyzing') ? (
          <div className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin ${config.color.replace('bg-', 'border-')}`} />
        ) : (
          <svg
            className={`w-4 h-4 ${config.color.replace('bg-', 'text-')}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d={config.icon} />
          </svg>
        )}
        <span className="text-sm text-gray-400">{displayMessage}</span>
      </div>
    );
  }

  return (
    <div className="bg-dark-800 rounded-lg p-4 border border-dark-600">
      {/* Header with icon and label */}
      <div className="flex items-center gap-3 mb-3">
        {/* Animated spinner or static icon */}
        {(stage === 'loading' || stage === 'extracting' || stage === 'analyzing') ? (
          <div className={`w-8 h-8 border-3 border-t-transparent rounded-full animate-spin ${config.color.replace('bg-', 'border-')}`} />
        ) : (
          <div className={`w-8 h-8 rounded-full ${config.color} flex items-center justify-center`}>
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d={config.icon} />
            </svg>
          </div>
        )}
        <div className="flex-1">
          <div className="text-white font-medium">{displayMessage}</div>
          {progress > 0 && progress < 100 && (
            <div className="text-sm text-gray-400">{Math.round(progress)}% complete</div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ease-out ${config.color}`}
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>

      {/* Stage indicators */}
      <div className="flex justify-between mt-3 text-xs text-gray-500">
        <div className={`flex items-center gap-1 ${stage === 'extracting' || stage === 'analyzing' || stage === 'complete' ? 'text-green-500' : ''}`}>
          <div className={`w-2 h-2 rounded-full ${stage === 'extracting' || stage === 'analyzing' || stage === 'complete' ? 'bg-green-500' : 'bg-gray-600'}`} />
          Extract
        </div>
        <div className={`flex items-center gap-1 ${stage === 'analyzing' || stage === 'complete' ? 'text-green-500' : ''}`}>
          <div className={`w-2 h-2 rounded-full ${stage === 'analyzing' || stage === 'complete' ? 'bg-green-500' : 'bg-gray-600'}`} />
          Analyze
        </div>
        <div className={`flex items-center gap-1 ${stage === 'complete' ? 'text-green-500' : ''}`}>
          <div className={`w-2 h-2 rounded-full ${stage === 'complete' ? 'bg-green-500' : 'bg-gray-600'}`} />
          Complete
        </div>
      </div>

      {/* Error message */}
      {stage === 'error' && error && (
        <div className="mt-3 p-2 bg-red-900/30 border border-red-700 rounded text-sm text-red-400">
          {error}
        </div>
      )}
    </div>
  );
}

/**
 * Hook to manage OCR progress state
 */
export function useOCRProgress() {
  const [state, setState] = React.useState<{
    stage: OCRProgressStage;
    progress: number;
    message?: string;
    error?: string;
  }>({
    stage: 'idle',
    progress: 0,
  });

  const updateProgress = React.useCallback((
    stage: OCRProgressStage,
    progress: number,
    message?: string
  ) => {
    setState({ stage, progress, message, error: undefined });
  }, []);

  const setError = React.useCallback((error: string) => {
    setState((prev) => ({ ...prev, stage: 'error', error }));
  }, []);

  const reset = React.useCallback(() => {
    setState({ stage: 'idle', progress: 0 });
  }, []);

  /**
   * Map detection progress to OCR progress state
   */
  const fromDetectionProgress = React.useCallback((progress: {
    stage: 'ocr' | 'matching' | 'complete';
    progress: number;
    message: string;
  }) => {
    const stageMap: Record<string, OCRProgressStage> = {
      ocr: 'extracting',
      matching: 'analyzing',
      complete: 'complete',
    };
    updateProgress(stageMap[progress.stage] || 'idle', progress.progress, progress.message);
  }, [updateProgress]);

  return {
    ...state,
    updateProgress,
    setError,
    reset,
    fromDetectionProgress,
  };
}

export default OCRProgress;
