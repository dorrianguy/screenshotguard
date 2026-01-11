import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Annotation,
  AnnotationType,
  AnnotationToolSettings,
  Point,
  generateAnnotationId,
} from '../../shared/annotationTypes';

interface AnnotationCanvasProps {
  imageWidth: number;
  imageHeight: number;
  containerWidth: number;
  containerHeight: number;
  annotations: Annotation[];
  toolSettings: AnnotationToolSettings;
  onAddAnnotation: (annotation: Omit<Annotation, 'id'>) => string;
  onUpdateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  onRemoveAnnotation: (id: string) => void;
}

interface TextInputState {
  isActive: boolean;
  x: number;
  y: number;
  text: string;
}

function AnnotationCanvas({
  imageWidth,
  imageHeight,
  containerWidth,
  containerHeight,
  annotations,
  toolSettings,
  onAddAnnotation,
  onUpdateAnnotation,
  onRemoveAnnotation,
}: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [currentAnnotation, setCurrentAnnotation] = useState<Annotation | null>(null);
  const [textInput, setTextInput] = useState<TextInputState>({
    isActive: false,
    x: 0,
    y: 0,
    text: '',
  });

  // Calculate scale to fit image in container
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const scaledWidth = imageWidth * scale;
  const scaledHeight = imageHeight * scale;
  const offsetX = (containerWidth - scaledWidth) / 2;
  const offsetY = (containerHeight - scaledHeight) / 2;

  // Convert screen coordinates to image coordinates
  const screenToImage = useCallback(
    (screenX: number, screenY: number): Point => {
      return {
        x: (screenX - offsetX) / scale,
        y: (screenY - offsetY) / scale,
      };
    },
    [offsetX, offsetY, scale]
  );

  // Convert image coordinates to screen coordinates
  const imageToScreen = useCallback(
    (imageX: number, imageY: number): Point => {
      return {
        x: imageX * scale + offsetX,
        y: imageY * scale + offsetY,
      };
    },
    [offsetX, offsetY, scale]
  );

  // Get cursor style based on active tool
  const getCursorStyle = (): string => {
    if (!toolSettings.activeTool) return 'default';

    switch (toolSettings.activeTool) {
      case 'arrow':
      case 'line':
        return 'crosshair';
      case 'box':
      case 'circle':
      case 'highlight':
      case 'crop':
        return 'crosshair';
      case 'text':
        return 'text';
      case 'blur':
        return 'cell';
      default:
        return 'default';
    }
  };

  // Draw all annotations on canvas
  const drawAnnotations = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw each annotation
    const allAnnotations = currentAnnotation
      ? [...annotations, currentAnnotation]
      : annotations;

    for (const ann of allAnnotations) {
      ctx.save();

      // Convert to screen coordinates
      const start = imageToScreen(ann.startX, ann.startY);
      const end = ann.endX !== undefined && ann.endY !== undefined
        ? imageToScreen(ann.endX, ann.endY)
        : null;

      switch (ann.type) {
        case 'arrow':
          if (end) drawArrow(ctx, start, end, ann.color, ann.thickness * scale);
          break;
        case 'box':
          if (end) drawBox(ctx, start, end, ann.color, ann.thickness * scale);
          break;
        case 'circle':
          if (end) drawCircle(ctx, start, end, ann.color, ann.thickness * scale);
          break;
        case 'line':
          if (end) drawLine(ctx, start, end, ann.color, ann.thickness * scale);
          break;
        case 'highlight':
          if (end) drawHighlight(ctx, start, end, ann.color);
          break;
        case 'text':
          if (ann.text) drawText(ctx, start, ann.text, ann.color, (ann.fontSize || 16) * scale);
          break;
        case 'blur':
          if (ann.points && ann.points.length > 0) {
            drawBlurPreview(ctx, ann.points.map(p => imageToScreen(p.x, p.y)), ann.thickness * scale);
          }
          break;
        case 'crop':
          if (end) drawCropOverlay(ctx, start, end, canvas.width, canvas.height);
          break;
      }

      ctx.restore();
    }
  }, [annotations, currentAnnotation, imageToScreen, scale]);

  // Redraw whenever annotations change
  useEffect(() => {
    drawAnnotations();
  }, [drawAnnotations]);

  // Handle mouse down
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!toolSettings.activeTool) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const imageCoords = screenToImage(screenX, screenY);

    // Check if click is within image bounds
    if (imageCoords.x < 0 || imageCoords.x > imageWidth || imageCoords.y < 0 || imageCoords.y > imageHeight) {
      return;
    }

    if (toolSettings.activeTool === 'text') {
      // Show text input
      setTextInput({
        isActive: true,
        x: screenX,
        y: screenY,
        text: '',
      });
      setTimeout(() => textInputRef.current?.focus(), 0);
      return;
    }

    setIsDrawing(true);

    const newAnnotation: Annotation = {
      id: generateAnnotationId(),
      type: toolSettings.activeTool,
      startX: imageCoords.x,
      startY: imageCoords.y,
      color: toolSettings.color,
      thickness: toolSettings.thickness,
      fontSize: toolSettings.fontSize,
      points: toolSettings.activeTool === 'blur' ? [{ x: imageCoords.x, y: imageCoords.y }] : undefined,
    };

    setCurrentAnnotation(newAnnotation);
  };

  // Handle mouse move
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !currentAnnotation) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const imageCoords = screenToImage(screenX, screenY);

    // Clamp to image bounds
    const clampedX = Math.max(0, Math.min(imageWidth, imageCoords.x));
    const clampedY = Math.max(0, Math.min(imageHeight, imageCoords.y));

    if (currentAnnotation.type === 'blur') {
      // Add point to blur path
      setCurrentAnnotation({
        ...currentAnnotation,
        points: [...(currentAnnotation.points || []), { x: clampedX, y: clampedY }],
      });
    } else {
      // Update end point
      setCurrentAnnotation({
        ...currentAnnotation,
        endX: clampedX,
        endY: clampedY,
      });
    }
  };

  // Handle mouse up
  const handleMouseUp = () => {
    if (!isDrawing || !currentAnnotation) return;

    setIsDrawing(false);

    // Check if annotation is valid (has some size)
    const isValid =
      currentAnnotation.type === 'blur'
        ? (currentAnnotation.points?.length || 0) > 2
        : currentAnnotation.endX !== undefined &&
          currentAnnotation.endY !== undefined &&
          (Math.abs(currentAnnotation.endX - currentAnnotation.startX) > 5 / scale ||
            Math.abs(currentAnnotation.endY - currentAnnotation.startY) > 5 / scale);

    if (isValid) {
      onAddAnnotation(currentAnnotation);
    }

    setCurrentAnnotation(null);
  };

  // Handle text input submit
  const handleTextSubmit = () => {
    if (textInput.text.trim()) {
      const imageCoords = screenToImage(textInput.x, textInput.y);
      onAddAnnotation({
        type: 'text',
        startX: imageCoords.x,
        startY: imageCoords.y,
        color: toolSettings.color,
        thickness: toolSettings.thickness,
        fontSize: toolSettings.fontSize,
        text: textInput.text.trim(),
      });
    }

    setTextInput({ isActive: false, x: 0, y: 0, text: '' });
  };

  // Handle text input key events
  const handleTextKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTextSubmit();
    } else if (e.key === 'Escape') {
      setTextInput({ isActive: false, x: 0, y: 0, text: '' });
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ left: offsetX, top: offsetY, width: scaledWidth, height: scaledHeight }}>
      <canvas
        ref={canvasRef}
        width={scaledWidth}
        height={scaledHeight}
        className={`absolute inset-0 ${toolSettings.activeTool ? 'pointer-events-auto' : ''}`}
        style={{ cursor: getCursorStyle() }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      {/* Text input overlay */}
      {textInput.isActive && (
        <input
          ref={textInputRef}
          type="text"
          value={textInput.text}
          onChange={(e) => setTextInput({ ...textInput, text: e.target.value })}
          onKeyDown={handleTextKeyDown}
          onBlur={handleTextSubmit}
          className="absolute pointer-events-auto bg-dark-800/90 border-2 border-primary-500 rounded px-2 py-1 text-white outline-none"
          style={{
            left: textInput.x,
            top: textInput.y,
            fontSize: toolSettings.fontSize * scale,
            color: toolSettings.color,
            minWidth: '100px',
          }}
          placeholder="Type text..."
        />
      )}
    </div>
  );
}

// Drawing helper functions

function drawArrow(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string, thickness: number): void {
  const headLength = Math.max(thickness * 4, 15);
  const angle = Math.atan2(end.y - start.y, end.x - start.x);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw line
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  // Draw arrowhead
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - headLength * Math.cos(angle - Math.PI / 6),
    end.y - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    end.x - headLength * Math.cos(angle + Math.PI / 6),
    end.y - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
}

function drawBox(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string, thickness: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  ctx.strokeRect(x, y, width, height);
}

function drawCircle(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string, thickness: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;

  const radiusX = Math.abs(end.x - start.x);
  const radiusY = Math.abs(end.y - start.y);

  ctx.beginPath();
  ctx.ellipse(start.x, start.y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLine(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string, thickness: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
}

function drawHighlight(ctx: CanvasRenderingContext2D, start: Point, end: Point, color: string): void {
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = color;

  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  ctx.fillRect(x, y, width, height);
}

function drawText(ctx: CanvasRenderingContext2D, start: Point, text: string, color: string, fontSize: number): void {
  ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';

  // Draw shadow for better visibility
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;

  ctx.fillText(text, start.x, start.y);
}

function drawBlurPreview(ctx: CanvasRenderingContext2D, points: Point[], thickness: number): void {
  if (points.length < 2) return;

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.6)';
  ctx.lineWidth = thickness * 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();

  // Draw dotted outline
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCropOverlay(ctx: CanvasRenderingContext2D, start: Point, end: Point, canvasWidth: number, canvasHeight: number): void {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  // Darken area outside crop region
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';

  // Top
  ctx.fillRect(0, 0, canvasWidth, y);
  // Bottom
  ctx.fillRect(0, y + height, canvasWidth, canvasHeight - y - height);
  // Left
  ctx.fillRect(0, y, x, height);
  // Right
  ctx.fillRect(x + width, y, canvasWidth - x - width, height);

  // Draw crop border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(x, y, width, height);
  ctx.setLineDash([]);

  // Draw corner handles
  const handleSize = 8;
  ctx.fillStyle = '#ffffff';
  const corners = [
    { x: x, y: y },
    { x: x + width, y: y },
    { x: x, y: y + height },
    { x: x + width, y: y + height },
  ];

  for (const corner of corners) {
    ctx.fillRect(corner.x - handleSize / 2, corner.y - handleSize / 2, handleSize, handleSize);
  }

  // Draw dimensions
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(width)} x ${Math.round(height)}`, x + width / 2, y - 10);
}

export default AnnotationCanvas;
