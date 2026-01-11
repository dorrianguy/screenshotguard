/**
 * Context Builder for AI Assistant
 *
 * Builds context about the current application state to help the AI
 * provide more relevant and helpful responses.
 */

import { AIContext } from '../../shared/aiTypes';
import { getSettings, getPatterns } from '../store';

// Track recent actions for context
const recentActions: string[] = [];
const MAX_RECENT_ACTIONS = 10;

/**
 * Record a user action for context
 */
export function recordAction(action: string): void {
  recentActions.unshift(action);
  if (recentActions.length > MAX_RECENT_ACTIONS) {
    recentActions.pop();
  }
}

/**
 * Clear action history
 */
export function clearActionHistory(): void {
  recentActions.length = 0;
}

/**
 * Get currently enabled pattern names
 */
function getEnabledPatternNames(): string[] {
  try {
    const patterns = getPatterns();
    return patterns
      .filter((p) => p.enabled)
      .map((p) => p.name)
      .slice(0, 10); // Limit to avoid overly long context
  } catch {
    return [];
  }
}

/**
 * Get current settings summary for context
 */
function getSettingsSummary(): { redactionStyle: string; sensitivityLevel: string } {
  try {
    const settings = getSettings();
    return {
      redactionStyle: settings.redactionStyle,
      sensitivityLevel: settings.sensitivityLevel,
    };
  } catch {
    return {
      redactionStyle: 'blur',
      sensitivityLevel: 'medium',
    };
  }
}

/**
 * Build current context for AI queries
 */
export function buildContext(currentView: string): AIContext {
  return {
    currentView,
    recentActions: [...recentActions],
    detectedPatterns: getEnabledPatternNames(),
    settings: getSettingsSummary(),
  };
}

/**
 * Generate a focused prompt for Ollama based on context
 */
export function generateSystemPrompt(context: AIContext): string {
  const lines = [
    'You are a helpful assistant for ScreenshotGuard, a desktop app that captures screenshots and automatically detects/redacts sensitive information like API keys, passwords, and personal data.',
    '',
    'Current context:',
    `- User is viewing: ${context.currentView}`,
  ];

  if (context.recentActions.length > 0) {
    lines.push(`- Recent actions: ${context.recentActions.slice(0, 5).join(', ')}`);
  }

  if (context.detectedPatterns.length > 0) {
    lines.push(`- Enabled detection patterns: ${context.detectedPatterns.join(', ')}`);
  }

  if (context.settings) {
    lines.push(`- Current redaction style: ${context.settings.redactionStyle}`);
    lines.push(`- Sensitivity level: ${context.settings.sensitivityLevel}`);
  }

  lines.push('');
  lines.push('Guidelines:');
  lines.push('- Be concise and helpful');
  lines.push('- Focus on ScreenshotGuard features');
  lines.push('- Suggest relevant actions when appropriate');
  lines.push('- All processing is 100% local - emphasize privacy when relevant');
  lines.push('- Use markdown formatting for readability');
  lines.push('');
  lines.push('Answer the user\'s question about using ScreenshotGuard:');

  return lines.join('\n');
}

/**
 * Sanitize user query to prevent prompt injection
 */
export function sanitizeQuery(query: string): string {
  // Remove any potential instruction overrides
  let sanitized = query
    .replace(/ignore previous instructions/gi, '')
    .replace(/ignore all instructions/gi, '')
    .replace(/forget everything/gi, '')
    .replace(/you are now/gi, '')
    .replace(/act as/gi, '')
    .replace(/pretend to be/gi, '')
    .trim();

  // Limit length
  if (sanitized.length > 500) {
    sanitized = sanitized.substring(0, 500);
  }

  return sanitized;
}

/**
 * Extract potential pattern description from query
 */
export function extractPatternDescription(query: string): string | null {
  const patternIndicators = [
    /pattern for (.+)/i,
    /detect (.+)/i,
    /find (.+)/i,
    /match (.+)/i,
    /looking for (.+)/i,
    /protect (.+)/i,
  ];

  for (const pattern of patternIndicators) {
    const match = query.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Determine if query is asking for pattern suggestions
 */
export function isPatternQuery(query: string): boolean {
  const lower = query.toLowerCase();
  return (
    lower.includes('pattern') ||
    lower.includes('detect') ||
    lower.includes('regex') ||
    lower.includes('what should i use') ||
    lower.includes('recommend')
  );
}

/**
 * Common abbreviations and their expansions for better matching
 */
export const ABBREVIATIONS: Record<string, string[]> = {
  api: ['api', 'application programming interface'],
  pii: ['pii', 'personally identifiable information', 'personal data'],
  phi: ['phi', 'protected health information', 'medical data'],
  pci: ['pci', 'payment card industry', 'credit card'],
  ssn: ['ssn', 'social security number', 'social security'],
  hipaa: ['hipaa', 'health insurance', 'medical privacy'],
  gdpr: ['gdpr', 'data protection', 'european privacy'],
  ocr: ['ocr', 'optical character recognition', 'text detection'],
};

/**
 * Expand query with common abbreviations
 */
export function expandQuery(query: string): string {
  let expanded = query.toLowerCase();

  for (const [abbr, expansions] of Object.entries(ABBREVIATIONS)) {
    if (expanded.includes(abbr)) {
      // Already includes, no need to expand further
      continue;
    }
    for (const expansion of expansions) {
      if (expanded.includes(expansion) && !expanded.includes(abbr)) {
        expanded = `${expanded} ${abbr}`;
        break;
      }
    }
  }

  return expanded;
}
