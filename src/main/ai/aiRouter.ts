/**
 * AI Router for ScreenshotGuard
 *
 * Routes AI requests based on user preferences:
 * 1. If cloud AI is disabled: Use local only (Ollama or rule-based fallback)
 * 2. If cloud AI is enabled:
 *    - Try local Ollama first if available (faster, private)
 *    - Fall back to cloud if local unavailable
 *
 * SECURITY GUARANTEE:
 * - RAW SCREENSHOTS ARE NEVER SENT TO CLOUD
 * - Only sanitized text/metadata goes to cloud providers
 * - User must explicitly enable cloud AI (default OFF)
 */

import { AIContext, AIResponse, OllamaStatus } from '../../shared/aiTypes';
import { CloudAIProvider, CloudAIResponse } from '../../shared/cloudAiTypes';
import { checkOllamaStatus, queryAssistant as queryLocalAssistant, getGreeting } from './localAssistant';
import { buildContext, generateSystemPrompt, sanitizeQuery } from './contextBuilder';
import { getRuleBasedResponse } from './ruleBasedFallback';
import {
  getCloudAISettings,
  queryCloudAI,
  hasApiKey,
} from './cloudAiManager';

// Preference for local vs cloud routing
export type AIRoutingPreference = 'local-only' | 'local-first' | 'cloud-first';

// Extended AI response with source information
export interface RoutedAIResponse extends AIResponse {
  source: 'ollama' | 'cloud' | 'fallback';
  cloudProvider?: CloudAIProvider;
  cloudModel?: string;
}

/**
 * Get the current routing preference based on settings
 */
export function getRoutingPreference(): AIRoutingPreference {
  const cloudSettings = getCloudAISettings();

  if (!cloudSettings.enabled) {
    return 'local-only';
  }

  // If cloud is enabled, prefer local first for privacy
  return 'local-first';
}

/**
 * Check if cloud AI is available and configured
 */
export function isCloudAIAvailable(): boolean {
  const settings = getCloudAISettings();

  if (!settings.enabled || !settings.provider || !settings.model) {
    return false;
  }

  return hasApiKey(settings.provider);
}

/**
 * Get AI status summary
 */
export async function getAIStatus(): Promise<{
  ollama: OllamaStatus;
  cloud: {
    enabled: boolean;
    configured: boolean;
    provider?: CloudAIProvider;
    model?: string;
  };
  preference: AIRoutingPreference;
}> {
  const ollamaStatus = await checkOllamaStatus();
  const cloudSettings = getCloudAISettings();
  const cloudConfigured = isCloudAIAvailable();

  return {
    ollama: ollamaStatus,
    cloud: {
      enabled: cloudSettings.enabled,
      configured: cloudConfigured,
      provider: cloudSettings.provider || undefined,
      model: cloudSettings.model || undefined,
    },
    preference: getRoutingPreference(),
  };
}

/**
 * Route AI query to the appropriate backend
 *
 * IMPORTANT: Only send sanitized, redacted text to this function.
 * Never send raw screenshot data.
 */
export async function routeAIQuery(
  userQuery: string,
  currentView: string = 'home'
): Promise<RoutedAIResponse> {
  const preference = getRoutingPreference();
  const sanitizedQuery = sanitizeQuery(userQuery);

  if (!sanitizedQuery) {
    return {
      content: 'Please enter a question or describe what you need help with.',
      source: 'fallback',
    };
  }

  // Build context
  const context = buildContext(currentView);
  const systemPrompt = generateSystemPrompt(context);

  // Local-only mode
  if (preference === 'local-only') {
    return await queryLocal(sanitizedQuery, currentView);
  }

  // Local-first mode: try Ollama first
  if (preference === 'local-first') {
    const ollamaStatus = await checkOllamaStatus();

    if (ollamaStatus.available) {
      try {
        const response = await queryLocalAssistant(sanitizedQuery, currentView);
        return {
          ...response,
          source: response.source === 'ollama' ? 'ollama' : 'fallback',
        };
      } catch (error) {
        console.error('Ollama query failed, trying cloud:', error);
      }
    }

    // Fall back to cloud if configured
    if (isCloudAIAvailable()) {
      return await queryCloud(sanitizedQuery, systemPrompt, context);
    }

    // Fall back to rule-based
    return {
      ...getRuleBasedResponse(sanitizedQuery, context),
      source: 'fallback',
    };
  }

  // Cloud-first mode: try cloud first
  if (preference === 'cloud-first') {
    if (isCloudAIAvailable()) {
      try {
        return await queryCloud(sanitizedQuery, systemPrompt, context);
      } catch (error) {
        console.error('Cloud AI query failed, trying local:', error);
      }
    }

    // Fall back to local
    return await queryLocal(sanitizedQuery, currentView);
  }

  // Default: use local
  return await queryLocal(sanitizedQuery, currentView);
}

/**
 * Query local AI (Ollama or rule-based fallback)
 */
async function queryLocal(query: string, currentView: string): Promise<RoutedAIResponse> {
  const response = await queryLocalAssistant(query, currentView);
  return {
    ...response,
    source: response.source === 'ollama' ? 'ollama' : 'fallback',
  };
}

/**
 * Query cloud AI
 */
async function queryCloud(
  query: string,
  systemPrompt: string,
  context: AIContext
): Promise<RoutedAIResponse> {
  const settings = getCloudAISettings();

  if (!settings.provider || !settings.model) {
    throw new Error('Cloud AI not configured');
  }

  const response: CloudAIResponse = await queryCloudAI(query, systemPrompt);

  if (response.error) {
    throw new Error(response.error);
  }

  return {
    content: response.content,
    source: 'cloud',
    cloudProvider: response.provider,
    cloudModel: response.model,
    suggestedActions: generateSuggestedActions(query, context),
  };
}

/**
 * Generate suggested actions based on query and context
 */
function generateSuggestedActions(query: string, context: AIContext): AIResponse['suggestedActions'] {
  const actions: AIResponse['suggestedActions'] = [];
  const lower = query.toLowerCase();

  if (lower.includes('pattern') || lower.includes('regex')) {
    actions.push({ id: 'patterns', label: 'Go to Patterns', action: 'navigate:patterns' });
  }

  if (lower.includes('setting') || lower.includes('config') || lower.includes('hotkey')) {
    actions.push({ id: 'settings', label: 'Open Settings', action: 'navigate:settings' });
  }

  if (lower.includes('capture') || lower.includes('screenshot')) {
    actions.push({ id: 'capture', label: 'Take Screenshot', action: 'trigger:capture' });
  }

  if (lower.includes('blur') || lower.includes('pixelate') || lower.includes('redact')) {
    if (context.currentView === 'capture') {
      actions.push({ id: 'redact', label: 'Apply Redaction', action: 'trigger:redact' });
    }
  }

  if (lower.includes('cloud') || lower.includes('api key') || lower.includes('openai') ||
      lower.includes('claude') || lower.includes('gemini')) {
    actions.push({ id: 'cloud-settings', label: 'Cloud AI Settings', action: 'navigate:settings' });
  }

  return actions.length > 0 ? actions : undefined;
}

/**
 * Get greeting message (always uses local)
 */
export function getAIGreeting(): AIResponse {
  const cloudStatus = isCloudAIAvailable();
  const settings = getCloudAISettings();

  const baseGreeting = getGreeting();

  if (cloudStatus && settings.provider) {
    return {
      ...baseGreeting,
      content: `${baseGreeting.content}\n\n*Cloud AI enabled (${settings.provider})*`,
    };
  }

  return baseGreeting;
}

/**
 * Export handlers for IPC registration
 */
export const aiRouterHandlers = {
  routeAIQuery,
  getAIStatus,
  getAIGreeting,
  getRoutingPreference,
  isCloudAIAvailable,
};
