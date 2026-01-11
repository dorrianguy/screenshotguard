/**
 * Cloud AI Manager for ScreenshotGuard
 *
 * Provides BYOK (Bring Your Own Key) support for cloud AI providers:
 * - OpenAI (GPT-4o, GPT-4 Turbo, GPT-3.5 Turbo)
 * - Anthropic (Claude 3 Opus, Sonnet, Haiku)
 * - Google AI (Gemini Pro, Gemini 1.5)
 * - Azure OpenAI (Custom endpoints)
 *
 * SECURITY GUARANTEES:
 * 1. API keys are stored encrypted using electron safeStorage
 * 2. RAW SCREENSHOTS ARE NEVER SENT TO CLOUD - only redacted text/metadata
 * 3. Rate limiting prevents abuse
 * 4. All cloud features are OFF by default
 */

import { safeStorage } from 'electron';
import Store from 'electron-store';
import {
  CloudAIProvider,
  CloudAIConfig,
  CloudAIResponse,
  CloudAISettings,
  CLOUD_AI_MODELS,
  CLOUD_AI_RATE_LIMITS,
  DEFAULT_CLOUD_AI_SETTINGS,
} from '../../shared/cloudAiTypes';

// Store for cloud AI settings (not keys - those use safeStorage)
interface CloudAIStoreSchema {
  cloudAI: CloudAISettings;
  azureEndpoint?: string;
  azureDeploymentName?: string;
}

// Lazy-initialized store
let _store: Store<CloudAIStoreSchema> | null = null;

function getStore(): Store<CloudAIStoreSchema> {
  if (!_store) {
    _store = new Store<CloudAIStoreSchema>({
      defaults: {
        cloudAI: DEFAULT_CLOUD_AI_SETTINGS,
      },
      name: 'cloud-ai-config',
    });
  }
  return _store;
}

// Encrypted key storage prefix
const KEY_PREFIX = 'cloudai_key_';

// Rate limiting state
interface RateLimitState {
  requestCount: number;
  tokenCount: number;
  windowStart: number;
}

const rateLimitState: Map<CloudAIProvider, RateLimitState> = new Map();

// API timeout in milliseconds
const API_TIMEOUT = 60000;

/**
 * Get current cloud AI settings
 */
export function getCloudAISettings(): CloudAISettings {
  return getStore().get('cloudAI');
}

/**
 * Update cloud AI settings
 */
export function setCloudAISettings(settings: Partial<CloudAISettings>): CloudAISettings {
  const current = getStore().get('cloudAI');
  const updated = { ...current, ...settings };
  getStore().set('cloudAI', updated);
  return updated;
}

/**
 * Store API key securely using electron safeStorage
 */
export function storeApiKey(provider: CloudAIProvider, apiKey: string): boolean {
  try {
    if (!safeStorage.isEncryptionAvailable()) {
      console.error('Encryption not available - cannot securely store API key');
      return false;
    }

    const encrypted = safeStorage.encryptString(apiKey);
    const key = `${KEY_PREFIX}${provider}`;

    // Store encrypted buffer as base64 in electron-store
    getStore().set(key as keyof CloudAIStoreSchema, encrypted.toString('base64') as never);
    return true;
  } catch (error) {
    console.error('Failed to store API key:', error);
    return false;
  }
}

/**
 * Retrieve API key from secure storage
 */
export function getApiKey(provider: CloudAIProvider): string | null {
  try {
    const key = `${KEY_PREFIX}${provider}`;
    const encrypted = getStore().get(key as keyof CloudAIStoreSchema) as string | undefined;

    if (!encrypted) {
      return null;
    }

    if (!safeStorage.isEncryptionAvailable()) {
      console.error('Encryption not available - cannot decrypt API key');
      return null;
    }

    const buffer = Buffer.from(encrypted, 'base64');
    return safeStorage.decryptString(buffer);
  } catch (error) {
    console.error('Failed to retrieve API key:', error);
    return null;
  }
}

/**
 * Delete API key from secure storage
 */
export function deleteApiKey(provider: CloudAIProvider): boolean {
  try {
    const key = `${KEY_PREFIX}${provider}`;
    getStore().delete(key as keyof CloudAIStoreSchema);
    return true;
  } catch (error) {
    console.error('Failed to delete API key:', error);
    return false;
  }
}

/**
 * Check if an API key exists for a provider
 */
export function hasApiKey(provider: CloudAIProvider): boolean {
  const key = `${KEY_PREFIX}${provider}`;
  return getStore().has(key as keyof CloudAIStoreSchema);
}

/**
 * Get Azure-specific endpoint configuration
 */
export function getAzureConfig(): { endpoint?: string; deploymentName?: string } {
  return {
    endpoint: getStore().get('azureEndpoint'),
    deploymentName: getStore().get('azureDeploymentName'),
  };
}

/**
 * Set Azure-specific endpoint configuration
 */
export function setAzureConfig(endpoint: string, deploymentName: string): void {
  getStore().set('azureEndpoint', endpoint);
  getStore().set('azureDeploymentName', deploymentName);
}

/**
 * Check rate limits before making a request
 */
function checkRateLimit(provider: CloudAIProvider, estimatedTokens: number): boolean {
  const limits = CLOUD_AI_RATE_LIMITS[provider];
  const now = Date.now();
  const windowMs = 60000; // 1 minute window

  let state = rateLimitState.get(provider);

  if (!state || now - state.windowStart > windowMs) {
    // Reset window
    state = { requestCount: 0, tokenCount: 0, windowStart: now };
    rateLimitState.set(provider, state);
  }

  if (state.requestCount >= limits.requestsPerMinute) {
    return false;
  }

  if (state.tokenCount + estimatedTokens > limits.tokensPerMinute) {
    return false;
  }

  return true;
}

/**
 * Update rate limit counters after a request
 */
function updateRateLimit(provider: CloudAIProvider, tokensUsed: number): void {
  const state = rateLimitState.get(provider);
  if (state) {
    state.requestCount++;
    state.tokenCount += tokensUsed;
  }
}

/**
 * Validate API key by making a test request
 */
export async function validateApiKey(
  provider: CloudAIProvider,
  apiKey: string,
  endpoint?: string
): Promise<{ valid: boolean; error?: string }> {
  try {
    switch (provider) {
      case 'openai':
        return await validateOpenAIKey(apiKey);
      case 'anthropic':
        return await validateAnthropicKey(apiKey);
      case 'google':
        return await validateGoogleKey(apiKey);
      case 'azure':
        return await validateAzureKey(apiKey, endpoint);
      default:
        return { valid: false, error: 'Unknown provider' };
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Validation failed';
    return { valid: false, error: message };
  }
}

async function validateOpenAIKey(apiKey: string): Promise<{ valid: boolean; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return { valid: true };
    }

    const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
    return {
      valid: false,
      error: errorData.error?.message || `HTTP ${response.status}`,
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    const message = error instanceof Error ? error.message : 'Connection failed';
    return { valid: false, error: message };
  }
}

async function validateAnthropicKey(apiKey: string): Promise<{ valid: boolean; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    // Anthropic doesn't have a dedicated validation endpoint, so we make a minimal request
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return { valid: true };
    }

    // 401 means invalid key, other errors might be usage-related
    if (response.status === 401) {
      return { valid: false, error: 'Invalid API key' };
    }

    // Any other response means the key is valid (e.g., 429 rate limit)
    if (response.status === 429) {
      return { valid: true };
    }

    const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
    return {
      valid: false,
      error: errorData.error?.message || `HTTP ${response.status}`,
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    const message = error instanceof Error ? error.message : 'Connection failed';
    return { valid: false, error: message };
  }
}

async function validateGoogleKey(apiKey: string): Promise<{ valid: boolean; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`,
      {
        method: 'GET',
        signal: controller.signal,
      }
    );

    clearTimeout(timeoutId);

    if (response.ok) {
      return { valid: true };
    }

    const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
    return {
      valid: false,
      error: errorData.error?.message || `HTTP ${response.status}`,
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    const message = error instanceof Error ? error.message : 'Connection failed';
    return { valid: false, error: message };
  }
}

async function validateAzureKey(
  apiKey: string,
  endpoint?: string
): Promise<{ valid: boolean; error?: string }> {
  if (!endpoint) {
    return { valid: false, error: 'Azure endpoint is required' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    // Normalize endpoint
    const baseUrl = endpoint.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/openai/deployments?api-version=2024-02-01`, {
      method: 'GET',
      headers: {
        'api-key': apiKey,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return { valid: true };
    }

    if (response.status === 401 || response.status === 403) {
      return { valid: false, error: 'Invalid API key or unauthorized' };
    }

    const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
    return {
      valid: false,
      error: errorData.error?.message || `HTTP ${response.status}`,
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    const message = error instanceof Error ? error.message : 'Connection failed';
    return { valid: false, error: message };
  }
}

/**
 * Get available models for a provider
 */
export function getAvailableModels(provider: CloudAIProvider) {
  return CLOUD_AI_MODELS[provider] || [];
}

/**
 * Query cloud AI with a prompt
 *
 * IMPORTANT: This function should only receive redacted/sanitized text.
 * RAW SCREENSHOTS ARE NEVER SENT TO CLOUD.
 */
export async function queryCloudAI(
  prompt: string,
  systemPrompt: string,
  config?: Partial<CloudAIConfig>
): Promise<CloudAIResponse> {
  const settings = getCloudAISettings();

  if (!settings.enabled) {
    return {
      content: '',
      provider: 'openai',
      model: '',
      error: 'Cloud AI is not enabled',
    };
  }

  const provider = config?.provider || settings.provider;
  const model = config?.model || settings.model;

  if (!provider || !model) {
    return {
      content: '',
      provider: provider || 'openai',
      model: model || '',
      error: 'Cloud AI provider or model not configured',
    };
  }

  const apiKey = config?.apiKey || getApiKey(provider);

  if (!apiKey) {
    return {
      content: '',
      provider,
      model,
      error: `No API key configured for ${provider}`,
    };
  }

  // Estimate tokens (rough approximation: 4 chars per token)
  const estimatedTokens = Math.ceil((prompt.length + systemPrompt.length) / 4);

  if (!checkRateLimit(provider, estimatedTokens)) {
    return {
      content: '',
      provider,
      model,
      error: 'Rate limit exceeded. Please wait a moment before trying again.',
    };
  }

  try {
    let response: CloudAIResponse;

    switch (provider) {
      case 'openai':
        response = await queryOpenAI(apiKey, model, prompt, systemPrompt);
        break;
      case 'anthropic':
        response = await queryAnthropic(apiKey, model, prompt, systemPrompt);
        break;
      case 'google':
        response = await queryGoogle(apiKey, model, prompt, systemPrompt);
        break;
      case 'azure':
        const azureConfig = getAzureConfig();
        response = await queryAzure(
          apiKey,
          azureConfig.endpoint || '',
          azureConfig.deploymentName || model,
          prompt,
          systemPrompt
        );
        break;
      default:
        return {
          content: '',
          provider,
          model,
          error: 'Unknown provider',
        };
    }

    // Update rate limits with actual token usage
    if (response.usage?.totalTokens) {
      updateRateLimit(provider, response.usage.totalTokens);
    } else {
      updateRateLimit(provider, estimatedTokens);
    }

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Cloud AI request failed';
    return {
      content: '',
      provider,
      model,
      error: message,
    };
  }
}

async function queryOpenAI(
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string
): Promise<CloudAIResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        max_tokens: 1000,
        temperature: 0.7,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    return {
      content: data.choices?.[0]?.message?.content || '',
      provider: 'openai',
      model,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
        totalTokens: data.usage?.total_tokens,
      },
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function queryAnthropic(
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string
): Promise<CloudAIResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json() as {
      content?: Array<{ text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };

    return {
      content: data.content?.[0]?.text || '',
      provider: 'anthropic',
      model,
      usage: {
        promptTokens: data.usage?.input_tokens,
        completionTokens: data.usage?.output_tokens,
        totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function queryGoogle(
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string
): Promise<CloudAIResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: `${systemPrompt}\n\n${prompt}` }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 1000,
            temperature: 0.7,
          },
        }),
        signal: controller.signal,
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
    };

    return {
      content: data.candidates?.[0]?.content?.parts?.[0]?.text || '',
      provider: 'google',
      model,
      usage: {
        promptTokens: data.usageMetadata?.promptTokenCount,
        completionTokens: data.usageMetadata?.candidatesTokenCount,
        totalTokens: data.usageMetadata?.totalTokenCount,
      },
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function queryAzure(
  apiKey: string,
  endpoint: string,
  deploymentName: string,
  prompt: string,
  systemPrompt: string
): Promise<CloudAIResponse> {
  if (!endpoint) {
    throw new Error('Azure endpoint is required');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const baseUrl = endpoint.replace(/\/$/, '');
    const url = `${baseUrl}/openai/deployments/${deploymentName}/chat/completions?api-version=2024-02-01`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        max_tokens: 1000,
        temperature: 0.7,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(errorData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    return {
      content: data.choices?.[0]?.message?.content || '',
      provider: 'azure',
      model: deploymentName,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
        totalTokens: data.usage?.total_tokens,
      },
    };
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Export for use in IPC handlers
 */
export const cloudAIHandlers = {
  getCloudAISettings,
  setCloudAISettings,
  storeApiKey,
  getApiKey,
  deleteApiKey,
  hasApiKey,
  validateApiKey,
  getAvailableModels,
  queryCloudAI,
  getAzureConfig,
  setAzureConfig,
};
