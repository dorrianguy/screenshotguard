import React, { useState, useCallback } from 'react';
import { AppSettings, RedactionStyleLegacy } from '../../shared/types';
import { RedactionStyle } from '../../shared/redactionConfig';
import RedactionCustomizer from '../components/RedactionCustomizer';

interface SettingsPageProps {
  settings: AppSettings;
  onSettingsChange: (settings: Partial<AppSettings>) => void;
}

interface SettingsSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <div className="mb-8">
      <h3 className="text-sm font-semibold text-dark-200 mb-1">{title}</h3>
      {description && (
        <p className="text-xs text-dark-500 mb-4">{description}</p>
      )}
      <div className="space-y-4">{children}</div>
    </div>
  );
}

interface SettingsRowProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}

function SettingsRow({ label, description, children }: SettingsRowProps) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <span className="text-sm text-dark-300">{label}</span>
        {description && (
          <p className="text-xs text-dark-500 mt-0.5">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}

function SettingsPage({ settings, onSettingsChange }: SettingsPageProps) {
  const [saveLocation, setSaveLocation] = useState(settings.defaultSaveLocation);
  const [showAdvancedRedaction, setShowAdvancedRedaction] = useState(false);

  const handleSaveLocationChange = async () => {
    const path = await window.electronAPI.openSaveDialog();
    if (path) {
      setSaveLocation(path);
      onSettingsChange({ defaultSaveLocation: path });
    }
  };

  // Handle advanced redaction style changes
  const handleAdvancedStyleChange = useCallback((newStyle: RedactionStyle) => {
    onSettingsChange({
      redactionStyleAdvanced: newStyle,
      // Also sync to legacy fields for backward compatibility
      redactionStyle: newStyle.type === 'pattern' ? 'solid' : newStyle.type as RedactionStyleLegacy,
      redactionColor: newStyle.color || '#000000',
      redactionIntensity: newStyle.intensity,
    });
  }, [onSettingsChange]);

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl font-bold text-white mb-6">Settings</h1>

        {/* Capture Settings */}
        <SettingsSection
          title="Capture"
          description="Configure keyboard shortcuts and capture behavior"
        >
          <SettingsRow label="Region Capture" description="Capture a selected region of the screen">
            <input
              type="text"
              value={settings.regionHotkey}
              readOnly
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300 w-40 text-center"
            />
          </SettingsRow>

          <SettingsRow label="Fullscreen Capture" description="Capture the entire screen">
            <input
              type="text"
              value={settings.fullscreenHotkey}
              readOnly
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300 w-40 text-center"
            />
          </SettingsRow>

          <SettingsRow label="Window Capture" description="Capture a specific window">
            <input
              type="text"
              value={settings.windowHotkey}
              readOnly
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300 w-40 text-center"
            />
          </SettingsRow>

          <SettingsRow label="Capture Delay" description="Wait before capturing">
            <select
              value={settings.captureDelay}
              onChange={(e) => onSettingsChange({ captureDelay: parseInt(e.target.value) })}
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300"
            >
              <option value={0}>No delay</option>
              <option value={3}>3 seconds</option>
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
            </select>
          </SettingsRow>
        </SettingsSection>

        {/* Detection Settings */}
        <SettingsSection
          title="Detection"
          description="Configure automatic secret detection behavior"
        >
          <SettingsRow label="Auto-detect secrets" description="Automatically scan screenshots for sensitive data">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoRedact}
                onChange={(e) => onSettingsChange({ autoRedact: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white"></div>
            </label>
          </SettingsRow>

          <SettingsRow label="Sensitivity Level" description="How aggressively to detect potential secrets">
            <select
              value={settings.sensitivityLevel}
              onChange={(e) => onSettingsChange({ sensitivityLevel: e.target.value as 'low' | 'medium' | 'high' })}
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </SettingsRow>
        </SettingsSection>

        {/* Redaction Settings */}
        <SettingsSection
          title="Redaction"
          description="Customize how sensitive data is hidden"
        >
          {/* Quick Settings Toggle */}
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-dark-700">
            <div>
              <span className="text-sm text-dark-300">Advanced Customization</span>
              <p className="text-xs text-dark-500 mt-0.5">
                Enable for full control over redaction appearance
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={showAdvancedRedaction}
                onChange={(e) => setShowAdvancedRedaction(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white"></div>
            </label>
          </div>

          {showAdvancedRedaction ? (
            /* Advanced Redaction Customizer */
            <RedactionCustomizer
              style={settings.redactionStyleAdvanced}
              onChange={handleAdvancedStyleChange}
            />
          ) : (
            /* Simple Redaction Settings */
            <>
              <SettingsRow label="Redaction Style" description="How to obscure detected secrets">
                <select
                  value={settings.redactionStyle}
                  onChange={(e) => onSettingsChange({ redactionStyle: e.target.value as RedactionStyleLegacy })}
                  className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300"
                >
                  <option value="blur">Blur</option>
                  <option value="pixelate">Pixelate</option>
                  <option value="solid">Solid Block</option>
                </select>
              </SettingsRow>

              {settings.redactionStyle === 'solid' && (
                <SettingsRow label="Block Color" description="Color for solid block redaction">
                  <input
                    type="color"
                    value={settings.redactionColor}
                    onChange={(e) => onSettingsChange({ redactionColor: e.target.value })}
                    className="w-10 h-8 bg-dark-800 border border-dark-700 rounded cursor-pointer"
                  />
                </SettingsRow>
              )}

              {settings.redactionStyle !== 'solid' && (
                <SettingsRow label="Intensity" description="Strength of blur or pixelation">
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={settings.redactionIntensity}
                      onChange={(e) => onSettingsChange({ redactionIntensity: parseInt(e.target.value) })}
                      className="w-24"
                    />
                    <span className="text-sm text-dark-400 w-6 text-center">{settings.redactionIntensity}</span>
                  </div>
                </SettingsRow>
              )}
            </>
          )}
        </SettingsSection>

        {/* Output Settings */}
        <SettingsSection
          title="Output"
          description="Configure save and export options"
        >
          <SettingsRow label="Default Save Location" description="Where to save screenshots">
            <button
              onClick={handleSaveLocationChange}
              className="px-3 py-1.5 bg-dark-800 hover:bg-dark-700 border border-dark-700 rounded text-sm text-dark-300 transition-colors"
            >
              {saveLocation ? saveLocation.slice(-30) : 'Choose folder...'}
            </button>
          </SettingsRow>

          <SettingsRow label="Image Format" description="Default format for saved images">
            <select
              value={settings.imageFormat}
              onChange={(e) => onSettingsChange({ imageFormat: e.target.value as 'png' | 'jpg' | 'webp' })}
              className="px-3 py-1.5 bg-dark-800 border border-dark-700 rounded text-sm text-dark-300"
            >
              <option value="png">PNG</option>
              <option value="jpg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
          </SettingsRow>

          <SettingsRow label="Image Quality" description="Quality for JPEG/WebP (1-100)">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={100}
                value={settings.imageQuality}
                onChange={(e) => onSettingsChange({ imageQuality: parseInt(e.target.value) })}
                className="w-24"
              />
              <span className="text-sm text-dark-400 w-8 text-center">{settings.imageQuality}%</span>
            </div>
          </SettingsRow>
        </SettingsSection>

        {/* System Settings */}
        <SettingsSection
          title="System"
          description="Application behavior settings"
        >
          <SettingsRow label="Start with Windows" description="Launch ScreenshotGuard on system startup">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.startWithWindows}
                onChange={(e) => onSettingsChange({ startWithWindows: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white"></div>
            </label>
          </SettingsRow>

          <SettingsRow label="Show Notifications" description="Display notifications after captures">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showNotifications}
                onChange={(e) => onSettingsChange({ showNotifications: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-dark-400 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500 peer-checked:after:bg-white"></div>
            </label>
          </SettingsRow>
        </SettingsSection>

        {/* About */}
        <SettingsSection title="About">
          <div className="text-center py-4">
            <div className="w-16 h-16 bg-primary-500 rounded-xl flex items-center justify-center mx-auto mb-3">
              <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white">ScreenshotGuard</h3>
            <p className="text-dark-500 text-sm">Version 1.0.0</p>
            <p className="text-dark-500 text-xs mt-2">
              Smart screen capture with automatic sensitive data detection
            </p>
          </div>
        </SettingsSection>
      </div>
    </div>
  );
}

export default SettingsPage;
