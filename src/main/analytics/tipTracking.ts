/**
 * Local tip and feature tracking analytics for ScreenshotGuard
 * All data is stored locally - no telemetry or external services
 */

import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

// Analytics data structure
export interface TipAnalytics {
  // Tip interaction tracking
  tips: {
    shown: Record<string, TipShownEvent[]>;
    dismissed: Record<string, TipDismissedEvent[]>;
    learnMoreClicked: Record<string, number>;
  };

  // Feature usage tracking
  features: {
    usage: Record<string, FeatureUsageEvent[]>;
    lastUsed: Record<string, number>;
    totalCounts: Record<string, number>;
  };

  // Help interaction tracking
  help: {
    searchQueries: SearchQueryEvent[];
    topicsViewed: Record<string, number>;
    tourCompleted: boolean;
    tourSkippedAt?: number;
  };

  // Session data
  sessions: {
    total: number;
    firstSession: number;
    lastSession: number;
    averageDuration: number;
  };

  // Meta
  version: string;
  lastUpdated: number;
}

interface TipShownEvent {
  timestamp: number;
  page: string;
}

interface TipDismissedEvent {
  timestamp: number;
  action: 'dismiss' | 'learn-more' | 'auto';
}

interface FeatureUsageEvent {
  timestamp: number;
  context?: string;
}

interface SearchQueryEvent {
  query: string;
  timestamp: number;
  resultsCount: number;
}

// Default analytics state
const defaultAnalytics: TipAnalytics = {
  tips: {
    shown: {},
    dismissed: {},
    learnMoreClicked: {},
  },
  features: {
    usage: {},
    lastUsed: {},
    totalCounts: {},
  },
  help: {
    searchQueries: [],
    topicsViewed: {},
    tourCompleted: false,
  },
  sessions: {
    total: 0,
    firstSession: 0,
    lastSession: 0,
    averageDuration: 0,
  },
  version: '1.0.0',
  lastUpdated: Date.now(),
};

// Analytics file path
function getAnalyticsPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'tip-analytics.json');
}

// Load analytics from disk
export function loadAnalytics(): TipAnalytics {
  try {
    const filePath = getAnalyticsPath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(data);
      // Merge with defaults to handle missing fields from older versions
      return {
        ...defaultAnalytics,
        ...parsed,
        tips: { ...defaultAnalytics.tips, ...parsed.tips },
        features: { ...defaultAnalytics.features, ...parsed.features },
        help: { ...defaultAnalytics.help, ...parsed.help },
        sessions: { ...defaultAnalytics.sessions, ...parsed.sessions },
      };
    }
  } catch (error) {
    console.error('Failed to load tip analytics:', error);
  }
  return { ...defaultAnalytics };
}

// Save analytics to disk
export function saveAnalytics(analytics: TipAnalytics): void {
  try {
    const filePath = getAnalyticsPath();
    const dir = path.dirname(filePath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    analytics.lastUpdated = Date.now();
    fs.writeFileSync(filePath, JSON.stringify(analytics, null, 2), 'utf-8');
  } catch (error) {
    console.error('Failed to save tip analytics:', error);
  }
}

// Analytics tracker class
export class TipTracker {
  private analytics: TipAnalytics;
  private sessionStart: number;
  private saveDebounceTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.analytics = loadAnalytics();
    this.sessionStart = Date.now();
    this.trackSessionStart();
  }

  // Track a new session
  private trackSessionStart(): void {
    const now = Date.now();
    this.analytics.sessions.total += 1;

    if (this.analytics.sessions.firstSession === 0) {
      this.analytics.sessions.firstSession = now;
    }

    // Calculate new average duration
    if (this.analytics.sessions.total > 1 && this.analytics.sessions.lastSession > 0) {
      const lastDuration = now - this.analytics.sessions.lastSession;
      const { averageDuration, total } = this.analytics.sessions;
      this.analytics.sessions.averageDuration =
        (averageDuration * (total - 1) + lastDuration) / total;
    }

    this.analytics.sessions.lastSession = now;
    this.debouncedSave();
  }

  // Track when a tip is shown
  trackTipShown(tipId: string, page: string): void {
    if (!this.analytics.tips.shown[tipId]) {
      this.analytics.tips.shown[tipId] = [];
    }

    this.analytics.tips.shown[tipId].push({
      timestamp: Date.now(),
      page,
    });

    this.debouncedSave();
  }

  // Track when a tip is dismissed
  trackTipDismissed(tipId: string, action: 'dismiss' | 'learn-more' | 'auto' = 'dismiss'): void {
    if (!this.analytics.tips.dismissed[tipId]) {
      this.analytics.tips.dismissed[tipId] = [];
    }

    this.analytics.tips.dismissed[tipId].push({
      timestamp: Date.now(),
      action,
    });

    if (action === 'learn-more') {
      this.analytics.tips.learnMoreClicked[tipId] =
        (this.analytics.tips.learnMoreClicked[tipId] || 0) + 1;
    }

    this.debouncedSave();
  }

  // Track feature usage
  trackFeatureUse(feature: string, context?: string): void {
    const now = Date.now();

    if (!this.analytics.features.usage[feature]) {
      this.analytics.features.usage[feature] = [];
    }

    // Keep only last 100 events per feature to prevent unbounded growth
    if (this.analytics.features.usage[feature].length >= 100) {
      this.analytics.features.usage[feature].shift();
    }

    this.analytics.features.usage[feature].push({
      timestamp: now,
      context,
    });

    this.analytics.features.lastUsed[feature] = now;
    this.analytics.features.totalCounts[feature] =
      (this.analytics.features.totalCounts[feature] || 0) + 1;

    this.debouncedSave();
  }

  // Track help search queries
  trackHelpSearch(query: string, resultsCount: number): void {
    // Keep only last 50 searches
    if (this.analytics.help.searchQueries.length >= 50) {
      this.analytics.help.searchQueries.shift();
    }

    this.analytics.help.searchQueries.push({
      query,
      timestamp: Date.now(),
      resultsCount,
    });

    this.debouncedSave();
  }

  // Track help topic views
  trackTopicView(topicId: string): void {
    this.analytics.help.topicsViewed[topicId] =
      (this.analytics.help.topicsViewed[topicId] || 0) + 1;

    this.debouncedSave();
  }

  // Track tour completion
  trackTourCompleted(): void {
    this.analytics.help.tourCompleted = true;
    this.debouncedSave();
  }

  // Track tour skip
  trackTourSkipped(step: number): void {
    this.analytics.help.tourSkippedAt = step;
    this.debouncedSave();
  }

  // Get analytics summary for insights
  getAnalyticsSummary(): {
    isNewUser: boolean;
    sessionsCount: number;
    topFeatures: Array<{ feature: string; count: number }>;
    topHelpTopics: Array<{ topic: string; views: number }>;
    mostDismissedTips: Array<{ tip: string; count: number }>;
    tourStatus: 'completed' | 'skipped' | 'not-started';
    daysSinceFirstUse: number;
  } {
    const { tips, features, help, sessions } = this.analytics;

    // Calculate top features
    const topFeatures = Object.entries(features.totalCounts)
      .map(([feature, count]) => ({ feature, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Calculate top help topics
    const topHelpTopics = Object.entries(help.topicsViewed)
      .map(([topic, views]) => ({ topic, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);

    // Calculate most dismissed tips
    const mostDismissedTips = Object.entries(tips.dismissed)
      .map(([tip, events]) => ({ tip, count: events.length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Tour status
    let tourStatus: 'completed' | 'skipped' | 'not-started' = 'not-started';
    if (help.tourCompleted) {
      tourStatus = 'completed';
    } else if (help.tourSkippedAt !== undefined) {
      tourStatus = 'skipped';
    }

    // Days since first use
    const daysSinceFirstUse = sessions.firstSession
      ? Math.floor((Date.now() - sessions.firstSession) / (1000 * 60 * 60 * 24))
      : 0;

    return {
      isNewUser: sessions.total <= 3,
      sessionsCount: sessions.total,
      topFeatures,
      topHelpTopics,
      mostDismissedTips,
      tourStatus,
      daysSinceFirstUse,
    };
  }

  // Get feature usage count
  getFeatureUsageCount(feature: string): number {
    return this.analytics.features.totalCounts[feature] || 0;
  }

  // Check if tip was shown before
  wasTipShown(tipId: string): boolean {
    return (this.analytics.tips.shown[tipId]?.length || 0) > 0;
  }

  // Check if tip was dismissed
  wasTipDismissed(tipId: string): boolean {
    return (this.analytics.tips.dismissed[tipId]?.length || 0) > 0;
  }

  // Get suggested tips based on usage patterns
  getSuggestedTips(): string[] {
    const { features, tips } = this.analytics;
    const suggested: string[] = [];

    // Suggest pattern tips if user hasn't customized patterns
    if (!this.getFeatureUsageCount('add-custom-pattern') && this.getFeatureUsageCount('capture') >= 10) {
      suggested.push('patterns-customize');
    }

    // Suggest keyboard shortcuts if user uses mouse frequently
    if (!this.getFeatureUsageCount('hotkey-capture') && this.getFeatureUsageCount('button-capture') >= 5) {
      suggested.push('keyboard-shortcuts');
    }

    // Suggest auto-redact if user manually redacts frequently
    if (
      !this.getFeatureUsageCount('enable-auto-redact') &&
      this.getFeatureUsageCount('manual-redact') >= 10
    ) {
      suggested.push('auto-redact-suggestion');
    }

    // Filter out already dismissed tips
    return suggested.filter((tipId) => !this.wasTipDismissed(tipId));
  }

  // Reset all analytics
  reset(): void {
    this.analytics = { ...defaultAnalytics, sessions: { ...defaultAnalytics.sessions } };
    this.sessionStart = Date.now();
    this.analytics.sessions.firstSession = this.sessionStart;
    this.analytics.sessions.lastSession = this.sessionStart;
    this.analytics.sessions.total = 1;
    saveAnalytics(this.analytics);
  }

  // Export analytics for debugging
  exportAnalytics(): TipAnalytics {
    return { ...this.analytics };
  }

  // Debounced save to prevent excessive disk writes
  private debouncedSave(): void {
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
    }

    this.saveDebounceTimer = setTimeout(() => {
      saveAnalytics(this.analytics);
      this.saveDebounceTimer = null;
    }, 1000);
  }

  // Force save (call on app quit)
  forceSave(): void {
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
      this.saveDebounceTimer = null;
    }
    saveAnalytics(this.analytics);
  }
}

// Singleton instance
let tracker: TipTracker | null = null;

export function getTipTracker(): TipTracker {
  if (!tracker) {
    tracker = new TipTracker();
  }
  return tracker;
}

// Initialize tracker (call in main process startup)
export function initializeTipTracking(): TipTracker {
  return getTipTracker();
}

// Cleanup tracker (call on app quit)
export function cleanupTipTracking(): void {
  if (tracker) {
    tracker.forceSave();
    tracker = null;
  }
}
