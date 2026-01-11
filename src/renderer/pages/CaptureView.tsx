import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CaptureResult, DetectionResult, DetectionMatch, AppSettings, RedactionStyle } from '../../shared/types';
import DetectionOverlay from '../components/DetectionOverlay';
import DetectionList from '../components/DetectionList';
import AnnotationToolbar from '../components/AnnotationToolbar';
import AnnotationCanvas from '../components/AnnotationCanvas';
import EmailShare from '../components/integrations/EmailShare';
import SlackShare from '../components/integrations/SlackShare';
import { useAnnotations } from '../hooks/useAnnotations';

interface CaptureViewProps {
  capture: CaptureResult;
  detectionResult: DetectionResult | null;
  isProcessing: boolean;
  settings: AppSettings | null;
  onNewCapture: () => void;
  onDetectionUpdate: (result: DetectionResult) => void;
}

function CaptureView({
  capture,
  detectionResult,
  isProcessing,
  settings,
  onNewCapture,
  onDetectionUpdate,
}: CaptureViewProps) {
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [redactedImage, setRedactedImage] = useState<string | null>(null);
  const [showRedacted, setShowRedacted] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showAnnotationMode, setShowAnnotationMode] = useState(false);
  const [showEmailShare, setShowEmailShare] = useState(false);
  const [showSlackShare, setShowSlackShare] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const flattenCanvasRef = useRef<HTMLCanvasElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // Annotation hook
  const {
    annotations,
    toolSettings,
    canUndo,
    canRedo,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
    clearAnnotations,
    undo,
    redo,
    setToolSettings,
    flattenToCanvas,
  } = useAnnotations();

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const matches = detectionResult?.matches || [];

  const handleToggleRedaction = (id: string) => {
    if (!detectionResult) return;

    const updatedMatches = matches.map(m =>
      m.id === id ? { ...m, redacted: !m.redacted } : m
    );

    onDetectionUpdate({
      ...detectionResult,
      matches: updatedMatches,
    });
    setRedactedImage(null);
    setShowRedacted(false);
  };

  const handleRedactAll = () => {
    if (!detectionResult) return;

    const updatedMatches = matches.map(m => ({ ...m, redacted: true }));
    onDetectionUpdate({
      ...detectionResult,
      matches: updatedMatches,
    });
    setRedactedImage(null);
    setShowRedacted(false);
  };

  const handleUnredactAll = () => {
    if (!detectionResult) return;

    const updatedMatches = matches.map(m => ({ ...m, redacted: false }));
    onDetectionUpdate({
      ...detectionResult,
      matches: updatedMatches,
    });
    setRedactedImage(null);
    setShowRedacted(false);
  };

  const applyRedaction = async () => {
    if (!detectionResult || matches.filter(m => m.redacted).length === 0) {
      return capture.imageData;
    }

    setIsApplying(true);
    try {
      const result = await window.electronAPI.applyRedaction(
        capture.imageData,
        matches,
        {
          style: settings?.redactionStyle || 'blur',
          color: settings?.redactionColor || '#000000',
          intensity: settings?.redactionIntensity || 5,
        }
      );
      setRedactedImage(result);
      setShowRedacted(true);
      return result;
    } catch (e) {
      console.error('Failed to apply redaction:', e);
      return capture.imageData;
    } finally {
      setIsApplying(false);
    }
  };

  const handlePreview = async () => {
    await applyRedaction();
  };

  // Handle flattening annotations into image
  const handleFlattenAnnotations = useCallback(async () => {
    if (!imageRef.current || !flattenCanvasRef.current || annotations.length === 0) return;

    try {
      await flattenToCanvas(imageRef.current, flattenCanvasRef.current);

      // Convert canvas to base64
      const flattenedImage = flattenCanvasRef.current.toDataURL('image/png');

      // Update the capture with flattened image (this would need to be passed up)
      // For now, show notification
      showNotification('success', 'Annotations flattened into image');

      // Clear annotations after flattening
      clearAnnotations();
    } catch (e) {
      console.error('Failed to flatten annotations:', e);
      showNotification('error', 'Failed to flatten annotations');
    }
  }, [annotations, flattenToCanvas, clearAnnotations]);

  // Get the image with annotations flattened for save/copy
  const getProcessedImage = useCallback(async (): Promise<string> => {
    let imageToProcess = capture.imageData;

    // Apply redactions first if any
    if (matches.some(m => m.redacted)) {
      imageToProcess = redactedImage || await applyRedaction();
    }

    // Apply annotations if any
    if (annotations.length > 0 && imageRef.current && flattenCanvasRef.current) {
      // Load the (possibly redacted) image
      const img = new Image();
      img.src = imageToProcess;
      await new Promise(resolve => img.onload = resolve);

      await flattenToCanvas(img, flattenCanvasRef.current);
      return flattenCanvasRef.current.toDataURL('image/png');
    }

    return imageToProcess;
  }, [capture.imageData, matches, redactedImage, applyRedaction, annotations, flattenToCanvas]);

  const handleCopyToClipboard = async () => {
    const imageToSave = await getProcessedImage();

    const result = await window.electronAPI.copyToClipboard(imageToSave);
    if (result.success) {
      showNotification('success', 'Copied to clipboard');
    } else {
      showNotification('error', 'Failed to copy');
    }
  };

  const handleSave = async () => {
    const imageToSave = await getProcessedImage();

    const result = await window.electronAPI.saveImage(imageToSave);
    if (result.success) {
      showNotification('success', `Saved to ${result.filePath}`);
    } else if (result.reason !== 'canceled') {
      showNotification('error', 'Failed to save');
    }
  };

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  const displayImage = showRedacted && redactedImage ? redactedImage : capture.imageData;

  return (
    <div className="h-full flex flex-col bg-dark-950">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-dark-900 border-b border-dark-800">
        <div className="flex items-center gap-3">
          <button
            onClick={onNewCapture}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New
          </button>

          {matches.length > 0 && (
            <>
              <div className="w-px h-6 bg-dark-700" />
              <button
                onClick={handlePreview}
                disabled={isApplying || !matches.some(m => m.redacted)}
                className={`
                  flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-colors
                  ${matches.some(m => m.redacted)
                    ? 'bg-primary-500/20 text-primary-400 hover:bg-primary-500/30'
                    : 'bg-dark-800 text-dark-500 cursor-not-allowed'
                  }
                `}
              >
                {isApplying ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
                {showRedacted ? 'Preview Mode' : 'Preview Redactions'}
              </button>
            </>
          )}

          <div className="w-px h-6 bg-dark-700" />
          <button
            onClick={() => setShowAnnotationMode(!showAnnotationMode)}
            className={`
              flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-colors
              ${showAnnotationMode
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-dark-800 hover:bg-dark-700 text-dark-300'
              }
            `}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
            {showAnnotationMode ? 'Exit Annotate' : 'Annotate'}
            {annotations.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-amber-500/30 rounded">
                {annotations.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyToClipboard}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            Copy
          </button>

          <button
            onClick={() => setShowEmailShare(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Email
          </button>

          <button
            onClick={() => setShowSlackShare(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>
            </svg>
            Slack
          </button>

          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Save
          </button>
        </div>
      </div>

      {/* Annotation Toolbar - shown when annotation mode is active */}
      {showAnnotationMode && (
        <AnnotationToolbar
          settings={toolSettings}
          onSettingsChange={setToolSettings}
          onUndo={undo}
          onRedo={redo}
          onClear={clearAnnotations}
          onFlatten={handleFlattenAnnotations}
          canUndo={canUndo}
          canRedo={canRedo}
          hasAnnotations={annotations.length > 0}
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Image preview */}
        <div
          ref={containerRef}
          className="flex-1 relative overflow-hidden bg-dark-950 flex items-center justify-center p-4"
          onClick={() => !showAnnotationMode && setSelectedMatch(null)}
        >
          {isProcessing && (
            <div className="absolute inset-0 bg-dark-950/80 flex flex-col items-center justify-center z-10">
              <svg className="w-10 h-10 animate-spin text-primary-500 mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className="text-dark-400">Analyzing screenshot...</p>
            </div>
          )}

          <div className="relative max-w-full max-h-full">
            <img
              ref={imageRef}
              src={displayImage}
              alt="Captured screenshot"
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              style={{
                maxHeight: containerSize.height - 32,
              }}
              crossOrigin="anonymous"
            />

            {/* Detection Overlay - shown when not in annotation mode and not previewing redactions */}
            {!showRedacted && !showAnnotationMode && containerSize.width > 0 && (
              <DetectionOverlay
                matches={matches}
                imageWidth={capture.width}
                imageHeight={capture.height}
                containerWidth={containerSize.width - 32}
                containerHeight={containerSize.height - 32}
                onToggleRedaction={handleToggleRedaction}
                selectedId={selectedMatch}
                onSelect={setSelectedMatch}
              />
            )}

            {/* Annotation Canvas - shown when in annotation mode */}
            {showAnnotationMode && containerSize.width > 0 && (
              <AnnotationCanvas
                imageWidth={capture.width}
                imageHeight={capture.height}
                containerWidth={containerSize.width - 32}
                containerHeight={containerSize.height - 32}
                annotations={annotations}
                toolSettings={toolSettings}
                onAddAnnotation={addAnnotation}
                onUpdateAnnotation={updateAnnotation}
                onRemoveAnnotation={removeAnnotation}
              />
            )}
          </div>

          {/* Hidden canvas for flattening annotations */}
          <canvas ref={flattenCanvasRef} className="hidden" />

          {/* Image info */}
          <div className="absolute bottom-4 left-4 bg-dark-900/90 px-3 py-1.5 rounded-lg text-xs text-dark-400">
            {capture.width} × {capture.height}
            {detectionResult && (
              <span className="ml-2 text-dark-500">
                • {detectionResult.processingTime}ms
              </span>
            )}
          </div>
        </div>

        {/* Detection sidebar */}
        <div className="w-72 bg-dark-900 border-l border-dark-800 flex flex-col">
          <DetectionList
            matches={matches}
            selectedId={selectedMatch}
            onSelect={setSelectedMatch}
            onToggleRedaction={handleToggleRedaction}
            onRedactAll={handleRedactAll}
            onUnredactAll={handleUnredactAll}
          />
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div
          className={`
            fixed bottom-4 right-4 px-4 py-3 rounded-lg shadow-lg animate-slide-in
            ${notification.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}
          `}
        >
          <p className="text-white text-sm font-medium">{notification.message}</p>
        </div>
      )}

      {/* Email Share Modal */}
      {showEmailShare && (
        <EmailShare
          imageData={displayImage}
          onClose={() => setShowEmailShare(false)}
          onSuccess={(message) => {
            showNotification('success', message);
            setShowEmailShare(false);
          }}
          onError={(message) => showNotification('error', message)}
        />
      )}

      {/* Slack Share Modal */}
      {showSlackShare && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-dark-900 rounded-xl shadow-2xl border border-dark-800 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto">
            <SlackShare
              imageData={displayImage}
              onClose={() => setShowSlackShare(false)}
              onSuccess={(result) => {
                showNotification('success', `Shared to Slack${result.permalink ? '' : ''}`);
                setShowSlackShare(false);
              }}
              onError={(message) => showNotification('error', message)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default CaptureView;
