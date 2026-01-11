import { screen, desktopCapturer, BrowserWindow, Display } from 'electron';
import { CaptureResult, CaptureMode, CaptureRegion } from '../shared/types';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import Jimp from 'jimp';

// Capture the entire screen
export async function captureFullscreen(): Promise<CaptureResult> {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width, height },
  });

  if (sources.length === 0) {
    throw new Error('No screen source available');
  }

  const source = sources[0];
  const imageData = source.thumbnail.toDataURL();

  return {
    id: uuidv4(),
    imageData,
    timestamp: Date.now(),
    mode: 'fullscreen',
    width,
    height,
  };
}

// Capture a specific region
export async function captureRegion(region: CaptureRegion): Promise<CaptureResult> {
  // First capture full screen
  const fullCapture = await captureFullscreen();

  // Crop to region using Jimp
  const base64Data = fullCapture.imageData.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');

  const image = await Jimp.read(buffer);

  // Ensure region is within bounds
  const x = Math.max(0, Math.floor(region.x));
  const y = Math.max(0, Math.floor(region.y));
  const w = Math.min(region.width, image.getWidth() - x);
  const h = Math.min(region.height, image.getHeight() - y);

  image.crop(x, y, w, h);

  const croppedBuffer = await image.getBufferAsync(Jimp.MIME_PNG);
  const croppedBase64 = `data:image/png;base64,${croppedBuffer.toString('base64')}`;

  return {
    id: uuidv4(),
    imageData: croppedBase64,
    timestamp: Date.now(),
    mode: 'region',
    region: { x, y, width: w, height: h },
    width: w,
    height: h,
  };
}

// Capture a specific window
export async function captureWindow(windowId?: string): Promise<CaptureResult> {
  const sources = await desktopCapturer.getSources({
    types: ['window'],
    thumbnailSize: { width: 1920, height: 1080 },
  });

  if (sources.length === 0) {
    throw new Error('No window sources available');
  }

  let source = sources[0];
  if (windowId) {
    const found = sources.find(s => s.id === windowId);
    if (found) source = found;
  }

  const imageData = source.thumbnail.toDataURL();
  const { width, height } = source.thumbnail.getSize();

  return {
    id: uuidv4(),
    imageData,
    timestamp: Date.now(),
    mode: 'window',
    width,
    height,
  };
}

// Get list of available windows for selection
export async function getAvailableWindows(): Promise<Array<{ id: string; name: string; thumbnail: string }>> {
  const sources = await desktopCapturer.getSources({
    types: ['window'],
    thumbnailSize: { width: 200, height: 150 },
  });

  return sources.map(source => ({
    id: source.id,
    name: source.name,
    thumbnail: source.thumbnail.toDataURL(),
  }));
}

// Create thumbnail from full image
export async function createThumbnail(imageData: string, maxWidth = 200, maxHeight = 150): Promise<string> {
  const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');

  const image = await Jimp.read(buffer);
  image.scaleToFit(maxWidth, maxHeight);

  const thumbBuffer = await image.getBufferAsync(Jimp.MIME_PNG);
  return `data:image/png;base64,${thumbBuffer.toString('base64')}`;
}
