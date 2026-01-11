// Redaction customization types and defaults

export type RedactionType = 'blur' | 'pixelate' | 'solid' | 'pattern';

export type PatternFill = 'stripes' | 'dots' | 'crosshatch';

export type BorderStyle = 'none' | 'solid' | 'dashed';

export interface RedactionStyle {
  type: RedactionType;
  intensity: number; // 1-10 for blur/pixelate, unused for solid/pattern
  color?: string; // Primary color for solid/pattern
  pattern?: PatternFill; // Pattern type when type is 'pattern'
  patternColor?: string; // Secondary color for pattern
  border?: BorderStyle;
  borderColor?: string;
  borderWidth?: number; // 1-5
  label?: string; // Text label like "[REDACTED]", "[API KEY]", etc.
  labelColor?: string;
  labelFontSize?: number; // 8-24
}

// Preset color palette for quick selection
export const PRESET_COLORS = [
  '#000000', // Black
  '#1a1a1a', // Dark Gray
  '#374151', // Gray
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#3b82f6', // Blue
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#ffffff', // White
  '#0ea5e9', // Sky Blue
];

// Preset label options
export const PRESET_LABELS = [
  '',
  '[REDACTED]',
  '[API KEY]',
  '[SECRET]',
  '[CONFIDENTIAL]',
  '[HIDDEN]',
  '[SENSITIVE]',
  '[PASSWORD]',
  '[TOKEN]',
  '[PRIVATE]',
];

// Default redaction style
export const DEFAULT_REDACTION_STYLE: RedactionStyle = {
  type: 'blur',
  intensity: 5,
  color: '#000000',
  pattern: 'stripes',
  patternColor: '#333333',
  border: 'none',
  borderColor: '#ef4444',
  borderWidth: 2,
  label: '',
  labelColor: '#ffffff',
  labelFontSize: 12,
};

// Helper to validate and clamp values
export function validateRedactionStyle(style: Partial<RedactionStyle>): RedactionStyle {
  return {
    type: style.type || DEFAULT_REDACTION_STYLE.type,
    intensity: Math.max(1, Math.min(10, style.intensity ?? DEFAULT_REDACTION_STYLE.intensity)),
    color: style.color || DEFAULT_REDACTION_STYLE.color,
    pattern: style.pattern || DEFAULT_REDACTION_STYLE.pattern,
    patternColor: style.patternColor || DEFAULT_REDACTION_STYLE.patternColor,
    border: style.border || DEFAULT_REDACTION_STYLE.border,
    borderColor: style.borderColor || DEFAULT_REDACTION_STYLE.borderColor,
    borderWidth: Math.max(1, Math.min(5, style.borderWidth ?? DEFAULT_REDACTION_STYLE.borderWidth ?? 2)),
    label: style.label ?? DEFAULT_REDACTION_STYLE.label,
    labelColor: style.labelColor || DEFAULT_REDACTION_STYLE.labelColor,
    labelFontSize: Math.max(8, Math.min(24, style.labelFontSize ?? DEFAULT_REDACTION_STYLE.labelFontSize ?? 12)),
  };
}
