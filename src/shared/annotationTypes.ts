// Annotation types for screenshot markup tools

export type AnnotationType =
  | 'arrow'
  | 'box'
  | 'circle'
  | 'text'
  | 'line'
  | 'highlight'
  | 'blur'
  | 'crop';

export interface Point {
  x: number;
  y: number;
}

export interface Annotation {
  id: string;
  type: AnnotationType;
  startX: number;
  startY: number;
  endX?: number;
  endY?: number;
  color: string;
  thickness: number;
  text?: string;
  fontSize?: number;
  // For blur tool - stores brush stroke points
  points?: Point[];
}

export interface AnnotationState {
  annotations: Annotation[];
  historyIndex: number;
  history: Annotation[][];
}

export interface AnnotationToolSettings {
  activeTool: AnnotationType | null;
  color: string;
  thickness: number;
  fontSize: number;
}

export const DEFAULT_ANNOTATION_SETTINGS: AnnotationToolSettings = {
  activeTool: null,
  color: '#ef4444', // Red
  thickness: 3,
  fontSize: 16,
};

export const ANNOTATION_COLORS = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#0ea5e9', // Blue
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#ffffff', // White
  '#000000', // Black
];

export const THICKNESS_OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10];

export const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48];

// Generate unique annotation ID
export function generateAnnotationId(): string {
  return `ann_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
