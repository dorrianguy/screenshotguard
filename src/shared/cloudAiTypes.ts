/**
 * Cloud AI Types for BYOK (Bring Your Own Key) Support
 *
 * SECURITY NOTICE:
 * - API keys are stored encrypted using electron safeStorage
 * - RAW SCREENSHOTS ARE NEVER SENT TO CLOUD PROVIDERS
 * - Only redacted text/metadata may be sent for AI analysis
 * - Default is LOCAL ONLY - user must explicitly enable cloud AI
 */

// Supported cloud AI providers
export type CloudAIProvider = 'openai' | 'anthropic' | 'google' | 'azure';

// Configuration for each cloud AI provider
export interface CloudAIConfig {
  provider: CloudAIProvider;
  apiKey: string;
  model: string;
  // Azure-specific: custom endpoint URL
  endpoint?: string;
  // Azure-specific: deployment name
  deploymentName?: string;
}

// Response from cloud AI providers (normalized)
export interface CloudAIResponse {
  content: string;
  provider: CloudAIProvider;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  error?: string;
}

// Cloud AI settings stored in app settings
export interface CloudAISettings {
  enabled: boolean;
  provider: CloudAIProvider | null;
  model: string | null;
  // API keys are stored separately with encryption
}

// Provider-specific model information
export interface CloudAIModel {
  id: string;
  name: string;
  provider: CloudAIProvider;
  maxTokens: number;
  description?: string;
}

// Available models for each provider
export const CLOUD_AI_MODELS: Record<CloudAIProvider, CloudAIModel[]> = {
  openai: [
    { id: 'gpt-4o', name: 'GPT-4o', provider: 'openai', maxTokens: 128000, description: 'Latest multimodal model' },
    { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'openai', maxTokens: 128000, description: 'Fast GPT-4 variant' },
    { id: 'gpt-4', name: 'GPT-4', provider: 'openai', maxTokens: 8192, description: 'Original GPT-4' },
    { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', provider: 'openai', maxTokens: 16385, description: 'Fast and affordable' },
  ],
  anthropic: [
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', provider: 'anthropic', maxTokens: 200000, description: 'Most capable' },
    { id: 'claude-3-sonnet-20240229', name: 'Claude 3 Sonnet', provider: 'anthropic', maxTokens: 200000, description: 'Balanced performance' },
    { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', provider: 'anthropic', maxTokens: 200000, description: 'Fast and efficient' },
    { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', provider: 'anthropic', maxTokens: 200000, description: 'Latest Sonnet' },
  ],
  google: [
    { id: 'gemini-pro', name: 'Gemini Pro', provider: 'google', maxTokens: 32760, description: 'General purpose' },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', provider: 'google', maxTokens: 1000000, description: 'Long context' },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', provider: 'google', maxTokens: 1000000, description: 'Fast responses' },
  ],
  azure: [
    // Azure uses custom deployments - models are configured per-deployment
    { id: 'custom', name: 'Custom Deployment', provider: 'azure', maxTokens: 128000, description: 'Your Azure OpenAI deployment' },
  ],
};

// Provider display information
export const CLOUD_AI_PROVIDER_INFO: Record<CloudAIProvider, {
  name: string;
  description: string;
  docsUrl: string;
  keyPlaceholder: string;
}> = {
  openai: {
    name: 'OpenAI',
    description: 'GPT-4 and GPT-3.5 models',
    docsUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-...',
  },
  anthropic: {
    name: 'Anthropic',
    description: 'Claude 3 models',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-...',
  },
  google: {
    name: 'Google AI',
    description: 'Gemini models',
    docsUrl: 'https://aistudio.google.com/app/apikey',
    keyPlaceholder: 'AI...',
  },
  azure: {
    name: 'Azure OpenAI',
    description: 'Azure-hosted OpenAI models',
    docsUrl: 'https://portal.azure.com/#view/Microsoft_Azure_ProjectOxford/CognitiveServicesHub',
    keyPlaceholder: 'Your Azure API key',
  },
};

// IPC channels for cloud AI
export const CLOUD_AI_IPC_CHANNELS = {
  // Configuration
  CLOUD_AI_GET_CONFIG: 'cloud-ai:get-config',
  CLOUD_AI_SET_CONFIG: 'cloud-ai:set-config',
  CLOUD_AI_VALIDATE_KEY: 'cloud-ai:validate-key',
  CLOUD_AI_GET_MODELS: 'cloud-ai:get-models',

  // Query
  CLOUD_AI_QUERY: 'cloud-ai:query',

  // Key management
  CLOUD_AI_STORE_KEY: 'cloud-ai:store-key',
  CLOUD_AI_DELETE_KEY: 'cloud-ai:delete-key',
  CLOUD_AI_HAS_KEY: 'cloud-ai:has-key',
} as const;

// Default cloud AI settings (disabled by default)
export const DEFAULT_CLOUD_AI_SETTINGS: CloudAISettings = {
  enabled: false,
  provider: null,
  model: null,
};

// Rate limiting configuration per provider
export const CLOUD_AI_RATE_LIMITS: Record<CloudAIProvider, {
  requestsPerMinute: number;
  tokensPerMinute: number;
}> = {
  openai: { requestsPerMinute: 60, tokensPerMinute: 90000 },
  anthropic: { requestsPerMinute: 60, tokensPerMinute: 100000 },
  google: { requestsPerMinute: 60, tokensPerMinute: 32000 },
  azure: { requestsPerMinute: 60, tokensPerMinute: 120000 },
};
