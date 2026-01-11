/**
 * Cloud AI Settings Component
 *
 * Allows users to configure BYOK (Bring Your Own Key) cloud AI:
 * - Enable/disable cloud AI (default OFF)
 * - Select provider (OpenAI, Anthropic, Google, Azure)
 * - Enter and validate API key
 * - Select model
 * - Azure-specific: endpoint URL configuration
 *
 * SECURITY NOTICES:
 * - Clear warnings when cloud AI is enabled
 * - API keys are stored encrypted
 * - Raw screenshots are never sent to cloud
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudAIProvider,
  CloudAISettings as CloudAISettingsType,
  CLOUD_AI_MODELS,
  CLOUD_AI_PROVIDER_INFO,
} from '../../shared/cloudAiTypes';

interface CloudAISettingsProps {
  onSettingsChange?: () => void;
}

export default function CloudAISettings({ onSettingsChange }: CloudAISettingsProps) {
  // State
  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState<CloudAIProvider | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{ valid: boolean; error?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Azure-specific
  const [azureEndpoint, setAzureEndpoint] = useState('');
  const [azureDeploymentName, setAzureDeploymentName] = useState('');

  // Load current settings
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      // Load cloud AI settings via IPC
      const settings = await (window as any).electronAPI?.getCloudAISettings?.();
      if (settings) {
        setEnabled(settings.enabled);
        setProvider(settings.provider);
        setModel(settings.model);
      }

      // Check if API key exists for current provider
      if (settings?.provider) {
        const hasKey = await (window as any).electronAPI?.cloudAIHasKey?.(settings.provider);
        setHasStoredKey(hasKey);
      }

      // Load Azure config if needed
      if (settings?.provider === 'azure') {
        const azureConfig = await (window as any).electronAPI?.getAzureConfig?.();
        if (azureConfig) {
          setAzureEndpoint(azureConfig.endpoint || '');
          setAzureDeploymentName(azureConfig.deploymentName || '');
        }
      }
    } catch (error) {
      console.error('Failed to load cloud AI settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle provider change
  const handleProviderChange = useCallback(async (newProvider: CloudAIProvider) => {
    setProvider(newProvider);
    setApiKey('');
    setShowApiKey(false);
    setValidationResult(null);

    // Check if we have a stored key for this provider
    const hasKey = await (window as any).electronAPI?.cloudAIHasKey?.(newProvider);
    setHasStoredKey(hasKey);

    // Set default model for the provider
    const models = CLOUD_AI_MODELS[newProvider];
    if (models.length > 0) {
      setModel(models[0].id);
    }

    // Clear Azure-specific fields if switching away from Azure
    if (newProvider !== 'azure') {
      setAzureEndpoint('');
      setAzureDeploymentName('');
    }
  }, []);

  // Validate API key
  const handleValidateKey = async () => {
    if (!provider || !apiKey.trim()) return;

    setIsValidating(true);
    setValidationResult(null);

    try {
      const result = await (window as any).electronAPI?.cloudAIValidateKey?.(
        provider,
        apiKey,
        provider === 'azure' ? azureEndpoint : undefined
      );
      setValidationResult(result);
    } catch (error: any) {
      setValidationResult({ valid: false, error: error.message });
    } finally {
      setIsValidating(false);
    }
  };

  // Save settings
  const handleSave = async () => {
    if (!provider || !model) return;

    setIsSaving(true);

    try {
      // Store API key if provided
      if (apiKey.trim()) {
        await (window as any).electronAPI?.cloudAIStoreKey?.(provider, apiKey);
        setHasStoredKey(true);
        setApiKey('');
      }

      // Save Azure config if needed
      if (provider === 'azure' && azureEndpoint) {
        await (window as any).electronAPI?.setAzureConfig?.(azureEndpoint, azureDeploymentName);
      }

      // Save settings
      await (window as any).electronAPI?.setCloudAISettings?.({
        enabled,
        provider,
        model,
      });

      onSettingsChange?.();
    } catch (error) {
      console.error('Failed to save cloud AI settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete stored API key
  const handleDeleteKey = async () => {
    if (!provider) return;

    try {
      await (window as any).electronAPI?.cloudAIDeleteKey?.(provider);
      setHasStoredKey(false);
      setApiKey('');
      setValidationResult(null);
    } catch (error) {
      console.error('Failed to delete API key:', error);
    }
  };

  // Toggle cloud AI
  const handleToggleEnabled = async (newEnabled: boolean) => {
    setEnabled(newEnabled);

    if (!newEnabled) {
      // Save disabled state immediately
      await (window as any).electronAPI?.setCloudAISettings?.({
        enabled: false,
        provider: null,
        model: null,
      });
      onSettingsChange?.();
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 text-center text-dark-500">
        Loading cloud AI settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enable/Disable Toggle */}
      <div className="flex items-center justify-between py-2">
        <div>
          <span className="text-sm text-dark-300">Enable Cloud AI</span>
          <p className="text-xs text-dark-500 mt-0.5">
            Use your own API keys for cloud AI providers
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => handleToggleEnabled(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white"></div>
        </label>
      </div>

      {/* Privacy Warning */}
      {enabled && (
        <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <h4 className="text-sm font-medium text-yellow-400">Privacy Notice</h4>
              <p className="text-xs text-yellow-300/80 mt-1">
                When enabled, your AI queries will be sent to the selected cloud provider.
                <strong className="text-yellow-300"> Raw screenshots are NEVER sent</strong> - only
                text queries about how to use ScreenshotGuard.
              </p>
            </div>
          </div>
        </div>
      )}

      {enabled && (
        <>
          {/* Provider Selection */}
          <div className="space-y-2">
            <label className="text-sm text-dark-300">Provider</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CLOUD_AI_PROVIDER_INFO) as CloudAIProvider[]).map((p) => (
                <button
                  key={p}
                  onClick={() => handleProviderChange(p)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    provider === p
                      ? 'bg-primary-500/20 border-primary-500 text-primary-400'
                      : 'bg-dark-800 border-dark-700 text-dark-300 hover:border-dark-600'
                  }`}
                >
                  <div className="text-sm font-medium">{CLOUD_AI_PROVIDER_INFO[p].name}</div>
                  <div className="text-xs text-dark-500 mt-0.5">
                    {CLOUD_AI_PROVIDER_INFO[p].description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {provider && (
            <>
              {/* Model Selection */}
              <div className="space-y-2">
                <label className="text-sm text-dark-300">Model</label>
                <select
                  value={model || ''}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-300 focus:outline-none focus:border-primary-500"
                >
                  {CLOUD_AI_MODELS[provider].map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} - {m.description}
                    </option>
                  ))}
                </select>
              </div>

              {/* Azure-specific: Endpoint URL */}
              {provider === 'azure' && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm text-dark-300">Azure Endpoint URL</label>
                    <input
                      type="text"
                      value={azureEndpoint}
                      onChange={(e) => setAzureEndpoint(e.target.value)}
                      placeholder="https://your-resource.openai.azure.com"
                      className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-300 placeholder-dark-500 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-dark-300">Deployment Name</label>
                    <input
                      type="text"
                      value={azureDeploymentName}
                      onChange={(e) => setAzureDeploymentName(e.target.value)}
                      placeholder="your-deployment-name"
                      className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-300 placeholder-dark-500 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </>
              )}

              {/* API Key Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-dark-300">API Key</label>
                  {hasStoredKey && (
                    <span className="text-xs text-green-500 flex items-center gap-1">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      Key stored securely
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => {
                        setApiKey(e.target.value);
                        setValidationResult(null);
                      }}
                      placeholder={hasStoredKey ? '••••••••••••••••' : CLOUD_AI_PROVIDER_INFO[provider].keyPlaceholder}
                      className="w-full px-3 py-2 pr-10 bg-dark-800 border border-dark-700 rounded-lg text-sm text-dark-300 placeholder-dark-500 focus:outline-none focus:border-primary-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-dark-500 hover:text-dark-300"
                    >
                      {showApiKey ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <button
                    onClick={handleValidateKey}
                    disabled={!apiKey.trim() || isValidating}
                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 disabled:bg-dark-800 disabled:text-dark-600 rounded-lg text-sm text-dark-300 transition-colors"
                  >
                    {isValidating ? 'Testing...' : 'Test'}
                  </button>
                </div>

                {/* Validation Result */}
                {validationResult && (
                  <div className={`text-xs mt-1 ${validationResult.valid ? 'text-green-500' : 'text-red-400'}`}>
                    {validationResult.valid
                      ? 'API key is valid!'
                      : `Invalid: ${validationResult.error}`}
                  </div>
                )}

                {/* Get API Key Link */}
                <a
                  href={CLOUD_AI_PROVIDER_INFO[provider].docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary-400 hover:text-primary-300 inline-flex items-center gap-1"
                  onClick={(e) => {
                    e.preventDefault();
                    (window as any).electronAPI?.openExternal?.(CLOUD_AI_PROVIDER_INFO[provider].docsUrl);
                  }}
                >
                  Get your {CLOUD_AI_PROVIDER_INFO[provider].name} API key
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-4 border-t border-dark-700">
                <button
                  onClick={handleSave}
                  disabled={isSaving || (!hasStoredKey && !apiKey.trim())}
                  className="px-4 py-2 bg-primary-500 hover:bg-primary-400 disabled:bg-dark-700 disabled:text-dark-500 rounded-lg text-sm text-white font-medium transition-colors"
                >
                  {isSaving ? 'Saving...' : 'Save Settings'}
                </button>

                {hasStoredKey && (
                  <button
                    onClick={handleDeleteKey}
                    className="px-4 py-2 bg-red-900/30 hover:bg-red-900/50 border border-red-700/50 rounded-lg text-sm text-red-400 transition-colors"
                  >
                    Delete Stored Key
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* Local AI Info */}
      <div className="mt-6 pt-6 border-t border-dark-700">
        <h4 className="text-sm font-medium text-dark-300 mb-2">Local AI (Always Available)</h4>
        <p className="text-xs text-dark-500">
          ScreenshotGuard always uses local AI when available:
        </p>
        <ul className="text-xs text-dark-500 mt-2 space-y-1">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-primary-500 rounded-full"></span>
            <strong>Ollama</strong> - If installed and running locally (100% private)
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-dark-500 rounded-full"></span>
            <strong>Rule-based</strong> - Built-in responses (always works offline)
          </li>
        </ul>
      </div>
    </div>
  );
}
