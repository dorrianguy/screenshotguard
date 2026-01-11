import React, { useState, useCallback, useMemo } from 'react';
import {
  RedactionStyle,
  RedactionType,
  PatternFill,
  BorderStyle,
  PRESET_COLORS,
  PRESET_LABELS,
  DEFAULT_REDACTION_STYLE,
} from '../../shared/redactionConfig';

interface RedactionCustomizerProps {
  style: RedactionStyle;
  onChange: (style: RedactionStyle) => void;
}

// Color picker with preset palette
function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const [showCustom, setShowCustom] = useState(false);

  return (
    <div className="space-y-2">
      <label className="text-xs text-dark-400 block">{label}</label>
      <div className="flex flex-wrap gap-1.5">
        {PRESET_COLORS.map((color) => (
          <button
            key={color}
            onClick={() => onChange(color)}
            className={`w-6 h-6 rounded border-2 transition-transform hover:scale-110 ${
              value === color ? 'border-primary-500 ring-2 ring-primary-500/30' : 'border-dark-600'
            }`}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
        <button
          onClick={() => setShowCustom(!showCustom)}
          className={`w-6 h-6 rounded border-2 border-dark-600 flex items-center justify-center text-xs text-dark-400 hover:border-dark-500 transition-colors ${
            showCustom ? 'bg-dark-700' : 'bg-dark-800'
          }`}
          title="Custom color"
        >
          +
        </button>
      </div>
      {showCustom && (
        <div className="flex items-center gap-2 mt-2">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
          />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="#000000"
            className="flex-1 px-2 py-1 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300"
          />
        </div>
      )}
    </div>
  );
}

// Slider control
function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between">
        <label className="text-xs text-dark-400">{label}</label>
        <span className="text-xs text-dark-300 font-mono">
          {value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-dark-700 rounded-lg appearance-none cursor-pointer slider-thumb"
      />
    </div>
  );
}

// Live preview panel
function LivePreview({ style }: { style: RedactionStyle }) {
  const previewStyle = useMemo(() => {
    const baseStyle: React.CSSProperties = {
      width: '100%',
      height: '80px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: '6px',
      position: 'relative',
      overflow: 'hidden',
    };

    // Border
    if (style.border !== 'none') {
      baseStyle.border = `${style.borderWidth}px ${style.border} ${style.borderColor}`;
    }

    return baseStyle;
  }, [style.border, style.borderWidth, style.borderColor]);

  const contentStyle = useMemo((): React.CSSProperties => {
    switch (style.type) {
      case 'blur':
        return {
          width: '100%',
          height: '100%',
          background: `linear-gradient(135deg, #667eea 0%, #764ba2 100%)`,
          filter: `blur(${style.intensity * 2}px)`,
          position: 'absolute',
          top: 0,
          left: 0,
        };
      case 'pixelate':
        // Simulate pixelation with a grid pattern
        const pixelSize = style.intensity * 4;
        return {
          width: '100%',
          height: '100%',
          background: `
            repeating-linear-gradient(
              0deg,
              ${style.color || '#000'}22 0px,
              ${style.color || '#000'}22 ${pixelSize}px,
              ${style.color || '#000'}44 ${pixelSize}px,
              ${style.color || '#000'}44 ${pixelSize * 2}px
            ),
            repeating-linear-gradient(
              90deg,
              ${style.color || '#000'}22 0px,
              ${style.color || '#000'}22 ${pixelSize}px,
              ${style.color || '#000'}44 ${pixelSize}px,
              ${style.color || '#000'}44 ${pixelSize * 2}px
            )
          `,
          position: 'absolute',
          top: 0,
          left: 0,
        };
      case 'solid':
        return {
          width: '100%',
          height: '100%',
          backgroundColor: style.color,
          position: 'absolute',
          top: 0,
          left: 0,
        };
      case 'pattern':
        return getPatternStyle(style);
      default:
        return {};
    }
  }, [style]);

  const labelStyle = useMemo((): React.CSSProperties => {
    if (!style.label) return { display: 'none' };
    return {
      position: 'relative',
      zIndex: 10,
      color: style.labelColor,
      fontSize: `${style.labelFontSize}px`,
      fontWeight: 600,
      textShadow: '0 1px 2px rgba(0,0,0,0.5)',
      letterSpacing: '0.05em',
    };
  }, [style.label, style.labelColor, style.labelFontSize]);

  return (
    <div className="space-y-2">
      <label className="text-xs text-dark-400 block">Live Preview</label>
      <div
        className="bg-dark-900 rounded-lg p-3"
        style={{ background: 'repeating-conic-gradient(#1a1a2e 0% 25%, #16161a 0% 50%) 50% / 20px 20px' }}
      >
        <div style={previewStyle}>
          <div style={contentStyle} />
          <span style={labelStyle}>{style.label}</span>
        </div>
      </div>
      <p className="text-xs text-dark-500 italic">
        Preview shows approximate appearance. Actual redaction may vary.
      </p>
    </div>
  );
}

// Get pattern background style
function getPatternStyle(style: RedactionStyle): React.CSSProperties {
  const base: React.CSSProperties = {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
  };

  switch (style.pattern) {
    case 'stripes':
      return {
        ...base,
        background: `repeating-linear-gradient(
          45deg,
          ${style.color} 0px,
          ${style.color} 10px,
          ${style.patternColor} 10px,
          ${style.patternColor} 20px
        )`,
      };
    case 'dots':
      return {
        ...base,
        backgroundColor: style.color,
        backgroundImage: `radial-gradient(${style.patternColor} 20%, transparent 20%)`,
        backgroundSize: '12px 12px',
      };
    case 'crosshatch':
      return {
        ...base,
        backgroundColor: style.color,
        backgroundImage: `
          linear-gradient(45deg, ${style.patternColor} 25%, transparent 25%),
          linear-gradient(-45deg, ${style.patternColor} 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, ${style.patternColor} 75%),
          linear-gradient(-45deg, transparent 75%, ${style.patternColor} 75%)
        `,
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
      };
    default:
      return base;
  }
}

export default function RedactionCustomizer({ style, onChange }: RedactionCustomizerProps) {
  const [activeTab, setActiveTab] = useState<'style' | 'appearance' | 'label'>('style');

  const updateStyle = useCallback(
    (updates: Partial<RedactionStyle>) => {
      onChange({ ...style, ...updates });
    },
    [style, onChange]
  );

  const resetToDefault = useCallback(() => {
    onChange(DEFAULT_REDACTION_STYLE);
  }, [onChange]);

  const tabs = [
    { id: 'style' as const, label: 'Style' },
    { id: 'appearance' as const, label: 'Appearance' },
    { id: 'label' as const, label: 'Label' },
  ];

  return (
    <div className="bg-dark-850 rounded-xl border border-dark-700 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-dark-700 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-dark-200">Redaction Customization</h3>
        <button
          onClick={resetToDefault}
          className="text-xs text-dark-500 hover:text-dark-300 transition-colors"
        >
          Reset to Default
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-dark-700">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'text-primary-400 border-b-2 border-primary-500 bg-dark-800/50'
                : 'text-dark-400 hover:text-dark-200 hover:bg-dark-800/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {activeTab === 'style' && (
          <>
            {/* Redaction Type */}
            <div className="space-y-2">
              <label className="text-xs text-dark-400 block">Redaction Type</label>
              <div className="grid grid-cols-4 gap-2">
                {(['blur', 'pixelate', 'solid', 'pattern'] as RedactionType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => updateStyle({ type })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      style.type === type
                        ? 'bg-primary-500 text-white ring-2 ring-primary-500/30'
                        : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                    }`}
                  >
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Intensity slider for blur/pixelate */}
            {(style.type === 'blur' || style.type === 'pixelate') && (
              <Slider
                label={style.type === 'blur' ? 'Blur Intensity' : 'Pixel Size'}
                value={style.intensity}
                min={1}
                max={10}
                onChange={(intensity) => updateStyle({ intensity })}
              />
            )}

            {/* Pattern type for pattern mode */}
            {style.type === 'pattern' && (
              <div className="space-y-2">
                <label className="text-xs text-dark-400 block">Pattern Fill</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['stripes', 'dots', 'crosshatch'] as PatternFill[]).map((pattern) => (
                    <button
                      key={pattern}
                      onClick={() => updateStyle({ pattern })}
                      className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                        style.pattern === pattern
                          ? 'bg-primary-500 text-white ring-2 ring-primary-500/30'
                          : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                      }`}
                    >
                      {pattern.charAt(0).toUpperCase() + pattern.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Color pickers */}
            {(style.type === 'solid' || style.type === 'pattern') && (
              <ColorPicker
                label="Primary Color"
                value={style.color || '#000000'}
                onChange={(color) => updateStyle({ color })}
              />
            )}

            {style.type === 'pattern' && (
              <ColorPicker
                label="Secondary Color"
                value={style.patternColor || '#333333'}
                onChange={(patternColor) => updateStyle({ patternColor })}
              />
            )}
          </>
        )}

        {activeTab === 'appearance' && (
          <>
            {/* Border style */}
            <div className="space-y-2">
              <label className="text-xs text-dark-400 block">Border Style</label>
              <div className="grid grid-cols-3 gap-2">
                {(['none', 'solid', 'dashed'] as BorderStyle[]).map((border) => (
                  <button
                    key={border}
                    onClick={() => updateStyle({ border })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      style.border === border
                        ? 'bg-primary-500 text-white ring-2 ring-primary-500/30'
                        : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                    }`}
                  >
                    {border.charAt(0).toUpperCase() + border.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {style.border !== 'none' && (
              <>
                <ColorPicker
                  label="Border Color"
                  value={style.borderColor || '#ef4444'}
                  onChange={(borderColor) => updateStyle({ borderColor })}
                />
                <Slider
                  label="Border Width"
                  value={style.borderWidth || 2}
                  min={1}
                  max={5}
                  unit="px"
                  onChange={(borderWidth) => updateStyle({ borderWidth })}
                />
              </>
            )}
          </>
        )}

        {activeTab === 'label' && (
          <>
            {/* Label presets */}
            <div className="space-y-2">
              <label className="text-xs text-dark-400 block">Label Text</label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_LABELS.map((preset) => (
                  <button
                    key={preset}
                    onClick={() => updateStyle({ label: preset })}
                    className={`px-2 py-1 rounded text-xs transition-all ${
                      style.label === preset
                        ? 'bg-primary-500 text-white'
                        : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                    }`}
                  >
                    {preset || '(none)'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={style.label || ''}
                onChange={(e) => updateStyle({ label: e.target.value })}
                placeholder="Custom label..."
                className="w-full mt-2 px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-300 placeholder:text-dark-500"
              />
            </div>

            {style.label && (
              <>
                <ColorPicker
                  label="Label Color"
                  value={style.labelColor || '#ffffff'}
                  onChange={(labelColor) => updateStyle({ labelColor })}
                />
                <Slider
                  label="Font Size"
                  value={style.labelFontSize || 12}
                  min={8}
                  max={24}
                  unit="px"
                  onChange={(labelFontSize) => updateStyle({ labelFontSize })}
                />
              </>
            )}
          </>
        )}

        {/* Live Preview - always visible */}
        <div className="pt-4 border-t border-dark-700">
          <LivePreview style={style} />
        </div>
      </div>
    </div>
  );
}
