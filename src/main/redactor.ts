import Jimp from 'jimp';
import { DetectionMatch } from '../shared/types';
import {
  RedactionStyle,
  RedactionType,
  PatternFill,
  BorderStyle,
  DEFAULT_REDACTION_STYLE,
  validateRedactionStyle,
} from '../shared/redactionConfig';

// Legacy RedactionOptions interface for backward compatibility
export interface RedactionOptions {
  style: 'blur' | 'pixelate' | 'solid';
  color?: string;
  intensity?: number;
}

// Convert legacy options to new RedactionStyle
function convertLegacyOptions(options: RedactionOptions): RedactionStyle {
  return {
    ...DEFAULT_REDACTION_STYLE,
    type: options.style as RedactionType,
    color: options.color || DEFAULT_REDACTION_STYLE.color,
    intensity: options.intensity ?? DEFAULT_REDACTION_STYLE.intensity,
  };
}

// Apply redaction to an image with full customization support
export async function applyRedaction(
  imageData: string,
  matches: DetectionMatch[],
  options: RedactionOptions | RedactionStyle
): Promise<string> {
  const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');

  const image = await Jimp.read(buffer);

  // Determine if using legacy or new style format
  const style: RedactionStyle = 'type' in options
    ? validateRedactionStyle(options as RedactionStyle)
    : convertLegacyOptions(options as RedactionOptions);

  // Filter to only redacted matches
  const toRedact = matches.filter(m => m.redacted);

  for (const match of toRedact) {
    const { x, y, width, height } = match.bounds;

    // Add padding
    const padding = 4;
    const rx = Math.max(0, x - padding);
    const ry = Math.max(0, y - padding);
    const rw = Math.min(width + padding * 2, image.getWidth() - rx);
    const rh = Math.min(height + padding * 2, image.getHeight() - ry);

    // Apply main redaction effect
    switch (style.type) {
      case 'blur':
        await applyBlur(image, rx, ry, rw, rh, style.intensity);
        break;
      case 'pixelate':
        await applyPixelate(image, rx, ry, rw, rh, style.intensity);
        break;
      case 'solid':
        await applySolid(image, rx, ry, rw, rh, style.color || '#000000');
        break;
      case 'pattern':
        await applyPattern(
          image,
          rx,
          ry,
          rw,
          rh,
          style.pattern || 'stripes',
          style.color || '#000000',
          style.patternColor || '#333333'
        );
        break;
    }

    // Apply border if specified
    if (style.border && style.border !== 'none') {
      await applyBorder(
        image,
        rx,
        ry,
        rw,
        rh,
        style.border,
        style.borderColor || '#ef4444',
        style.borderWidth || 2
      );
    }

    // Apply label if specified
    if (style.label && style.label.length > 0) {
      await applyLabel(
        image,
        rx,
        ry,
        rw,
        rh,
        style.label,
        style.labelColor || '#ffffff',
        style.labelFontSize || 12
      );
    }
  }

  const resultBuffer = await image.getBufferAsync(Jimp.MIME_PNG);
  return `data:image/png;base64,${resultBuffer.toString('base64')}`;
}

// Apply blur effect to a region
async function applyBlur(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  intensity: number
): Promise<void> {
  // Extract the region
  const region = image.clone().crop(x, y, width, height);

  // Apply blur (intensity 1-10 maps to blur radius 2-20)
  const blurRadius = Math.max(2, Math.min(20, intensity * 2));
  region.blur(blurRadius);

  // Paste back
  image.composite(region, x, y);
}

// Apply pixelation effect to a region
async function applyPixelate(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  intensity: number
): Promise<void> {
  // Extract the region
  const region = image.clone().crop(x, y, width, height);

  // Pixelate by scaling down then up (intensity 1-10 maps to 2-20 pixel size)
  const pixelSize = Math.max(2, Math.min(20, intensity * 2));

  const smallWidth = Math.max(1, Math.floor(width / pixelSize));
  const smallHeight = Math.max(1, Math.floor(height / pixelSize));

  region
    .resize(smallWidth, smallHeight, Jimp.RESIZE_NEAREST_NEIGHBOR)
    .resize(width, height, Jimp.RESIZE_NEAREST_NEIGHBOR);

  // Paste back
  image.composite(region, x, y);
}

// Apply solid color block to a region
async function applySolid(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string
): Promise<void> {
  const colorValue = parseColor(color);

  // Fill the region with solid color
  for (let py = y; py < y + height && py < image.getHeight(); py++) {
    for (let px = x; px < x + width && px < image.getWidth(); px++) {
      image.setPixelColor(colorValue, px, py);
    }
  }
}

// Apply pattern fill to a region
async function applyPattern(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  pattern: PatternFill,
  primaryColor: string,
  secondaryColor: string
): Promise<void> {
  const primary = parseColor(primaryColor);
  const secondary = parseColor(secondaryColor);

  for (let py = 0; py < height && (y + py) < image.getHeight(); py++) {
    for (let px = 0; px < width && (x + px) < image.getWidth(); px++) {
      const absX = x + px;
      const absY = y + py;
      let color: number;

      switch (pattern) {
        case 'stripes':
          // Diagonal stripes
          color = ((px + py) % 20) < 10 ? primary : secondary;
          break;
        case 'dots':
          // Dot pattern
          const dotX = px % 12;
          const dotY = py % 12;
          const distFromCenter = Math.sqrt(Math.pow(dotX - 6, 2) + Math.pow(dotY - 6, 2));
          color = distFromCenter < 2.4 ? secondary : primary;
          break;
        case 'crosshatch':
          // Crosshatch pattern
          const onDiag1 = ((px + py) % 16) < 2;
          const onDiag2 = ((px - py + 100) % 16) < 2;
          color = (onDiag1 || onDiag2) ? secondary : primary;
          break;
        default:
          color = primary;
      }

      image.setPixelColor(color, absX, absY);
    }
  }
}

// Apply border to a region
async function applyBorder(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  borderStyle: BorderStyle,
  borderColor: string,
  borderWidth: number
): Promise<void> {
  const color = parseColor(borderColor);
  const dashLength = 6;

  // Helper to check if a pixel should be drawn for dashed border
  const shouldDrawDash = (pos: number): boolean => {
    if (borderStyle === 'solid') return true;
    return (Math.floor(pos / dashLength) % 2) === 0;
  };

  // Draw top and bottom borders
  for (let px = x; px < x + width && px < image.getWidth(); px++) {
    const dashPos = px - x;
    if (shouldDrawDash(dashPos)) {
      for (let bw = 0; bw < borderWidth; bw++) {
        // Top border
        if (y + bw >= 0 && y + bw < image.getHeight()) {
          image.setPixelColor(color, px, y + bw);
        }
        // Bottom border
        if (y + height - 1 - bw >= 0 && y + height - 1 - bw < image.getHeight()) {
          image.setPixelColor(color, px, y + height - 1 - bw);
        }
      }
    }
  }

  // Draw left and right borders
  for (let py = y; py < y + height && py < image.getHeight(); py++) {
    const dashPos = py - y;
    if (shouldDrawDash(dashPos)) {
      for (let bw = 0; bw < borderWidth; bw++) {
        // Left border
        if (x + bw >= 0 && x + bw < image.getWidth()) {
          image.setPixelColor(color, x + bw, py);
        }
        // Right border
        if (x + width - 1 - bw >= 0 && x + width - 1 - bw < image.getWidth()) {
          image.setPixelColor(color, x + width - 1 - bw, py);
        }
      }
    }
  }
}

// Apply text label to a region (simplified - draws centered text-like pattern)
async function applyLabel(
  image: Jimp,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  labelColor: string,
  fontSize: number
): Promise<void> {
  // For now, we'll load a built-in Jimp font
  // Jimp doesn't support custom fonts well, so we use the built-in ones
  try {
    // Choose font size based on fontSize parameter
    let fontPath: string;
    if (fontSize <= 10) {
      fontPath = Jimp.FONT_SANS_8_WHITE;
    } else if (fontSize <= 14) {
      fontPath = Jimp.FONT_SANS_16_WHITE;
    } else if (fontSize <= 18) {
      fontPath = Jimp.FONT_SANS_16_WHITE;
    } else if (fontSize <= 24) {
      fontPath = Jimp.FONT_SANS_32_WHITE;
    } else {
      fontPath = Jimp.FONT_SANS_64_WHITE;
    }

    const font = await Jimp.loadFont(fontPath);

    // Calculate text dimensions (approximate)
    const textWidth = Jimp.measureText(font, label);
    const textHeight = Jimp.measureTextHeight(font, label, width);

    // Center the text in the region
    const textX = x + Math.max(0, (width - textWidth) / 2);
    const textY = y + Math.max(0, (height - textHeight) / 2);

    // Print the label
    image.print(font, textX, textY, {
      text: label,
      alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER,
      alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE,
    }, width, height);

    // If label color is not white, we need to colorize the text
    // This is a limitation of Jimp's font system
    if (labelColor.toLowerCase() !== '#ffffff' && labelColor.toLowerCase() !== 'white') {
      const { r, g, b } = hexToRgb(labelColor);
      // Apply color tint to the label area (simplified approach)
      // For proper colored text, a more sophisticated solution would be needed
    }
  } catch (error) {
    // Silently fail if font loading fails - redaction still applies
    console.error('Failed to apply label:', error);
  }
}

// Parse hex color to Jimp integer
function parseColor(color: string): number {
  const hex = color.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16) || 0;
  const g = parseInt(hex.substring(2, 4), 16) || 0;
  const b = parseInt(hex.substring(4, 6), 16) || 0;
  return Jimp.rgbaToInt(r, g, b, 255);
}

// Parse hex color to RGB object
function hexToRgb(color: string): { r: number; g: number; b: number } {
  const hex = color.replace('#', '');
  return {
    r: parseInt(hex.substring(0, 2), 16) || 0,
    g: parseInt(hex.substring(2, 4), 16) || 0,
    b: parseInt(hex.substring(4, 6), 16) || 0,
  };
}

// Preview redaction without modifying original
export async function previewRedaction(
  imageData: string,
  matches: DetectionMatch[],
  options: RedactionOptions | RedactionStyle
): Promise<string> {
  return applyRedaction(imageData, matches, options);
}

// Generate redaction overlay data for frontend rendering
export function generateRedactionOverlay(
  matches: DetectionMatch[],
  imageWidth: number,
  imageHeight: number
): Array<{
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  redacted: boolean;
  confidence: number;
}> {
  return matches.map(match => ({
    id: match.id,
    type: match.type,
    x: match.bounds.x,
    y: match.bounds.y,
    width: match.bounds.width,
    height: match.bounds.height,
    xPercent: (match.bounds.x / imageWidth) * 100,
    yPercent: (match.bounds.y / imageHeight) * 100,
    widthPercent: (match.bounds.width / imageWidth) * 100,
    heightPercent: (match.bounds.height / imageHeight) * 100,
    redacted: match.redacted,
    confidence: match.confidence,
  }));
}
