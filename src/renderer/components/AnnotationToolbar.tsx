import React, { useState } from 'react';
import {
  AnnotationType,
  AnnotationToolSettings,
  ANNOTATION_COLORS,
  THICKNESS_OPTIONS,
  FONT_SIZE_OPTIONS,
} from '../../shared/annotationTypes';

interface AnnotationToolbarProps {
  settings: AnnotationToolSettings;
  onSettingsChange: (settings: Partial<AnnotationToolSettings>) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onFlatten: () => void;
  canUndo: boolean;
  canRedo: boolean;
  hasAnnotations: boolean;
}

interface ToolButtonProps {
  tool: AnnotationType;
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
}

function ToolButton({ tool, label, icon, isActive, onClick }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center w-10 h-10 rounded-lg transition-all
        ${isActive
          ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
          : 'bg-dark-800 text-dark-300 hover:bg-dark-700 hover:text-dark-200'
        }
      `}
      title={label}
    >
      {icon}
    </button>
  );
}

function AnnotationToolbar({
  settings,
  onSettingsChange,
  onUndo,
  onRedo,
  onClear,
  onFlatten,
  canUndo,
  canRedo,
  hasAnnotations,
}: AnnotationToolbarProps) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showThicknessPicker, setShowThicknessPicker] = useState(false);
  const [showFontSizePicker, setShowFontSizePicker] = useState(false);

  const handleToolSelect = (tool: AnnotationType) => {
    if (settings.activeTool === tool) {
      onSettingsChange({ activeTool: null });
    } else {
      onSettingsChange({ activeTool: tool });
    }
  };

  const tools: { type: AnnotationType; label: string; icon: React.ReactNode }[] = [
    {
      type: 'arrow',
      label: 'Arrow (A)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M17 7H7M17 7V17" />
        </svg>
      ),
    },
    {
      type: 'box',
      label: 'Rectangle (R)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
        </svg>
      ),
    },
    {
      type: 'circle',
      label: 'Circle/Ellipse (C)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="9" />
        </svg>
      ),
    },
    {
      type: 'line',
      label: 'Line (L)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <line x1="5" y1="19" x2="19" y2="5" />
        </svg>
      ),
    },
    {
      type: 'text',
      label: 'Text (T)',
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M5 5V7H10V19H12V7H17V5H5Z" />
        </svg>
      ),
    },
    {
      type: 'highlight',
      label: 'Highlight (H)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <rect x="4" y="8" width="16" height="8" fill="currentColor" fillOpacity="0.3" />
          <rect x="4" y="8" width="16" height="8" />
        </svg>
      ),
    },
    {
      type: 'blur',
      label: 'Blur Brush (B)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="6" strokeDasharray="2 2" />
          <circle cx="12" cy="12" r="9" strokeDasharray="1 3" />
        </svg>
      ),
    },
    {
      type: 'crop',
      label: 'Crop (X)',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M6 2V6M6 6H2M6 6V18H18V6M22 6H18M18 6V2M18 22V18M6 18H2M22 18H18" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-dark-900 border-b border-dark-800">
      {/* Tool buttons */}
      <div className="flex items-center gap-1 pr-3 border-r border-dark-700">
        {tools.map((tool) => (
          <ToolButton
            key={tool.type}
            tool={tool.type}
            label={tool.label}
            icon={tool.icon}
            isActive={settings.activeTool === tool.type}
            onClick={() => handleToolSelect(tool.type)}
          />
        ))}
      </div>

      {/* Color picker */}
      <div className="relative">
        <button
          onClick={() => {
            setShowColorPicker(!showColorPicker);
            setShowThicknessPicker(false);
            setShowFontSizePicker(false);
          }}
          className="flex items-center gap-2 px-3 py-2 bg-dark-800 hover:bg-dark-700 rounded-lg transition-colors"
          title="Color"
        >
          <div
            className="w-5 h-5 rounded border-2 border-dark-600"
            style={{ backgroundColor: settings.color }}
          />
          <svg className="w-3 h-3 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showColorPicker && (
          <div className="absolute top-full left-0 mt-2 p-2 bg-dark-800 border border-dark-700 rounded-lg shadow-xl z-50">
            <div className="grid grid-cols-3 gap-1">
              {ANNOTATION_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    onSettingsChange({ color });
                    setShowColorPicker(false);
                  }}
                  className={`
                    w-8 h-8 rounded border-2 transition-transform hover:scale-110
                    ${settings.color === color ? 'border-primary-500 ring-2 ring-primary-500/50' : 'border-dark-600'}
                  `}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Thickness picker */}
      <div className="relative">
        <button
          onClick={() => {
            setShowThicknessPicker(!showThicknessPicker);
            setShowColorPicker(false);
            setShowFontSizePicker(false);
          }}
          className="flex items-center gap-2 px-3 py-2 bg-dark-800 hover:bg-dark-700 rounded-lg transition-colors"
          title="Line Thickness"
        >
          <div className="w-5 h-5 flex items-center justify-center">
            <div
              className="rounded-full bg-dark-300"
              style={{
                width: Math.min(settings.thickness * 2, 16),
                height: Math.min(settings.thickness * 2, 16),
              }}
            />
          </div>
          <span className="text-sm text-dark-300">{settings.thickness}px</span>
          <svg className="w-3 h-3 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showThicknessPicker && (
          <div className="absolute top-full left-0 mt-2 p-2 bg-dark-800 border border-dark-700 rounded-lg shadow-xl z-50 min-w-[120px]">
            {THICKNESS_OPTIONS.map((thickness) => (
              <button
                key={thickness}
                onClick={() => {
                  onSettingsChange({ thickness });
                  setShowThicknessPicker(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors
                  ${settings.thickness === thickness ? 'bg-primary-500/20 text-primary-400' : 'hover:bg-dark-700 text-dark-300'}
                `}
              >
                <div
                  className="rounded-full bg-current"
                  style={{ width: thickness * 2, height: thickness * 2 }}
                />
                <span className="text-sm">{thickness}px</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Font size picker (only show when text tool is active) */}
      {settings.activeTool === 'text' && (
        <div className="relative">
          <button
            onClick={() => {
              setShowFontSizePicker(!showFontSizePicker);
              setShowColorPicker(false);
              setShowThicknessPicker(false);
            }}
            className="flex items-center gap-2 px-3 py-2 bg-dark-800 hover:bg-dark-700 rounded-lg transition-colors"
            title="Font Size"
          >
            <svg className="w-4 h-4 text-dark-300" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 4V6H14V18H16V6H21V4H9Z" />
              <path d="M3 12V14H6V20H8V14H11V12H3Z" />
            </svg>
            <span className="text-sm text-dark-300">{settings.fontSize}px</span>
            <svg className="w-3 h-3 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showFontSizePicker && (
            <div className="absolute top-full left-0 mt-2 p-2 bg-dark-800 border border-dark-700 rounded-lg shadow-xl z-50 min-w-[100px] max-h-48 overflow-y-auto">
              {FONT_SIZE_OPTIONS.map((fontSize) => (
                <button
                  key={fontSize}
                  onClick={() => {
                    onSettingsChange({ fontSize });
                    setShowFontSizePicker(false);
                  }}
                  className={`
                    w-full flex items-center px-3 py-2 rounded-md transition-colors
                    ${settings.fontSize === fontSize ? 'bg-primary-500/20 text-primary-400' : 'hover:bg-dark-700 text-dark-300'}
                  `}
                >
                  <span className="text-sm">{fontSize}px</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Undo/Redo */}
      <div className="flex items-center gap-1 pl-3 border-l border-dark-700">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`
            flex items-center justify-center w-9 h-9 rounded-lg transition-colors
            ${canUndo
              ? 'bg-dark-800 text-dark-300 hover:bg-dark-700 hover:text-dark-200'
              : 'bg-dark-800/50 text-dark-600 cursor-not-allowed'
            }
          `}
          title="Undo (Ctrl+Z)"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
        </button>

        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`
            flex items-center justify-center w-9 h-9 rounded-lg transition-colors
            ${canRedo
              ? 'bg-dark-800 text-dark-300 hover:bg-dark-700 hover:text-dark-200'
              : 'bg-dark-800/50 text-dark-600 cursor-not-allowed'
            }
          `}
          title="Redo (Ctrl+Y)"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
          </svg>
        </button>
      </div>

      {/* Clear & Flatten */}
      <div className="flex items-center gap-1 pl-3 border-l border-dark-700">
        <button
          onClick={onClear}
          disabled={!hasAnnotations}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors
            ${hasAnnotations
              ? 'bg-dark-800 text-dark-300 hover:bg-dark-700 hover:text-dark-200'
              : 'bg-dark-800/50 text-dark-600 cursor-not-allowed'
            }
          `}
          title="Clear All Annotations"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Clear
        </button>

        <button
          onClick={onFlatten}
          disabled={!hasAnnotations}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors
            ${hasAnnotations
              ? 'bg-primary-500/20 text-primary-400 hover:bg-primary-500/30'
              : 'bg-dark-800/50 text-dark-600 cursor-not-allowed'
            }
          `}
          title="Flatten Annotations Into Image"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
          </svg>
          Flatten
        </button>
      </div>
    </div>
  );
}

export default AnnotationToolbar;
