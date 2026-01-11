import { useState, useCallback, useRef } from 'react';
import {
  Annotation,
  AnnotationState,
  AnnotationToolSettings,
  DEFAULT_ANNOTATION_SETTINGS,
  generateAnnotationId,
} from '../../shared/annotationTypes';

const MAX_HISTORY_SIZE = 50;

export interface UseAnnotationsReturn {
  annotations: Annotation[];
  toolSettings: AnnotationToolSettings;
  canUndo: boolean;
  canRedo: boolean;
  addAnnotation: (annotation: Omit<Annotation, 'id'>) => string;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  removeAnnotation: (id: string) => void;
  clearAnnotations: () => void;
  undo: () => void;
  redo: () => void;
  setToolSettings: (settings: Partial<AnnotationToolSettings>) => void;
  serializeAnnotations: () => string;
  loadAnnotations: (data: string) => void;
  flattenToCanvas: (
    sourceImage: HTMLImageElement,
    targetCanvas: HTMLCanvasElement
  ) => Promise<void>;
}

export function useAnnotations(): UseAnnotationsReturn {
  const [state, setState] = useState<AnnotationState>({
    annotations: [],
    historyIndex: -1,
    history: [],
  });

  const [toolSettings, setToolSettingsState] = useState<AnnotationToolSettings>(
    DEFAULT_ANNOTATION_SETTINGS
  );

  // Track if we're in the middle of drawing (don't save to history until complete)
  const isDrawingRef = useRef(false);

  const saveToHistory = useCallback((newAnnotations: Annotation[]) => {
    setState((prev) => {
      // Remove any redo states if we're not at the end of history
      const newHistory = prev.history.slice(0, prev.historyIndex + 1);
      newHistory.push([...newAnnotations]);

      // Limit history size
      if (newHistory.length > MAX_HISTORY_SIZE) {
        newHistory.shift();
      }

      return {
        annotations: newAnnotations,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    });
  }, []);

  const addAnnotation = useCallback(
    (annotation: Omit<Annotation, 'id'>): string => {
      const id = generateAnnotationId();
      const newAnnotation: Annotation = { ...annotation, id };

      const newAnnotations = [...state.annotations, newAnnotation];
      saveToHistory(newAnnotations);

      return id;
    },
    [state.annotations, saveToHistory]
  );

  const updateAnnotation = useCallback(
    (id: string, updates: Partial<Annotation>) => {
      setState((prev) => {
        const newAnnotations = prev.annotations.map((ann) =>
          ann.id === id ? { ...ann, ...updates } : ann
        );

        // Don't save to history during active drawing - wait for completion
        if (isDrawingRef.current) {
          return { ...prev, annotations: newAnnotations };
        }

        // Save to history when drawing is complete
        const newHistory = prev.history.slice(0, prev.historyIndex + 1);
        newHistory.push([...newAnnotations]);

        if (newHistory.length > MAX_HISTORY_SIZE) {
          newHistory.shift();
        }

        return {
          annotations: newAnnotations,
          history: newHistory,
          historyIndex: newHistory.length - 1,
        };
      });
    },
    []
  );

  const removeAnnotation = useCallback((id: string) => {
    setState((prev) => {
      const newAnnotations = prev.annotations.filter((ann) => ann.id !== id);
      const newHistory = prev.history.slice(0, prev.historyIndex + 1);
      newHistory.push([...newAnnotations]);

      if (newHistory.length > MAX_HISTORY_SIZE) {
        newHistory.shift();
      }

      return {
        annotations: newAnnotations,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    });
  }, []);

  const clearAnnotations = useCallback(() => {
    saveToHistory([]);
  }, [saveToHistory]);

  const undo = useCallback(() => {
    setState((prev) => {
      if (prev.historyIndex <= 0) return prev;

      const newIndex = prev.historyIndex - 1;
      return {
        ...prev,
        annotations: [...prev.history[newIndex]],
        historyIndex: newIndex,
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (prev.historyIndex >= prev.history.length - 1) return prev;

      const newIndex = prev.historyIndex + 1;
      return {
        ...prev,
        annotations: [...prev.history[newIndex]],
        historyIndex: newIndex,
      };
    });
  }, []);

  const setToolSettings = useCallback(
    (settings: Partial<AnnotationToolSettings>) => {
      setToolSettingsState((prev) => ({ ...prev, ...settings }));
    },
    []
  );

  const serializeAnnotations = useCallback((): string => {
    return JSON.stringify(state.annotations);
  }, [state.annotations]);

  const loadAnnotations = useCallback((data: string) => {
    try {
      const annotations = JSON.parse(data) as Annotation[];
      saveToHistory(annotations);
    } catch (e) {
      console.error('Failed to load annotations:', e);
    }
  }, [saveToHistory]);

  // Flatten annotations onto the image canvas for export
  const flattenToCanvas = useCallback(
    async (
      sourceImage: HTMLImageElement,
      targetCanvas: HTMLCanvasElement
    ): Promise<void> => {
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      targetCanvas.width = sourceImage.naturalWidth;
      targetCanvas.height = sourceImage.naturalHeight;

      // Draw the base image
      ctx.drawImage(sourceImage, 0, 0);

      // Draw each annotation
      for (const ann of state.annotations) {
        ctx.save();

        switch (ann.type) {
          case 'arrow':
            drawArrow(ctx, ann);
            break;
          case 'box':
            drawBox(ctx, ann);
            break;
          case 'circle':
            drawCircle(ctx, ann);
            break;
          case 'line':
            drawLine(ctx, ann);
            break;
          case 'highlight':
            drawHighlight(ctx, ann);
            break;
          case 'text':
            drawText(ctx, ann);
            break;
          case 'blur':
            await drawBlur(ctx, ann, sourceImage);
            break;
          case 'crop':
            // Crop is handled differently - it modifies the canvas dimensions
            break;
        }

        ctx.restore();
      }

      // Handle crop if present
      const cropAnnotation = state.annotations.find((a) => a.type === 'crop');
      if (cropAnnotation && cropAnnotation.endX && cropAnnotation.endY) {
        applyCrop(targetCanvas, cropAnnotation);
      }
    },
    [state.annotations]
  );

  return {
    annotations: state.annotations,
    toolSettings,
    canUndo: state.historyIndex > 0,
    canRedo: state.historyIndex < state.history.length - 1,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
    clearAnnotations,
    undo,
    redo,
    setToolSettings,
    serializeAnnotations,
    loadAnnotations,
    flattenToCanvas,
  };
}

// Drawing helper functions

function drawArrow(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  const headLength = Math.max(ann.thickness * 4, 15);
  const angle = Math.atan2(ann.endY - ann.startY, ann.endX - ann.startX);

  ctx.strokeStyle = ann.color;
  ctx.fillStyle = ann.color;
  ctx.lineWidth = ann.thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw line
  ctx.beginPath();
  ctx.moveTo(ann.startX, ann.startY);
  ctx.lineTo(ann.endX, ann.endY);
  ctx.stroke();

  // Draw arrowhead
  ctx.beginPath();
  ctx.moveTo(ann.endX, ann.endY);
  ctx.lineTo(
    ann.endX - headLength * Math.cos(angle - Math.PI / 6),
    ann.endY - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    ann.endX - headLength * Math.cos(angle + Math.PI / 6),
    ann.endY - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
}

function drawBox(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  ctx.strokeStyle = ann.color;
  ctx.lineWidth = ann.thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const x = Math.min(ann.startX, ann.endX);
  const y = Math.min(ann.startY, ann.endY);
  const width = Math.abs(ann.endX - ann.startX);
  const height = Math.abs(ann.endY - ann.startY);

  ctx.strokeRect(x, y, width, height);
}

function drawCircle(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  ctx.strokeStyle = ann.color;
  ctx.lineWidth = ann.thickness;

  const radiusX = Math.abs(ann.endX - ann.startX);
  const radiusY = Math.abs(ann.endY - ann.startY);

  ctx.beginPath();
  ctx.ellipse(ann.startX, ann.startY, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLine(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  ctx.strokeStyle = ann.color;
  ctx.lineWidth = ann.thickness;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(ann.startX, ann.startY);
  ctx.lineTo(ann.endX, ann.endY);
  ctx.stroke();
}

function drawHighlight(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  ctx.globalAlpha = 0.35;
  ctx.fillStyle = ann.color;

  const x = Math.min(ann.startX, ann.endX);
  const y = Math.min(ann.startY, ann.endY);
  const width = Math.abs(ann.endX - ann.startX);
  const height = Math.abs(ann.endY - ann.startY);

  ctx.fillRect(x, y, width, height);
}

function drawText(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (!ann.text) return;

  const fontSize = ann.fontSize || 16;
  ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = ann.color;
  ctx.textBaseline = 'top';

  // Draw text with shadow for better visibility
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;

  ctx.fillText(ann.text, ann.startX, ann.startY);
}

async function drawBlur(
  ctx: CanvasRenderingContext2D,
  ann: Annotation,
  sourceImage: HTMLImageElement
): Promise<void> {
  if (!ann.points || ann.points.length < 2) return;

  // Create a temporary canvas for the blur effect
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = ctx.canvas.width;
  tempCanvas.height = ctx.canvas.height;
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) return;

  // Draw current canvas state
  tempCtx.drawImage(ctx.canvas, 0, 0);

  // Apply blur filter
  tempCtx.filter = 'blur(10px)';
  tempCtx.drawImage(sourceImage, 0, 0);
  tempCtx.filter = 'none';

  // Create a clipping path from the brush strokes
  ctx.save();
  ctx.beginPath();

  // Draw thick lines to create the blur region
  ctx.lineWidth = ann.thickness * 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.moveTo(ann.points[0].x, ann.points[0].y);
  for (let i = 1; i < ann.points.length; i++) {
    ctx.lineTo(ann.points[i].x, ann.points[i].y);
  }

  ctx.stroke();
  ctx.clip();

  // Draw the blurred image within the clipping path
  ctx.drawImage(tempCanvas, 0, 0);
  ctx.restore();
}

function applyCrop(canvas: HTMLCanvasElement, ann: Annotation): void {
  if (!ann.endX || !ann.endY) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const x = Math.min(ann.startX, ann.endX);
  const y = Math.min(ann.startY, ann.endY);
  const width = Math.abs(ann.endX - ann.startX);
  const height = Math.abs(ann.endY - ann.startY);

  // Get the cropped region
  const imageData = ctx.getImageData(x, y, width, height);

  // Resize canvas and redraw
  canvas.width = width;
  canvas.height = height;
  ctx.putImageData(imageData, 0, 0);
}

export default useAnnotations;
