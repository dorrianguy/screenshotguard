/**
 * Window Manager - Central window state management
 * Separates window state from index.ts to avoid circular dependencies
 */

import { BrowserWindow } from 'electron';

let mainWindow: BrowserWindow | null = null;
let selectionWindow: BrowserWindow | null = null;

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

export function setMainWindow(win: BrowserWindow | null): void {
  mainWindow = win;
}

export function getSelectionWindow(): BrowserWindow | null {
  return selectionWindow;
}

export function setSelectionWindow(win: BrowserWindow | null): void {
  selectionWindow = win;
}
