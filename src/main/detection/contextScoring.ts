/**
 * Context Scoring for ScreenshotGuard
 * Analyzes surrounding text for secret-indicating keywords
 *
 * Secrets often appear near contextual words like:
 * - "key", "secret", "password", "token"
 * - "api", "auth", "credential", "private"
 * - "bearer", "jwt", "ssh", "pgp"
 *
 * This module scores matches higher when they appear near these context words.
 */

/**
 * Context words that strongly indicate secrets
 * Organized by strength/specificity
 */
export const CONTEXT_WORDS = {
  /**
   * Highest weight - directly indicate secret storage
   */
  high: [
    'secret',
    'password',
    'passwd',
    'pwd',
    'credential',
    'credentials',
    'private',
    'private_key',
    'privatekey',
    'auth_token',
    'access_token',
    'refresh_token',
    'bearer',
    'api_secret',
    'client_secret',
    'signing_key',
    'encryption_key',
  ],

  /**
   * Medium weight - commonly associated with secrets
   */
  medium: [
    'key',
    'token',
    'api',
    'api_key',
    'apikey',
    'auth',
    'authorization',
    'authenticate',
    'authentication',
    'jwt',
    'ssh',
    'rsa',
    'pgp',
    'gpg',
    'certificate',
    'cert',
    'signing',
    'encrypt',
    'decrypt',
    'hash',
    'salt',
    'iv',
    'nonce',
    'webhook',
    'endpoint',
    'connection',
    'database',
    'db_password',
    'mysql',
    'postgres',
    'mongodb',
    'redis',
    'stripe',
    'aws',
    'azure',
    'gcp',
    'firebase',
    'supabase',
    'twilio',
    'sendgrid',
    'slack',
    'github',
    'gitlab',
  ],

  /**
   * Lower weight - might indicate secrets in certain contexts
   */
  low: [
    'config',
    'configuration',
    'env',
    'environment',
    'variable',
    'setting',
    'settings',
    'access',
    'login',
    'connect',
    'server',
    'host',
    'port',
    'user',
    'username',
    'account',
    'id',
    'identifier',
    'export',
    'import',
    'set',
    'define',
    'const',
    'var',
    'let',
  ],
};

/**
 * Weight multipliers for context word categories
 */
const WEIGHTS = {
  high: 1.0,
  medium: 0.6,
  low: 0.3,
};

/**
 * Maximum distance (in characters) to look for context words
 */
export const DEFAULT_CONTEXT_WINDOW = 50;

/**
 * Context scoring result
 */
export interface ContextScore {
  /** Overall context score (0-1) */
  score: number;
  /** Words found in context */
  foundWords: ContextWord[];
  /** Proximity score component */
  proximityScore: number;
  /** Density score component */
  densityScore: number;
  /** Whether strong context indicators were found */
  hasStrongContext: boolean;
}

/**
 * Individual context word match
 */
export interface ContextWord {
  /** The word that was found */
  word: string;
  /** Category of the word */
  category: 'high' | 'medium' | 'low';
  /** Distance from the match (in characters) */
  distance: number;
  /** Position in the full text */
  position: number;
}

/**
 * Get context score for a match at a given position in text
 *
 * @param fullText - The complete text to search for context
 * @param matchPosition - Character position of the match
 * @param matchLength - Length of the matched text
 * @param windowSize - How far to look for context words (default 50 chars)
 * @returns Context scoring result
 */
export function getContextScore(
  fullText: string,
  matchPosition: number,
  matchLength: number = 0,
  windowSize: number = DEFAULT_CONTEXT_WINDOW
): ContextScore {
  const lowerText = fullText.toLowerCase();

  // Define search window
  const windowStart = Math.max(0, matchPosition - windowSize);
  const windowEnd = Math.min(lowerText.length, matchPosition + matchLength + windowSize);
  const contextWindow = lowerText.substring(windowStart, windowEnd);

  // Find all context words in the window
  const foundWords: ContextWord[] = [];

  // Search each category
  for (const [category, words] of Object.entries(CONTEXT_WORDS)) {
    for (const word of words) {
      const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'gi');
      let match;

      while ((match = regex.exec(contextWindow)) !== null) {
        const absolutePosition = windowStart + match.index;

        // Calculate distance from the match
        let distance: number;
        if (absolutePosition < matchPosition) {
          // Before the match
          distance = matchPosition - (absolutePosition + word.length);
        } else if (absolutePosition > matchPosition + matchLength) {
          // After the match
          distance = absolutePosition - (matchPosition + matchLength);
        } else {
          // Overlapping or adjacent
          distance = 0;
        }

        foundWords.push({
          word,
          category: category as 'high' | 'medium' | 'low',
          distance: Math.max(0, distance),
          position: absolutePosition,
        });
      }
    }
  }

  // Calculate scores
  const proximityScore = calculateProximityScore(foundWords, windowSize);
  const densityScore = calculateDensityScore(foundWords, contextWindow.length);
  const hasStrongContext = foundWords.some((w) => w.category === 'high' && w.distance < 20);

  // Combined score with weights
  let score = proximityScore * 0.6 + densityScore * 0.4;

  // Bonus for strong context
  if (hasStrongContext) {
    score = Math.min(1, score + 0.2);
  }

  return {
    score: Math.round(score * 100) / 100,
    foundWords,
    proximityScore,
    densityScore,
    hasStrongContext,
  };
}

/**
 * Calculate proximity score based on distance to context words
 * Closer words contribute more
 */
function calculateProximityScore(foundWords: ContextWord[], windowSize: number): number {
  if (foundWords.length === 0) {
    return 0;
  }

  let totalScore = 0;

  for (const word of foundWords) {
    // Distance decay: closer words score higher
    const distanceRatio = 1 - word.distance / windowSize;
    const proximityWeight = Math.max(0, distanceRatio);

    // Apply category weight
    const categoryWeight = WEIGHTS[word.category];

    totalScore += proximityWeight * categoryWeight;
  }

  // Normalize to 0-1, cap at 1
  return Math.min(1, totalScore / 2);
}

/**
 * Calculate density score based on concentration of context words
 */
function calculateDensityScore(foundWords: ContextWord[], windowLength: number): number {
  if (foundWords.length === 0 || windowLength === 0) {
    return 0;
  }

  // Weight by category
  let weightedCount = 0;
  for (const word of foundWords) {
    weightedCount += WEIGHTS[word.category];
  }

  // More context words = higher density
  // Normalize: expect ~3 context words per 100 chars as "high density"
  const expectedDensity = 3 / 100;
  const actualDensity = weightedCount / windowLength;

  return Math.min(1, actualDensity / expectedDensity);
}

/**
 * Escape special regex characters
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Analyze context for multiple matches at once
 * More efficient for batch processing
 *
 * @param fullText - The complete text
 * @param matches - Array of {position, length} for each match
 * @param windowSize - Context window size
 * @returns Map of match index to context score
 */
export function batchAnalyzeContext(
  fullText: string,
  matches: Array<{ position: number; length: number }>,
  windowSize: number = DEFAULT_CONTEXT_WINDOW
): Map<number, ContextScore> {
  const results = new Map<number, ContextScore>();

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    results.set(i, getContextScore(fullText, match.position, match.length, windowSize));
  }

  return results;
}

/**
 * Quick check if text contains any high-priority context words
 * Useful for early filtering
 *
 * @param text - Text to check
 * @returns True if high-priority context words are present
 */
export function hasHighPriorityContext(text: string): boolean {
  const lowerText = text.toLowerCase();

  for (const word of CONTEXT_WORDS.high) {
    if (lowerText.includes(word)) {
      return true;
    }
  }

  return false;
}

/**
 * Get all context words found in text (without position analysis)
 * Useful for quick scanning
 *
 * @param text - Text to scan
 * @returns Array of found context words
 */
export function findContextWords(text: string): Array<{ word: string; category: string }> {
  const lowerText = text.toLowerCase();
  const found: Array<{ word: string; category: string }> = [];

  for (const [category, words] of Object.entries(CONTEXT_WORDS)) {
    for (const word of words) {
      const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'gi');
      if (regex.test(lowerText)) {
        found.push({ word, category });
      }
    }
  }

  return found;
}

/**
 * Calculate a quick context score without detailed analysis
 * Faster but less precise than getContextScore
 *
 * @param text - Text to analyze
 * @returns Simple 0-1 score
 */
export function getQuickContextScore(text: string): number {
  const found = findContextWords(text);

  if (found.length === 0) {
    return 0;
  }

  let score = 0;
  for (const { category } of found) {
    score += WEIGHTS[category as keyof typeof WEIGHTS] || 0;
  }

  return Math.min(1, score / 3);
}
