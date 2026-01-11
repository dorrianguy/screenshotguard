/**
 * Local AI Assistant for ScreenshotGuard
 *
 * Provides AI-powered help using either:
 * 1. Ollama (if installed and running locally)
 * 2. Rule-based fallback (always available)
 *
 * 100% local - NO cloud connections, NO data leaves the machine.
 */

import { AIContext, AIResponse, OllamaStatus } from '../../shared/aiTypes';
import { getRuleBasedResponse, getPatternSuggestions } from './ruleBasedFallback';
import {
  buildContext,
  generateSystemPrompt,
  sanitizeQuery,
  extractPatternDescription,
  isPatternQuery,
  recordAction,
} from './contextBuilder';

// Ollama API configuration
const OLLAMA_BASE_URL = 'http://localhost:11434';
const OLLAMA_TIMEOUT = 30000; // 30 seconds

// Cache for Ollama status to avoid repeated checks
let ollamaStatusCache: { status: OllamaStatus; timestamp: number } | null = null;
const STATUS_CACHE_TTL = 60000; // 1 minute

interface OllamaTagsResponse { models?: Array<{ name: string }>; }
interface OllamaGenerateResponse { response?: string; }
/**
 * Check if Ollama is installed and running
 */
export async function checkOllamaStatus(): Promise<OllamaStatus> {
  // Check cache first
  if (ollamaStatusCache && Date.now() - ollamaStatusCache.timestamp < STATUS_CACHE_TTL) {
    return ollamaStatusCache.status;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const status: OllamaStatus = {
        available: false,
        error: `Ollama responded with status ${response.status}`,
      };
      ollamaStatusCache = { status, timestamp: Date.now() };
      return status;
    }

    const data = await response.json() as OllamaTagsResponse;

    // Check if there are any models available
    if (!data.models || data.models.length === 0) {
      const status: OllamaStatus = {
        available: false,
        error: 'No models installed. Run: ollama pull llama3.2',
      };
      ollamaStatusCache = { status, timestamp: Date.now() };
      return status;
    }

    // Find a suitable model (prefer smaller, faster models)
    const preferredModels = ['llama3.2', 'llama3.1', 'mistral', 'phi3', 'gemma2'];
    let selectedModel = data.models[0].name;

    for (const preferred of preferredModels) {
      const found = data.models.find((m: { name: string }) =>
        m.name.toLowerCase().includes(preferred.toLowerCase())
      );
      if (found) {
        selectedModel = found.name;
        break;
      }
    }

    const status: OllamaStatus = {
      available: true,
      model: selectedModel,
    };
    ollamaStatusCache = { status, timestamp: Date.now() };
    return status;
  } catch (error) {
    const errorMessage =
      error instanceof Error && error.name === 'AbortError'
        ? 'Ollama connection timed out'
        : 'Ollama not running. Start with: ollama serve';

    const status: OllamaStatus = {
      available: false,
      error: errorMessage,
    };
    ollamaStatusCache = { status, timestamp: Date.now() };
    return status;
  }
}

/**
 * Clear the Ollama status cache
 */
export function clearOllamaCache(): void {
  ollamaStatusCache = null;
}

/**
 * Query Ollama with the given prompt
 */
async function queryOllama(prompt: string, systemPrompt: string, model: string): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OLLAMA_TIMEOUT);

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        system: systemPrompt,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          num_predict: 500, // Limit response length for speed
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = await response.json() as OllamaGenerateResponse;
    return data.response || 'I apologize, but I could not generate a response.';
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Main query function - uses Ollama if available, falls back to rules
 */
export async function queryAssistant(
  userQuery: string,
  currentView: string = 'home'
): Promise<AIResponse> {
  // Sanitize the query
  const sanitizedQuery = sanitizeQuery(userQuery);
  if (!sanitizedQuery) {
    return {
      content: 'Please enter a question or describe what you need help with.',
      source: 'fallback',
    };
  }

  // Record this interaction
  recordAction(`Asked: ${sanitizedQuery.substring(0, 50)}...`);

  // Build context
  const context = buildContext(currentView);

  // Check for pattern-specific queries that can be answered directly
  if (isPatternQuery(sanitizedQuery)) {
    const patternDesc = extractPatternDescription(sanitizedQuery);
    if (patternDesc) {
      const suggestions = getPatternSuggestions(patternDesc);
      if (suggestions.length > 0) {
        return {
          content: `Based on your description, here are recommended patterns:\n\n${suggestions
            .map((s) => `- **${s}**`)
            .join('\n')}\n\nWould you like help setting up any of these patterns?`,
          source: 'fallback',
          suggestedActions: [
            { id: 'patterns', label: 'Go to Patterns', action: 'navigate:patterns' },
          ],
        };
      }
    }
  }

  // Check if Ollama is available
  const ollamaStatus = await checkOllamaStatus();

  if (ollamaStatus.available && ollamaStatus.model) {
    try {
      const systemPrompt = generateSystemPrompt(context);
      const response = await queryOllama(sanitizedQuery, systemPrompt, ollamaStatus.model);

      return {
        content: response,
        source: 'ollama',
        suggestedActions: generateSuggestedActions(sanitizedQuery, context),
      };
    } catch (error) {
      console.error('Ollama query failed, falling back to rules:', error);
      // Clear cache so we recheck next time
      clearOllamaCache();
    }
  }

  // Fall back to rule-based responses
  return getRuleBasedResponse(sanitizedQuery, context);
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

  return actions.length > 0 ? actions : undefined;
}

/**
 * Get a greeting message
 */
export function getGreeting(): AIResponse {
  return {
    content: `Hello! I'm your local AI assistant for ScreenshotGuard.

I can help you with:
- **Pattern configuration** - Set up detection rules
- **Redaction settings** - Choose blur, pixelate, or solid
- **Keyboard shortcuts** - Customize hotkeys
- **Industry recommendations** - Get patterns for your field

What would you like to know?`,
    source: 'fallback',
    suggestedActions: [
      { id: 'q1', label: 'Add patterns', action: 'ask:How do I add custom patterns?' },
      { id: 'q2', label: 'Redaction styles', action: "ask:What's the difference between blur and pixelate?" },
      { id: 'q3', label: 'Get started', action: 'ask:How do I get started?' },
    ],
  };
}

/**
 * Export for IPC handler registration
 */
export const aiHandlers = {
  checkOllamaStatus,
  queryAssistant,
  getGreeting,
  clearOllamaCache,
};
