import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom/client';

interface SelectionBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

function SelectionOverlay() {
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState<SelectionBox | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.electronAPI.completeSelection(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsSelecting(true);
    setSelection({
      startX: e.clientX,
      startY: e.clientY,
      endX: e.clientX,
      endY: e.clientY,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSelecting || !selection) return;

    setSelection({
      ...selection,
      endX: e.clientX,
      endY: e.clientY,
    });
  };

  const handleMouseUp = () => {
    if (!selection) return;

    setIsSelecting(false);

    const x = Math.min(selection.startX, selection.endX);
    const y = Math.min(selection.startY, selection.endY);
    const width = Math.abs(selection.endX - selection.startX);
    const height = Math.abs(selection.endY - selection.startY);

    // Only capture if selection is meaningful
    if (width > 10 && height > 10) {
      window.electronAPI.completeSelection({ x, y, width, height });
    } else {
      window.electronAPI.completeSelection(null);
    }
  };

  const getSelectionStyle = () => {
    if (!selection) return {};

    const x = Math.min(selection.startX, selection.endX);
    const y = Math.min(selection.startY, selection.endY);
    const width = Math.abs(selection.endX - selection.startX);
    const height = Math.abs(selection.endY - selection.startY);

    return {
      left: x,
      top: y,
      width,
      height,
    };
  };

  return (
    <div
      ref={overlayRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        cursor: 'crosshair',
        zIndex: 9999,
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Instructions */}
      <div
        style={{
          position: 'fixed',
          top: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: '12px 24px',
          borderRadius: 8,
          fontSize: 14,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          pointerEvents: 'none',
        }}
      >
        Click and drag to select a region. Press ESC to cancel.
      </div>

      {/* Selection box */}
      {selection && (
        <div
          style={{
            position: 'fixed',
            border: '2px solid #0ea5e9',
            backgroundColor: 'rgba(14, 165, 233, 0.1)',
            pointerEvents: 'none',
            ...getSelectionStyle(),
          }}
        >
          {/* Size indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: -30,
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(0, 0, 0, 0.8)',
              color: 'white',
              padding: '4px 8px',
              borderRadius: 4,
              fontSize: 12,
              fontFamily: 'monospace',
              whiteSpace: 'nowrap',
            }}
          >
            {Math.abs(selection.endX - selection.startX)} × {Math.abs(selection.endY - selection.startY)}
          </div>
        </div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SelectionOverlay />
  </React.StrictMode>
);
