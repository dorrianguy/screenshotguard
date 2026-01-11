import Store from 'electron-store';
import { AppSettings, defaultSettings, SecretPattern, RecentCapture, DriveCredentials, DriveStoredTokens, SlackConfig, SlackChannel } from '../shared/types';
import { builtInPatterns } from './patterns';

interface OnboardingState {
  completed: boolean;
  completedAt: number | null;
  selectedBundle: string | null;
}

interface StoreSchema {
  settings: AppSettings;
  patterns: SecretPattern[];
  recentCaptures: RecentCapture[];
  onboarding: OnboardingState;
  driveCredentials: DriveCredentials | null;
  driveTokens: DriveStoredTokens | null;
  slackConfig: SlackConfig | null;
  recentSlackChannels: SlackChannel[];
}

// Lazy-initialized store - only created after electron.app is ready
let _store: Store<StoreSchema> | null = null;

function getStore(): Store<StoreSchema> {
  if (!_store) {
    _store = new Store<StoreSchema>({
      defaults: {
        settings: defaultSettings,
        patterns: builtInPatterns,
        recentCaptures: [],
        onboarding: {
          completed: false,
          completedAt: null,
          selectedBundle: null,
        },
        driveCredentials: null,
        driveTokens: null,
        slackConfig: null,
        recentSlackChannels: [],
      },
    });
  }
  return _store;
}

// Settings
export function getSettings(): AppSettings {
  return getStore().get('settings');
}

export function setSettings(settings: Partial<AppSettings>): AppSettings {
  const current = getStore().get('settings');
  const updated = { ...current, ...settings };
  getStore().set('settings', updated);
  return updated;
}

export function resetSettings(): AppSettings {
  getStore().set('settings', defaultSettings);
  return defaultSettings;
}

// Patterns
export function getPatterns(): SecretPattern[] {
  return getStore().get('patterns');
}

export function setPatterns(patterns: SecretPattern[]): void {
  getStore().set('patterns', patterns);
}

export function addPattern(pattern: SecretPattern): SecretPattern[] {
  const patterns = getStore().get('patterns');
  patterns.push(pattern);
  getStore().set('patterns', patterns);
  return patterns;
}

export function deletePattern(id: string): SecretPattern[] {
  const patterns = getStore().get('patterns');
  const filtered = patterns.filter(p => p.id !== id || p.builtIn);
  getStore().set('patterns', filtered);
  return filtered;
}

export function updatePattern(id: string, updates: Partial<SecretPattern>): SecretPattern[] {
  const patterns = getStore().get('patterns');
  const index = patterns.findIndex(p => p.id === id);
  if (index !== -1) {
    patterns[index] = { ...patterns[index], ...updates };
    getStore().set('patterns', patterns);
  }
  return patterns;
}

// Get only custom (non-built-in) patterns
export function getCustomPatterns(): SecretPattern[] {
  const patterns = getStore().get('patterns');
  return patterns.filter(p => !p.builtIn);
}

// Get only built-in patterns
export function getBuiltInPatterns(): SecretPattern[] {
  const patterns = getStore().get('patterns');
  return patterns.filter(p => p.builtIn);
}

// Bulk import patterns (skips duplicates by name)
export function importPatterns(newPatterns: SecretPattern[]): { imported: number; skipped: number; patterns: SecretPattern[] } {
  const patterns = getStore().get('patterns');
  const existingNames = new Set(patterns.map(p => p.name.toLowerCase()));

  let imported = 0;
  let skipped = 0;

  for (const pattern of newPatterns) {
    if (!existingNames.has(pattern.name.toLowerCase())) {
      patterns.push({ ...pattern, builtIn: false });
      existingNames.add(pattern.name.toLowerCase());
      imported++;
    } else {
      skipped++;
    }
  }

  getStore().set('patterns', patterns);
  return { imported, skipped, patterns };
}

// Reset patterns to built-in only (removes all custom patterns)
export function resetPatternsToBuiltIn(): SecretPattern[] {
  getStore().set('patterns', builtInPatterns);
  return builtInPatterns;
}

// Recent Captures
const MAX_RECENT_CAPTURES = 20;

export function getRecentCaptures(): RecentCapture[] {
  return getStore().get('recentCaptures');
}

export function addRecentCapture(capture: RecentCapture): RecentCapture[] {
  const captures = getStore().get('recentCaptures');
  captures.unshift(capture);
  if (captures.length > MAX_RECENT_CAPTURES) {
    captures.pop();
  }
  getStore().set('recentCaptures', captures);
  return captures;
}

export function deleteRecentCapture(id: string): RecentCapture[] {
  const captures = getStore().get('recentCaptures');
  const filtered = captures.filter(c => c.id !== id);
  getStore().set('recentCaptures', filtered);
  return filtered;
}

export function clearRecentCaptures(): void {
  getStore().set('recentCaptures', []);
}

// Onboarding
export function getOnboardingState(): OnboardingState {
  return getStore().get('onboarding');
}

export function completeOnboarding(bundle: string | null = null): OnboardingState {
  const state: OnboardingState = {
    completed: true,
    completedAt: Date.now(),
    selectedBundle: bundle,
  };
  getStore().set('onboarding', state);
  return state;
}

export function resetOnboarding(): OnboardingState {
  const state: OnboardingState = {
    completed: false,
    completedAt: null,
    selectedBundle: null,
  };
  getStore().set('onboarding', state);
  return state;
}

// Google Drive Credentials
export function getDriveCredentials(): DriveCredentials | null {
  return getStore().get('driveCredentials');
}

export function setDriveCredentials(credentials: DriveCredentials): void {
  getStore().set('driveCredentials', credentials);
}

export function clearDriveCredentials(): void {
  getStore().set('driveCredentials', null);
}

// Google Drive Tokens
export function getDriveTokens(): DriveStoredTokens | null {
  return getStore().get('driveTokens');
}

export function setDriveTokens(tokens: DriveStoredTokens): void {
  getStore().set('driveTokens', tokens);
}

export function clearDriveTokens(): void {
  getStore().set('driveTokens', null);
}

// Slack Configuration
export function getSlackConfig(): SlackConfig | null {
  return getStore().get('slackConfig');
}

export function setSlackConfig(config: SlackConfig): void {
  getStore().set('slackConfig', config);
}

export function clearSlackConfig(): void {
  getStore().set('slackConfig', null);
}

// Recent Slack Channels
const MAX_RECENT_SLACK_CHANNELS = 5;

export function getRecentSlackChannels(): SlackChannel[] {
  return getStore().get('recentSlackChannels');
}

export function addRecentSlackChannel(channel: SlackChannel): SlackChannel[] {
  const channels = getStore().get('recentSlackChannels');
  // Remove if already exists
  const filtered = channels.filter(c => c.id !== channel.id);
  // Add to front
  filtered.unshift(channel);
  // Keep only MAX_RECENT_SLACK_CHANNELS
  if (filtered.length > MAX_RECENT_SLACK_CHANNELS) {
    filtered.pop();
  }
  getStore().set('recentSlackChannels', filtered);
  return filtered;
}

export function clearRecentSlackChannels(): void {
  getStore().set('recentSlackChannels', []);
}
