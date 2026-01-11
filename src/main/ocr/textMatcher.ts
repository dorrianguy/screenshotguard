/**
 * Text Matcher for ScreenshotGuard
 * Matches secret patterns against OCR results with bounding box support
 */

import { SecretPattern, SensitiveDataType } from '../../shared/types';
import {
  OCRResult,
  OCRWord,
  OCRBoundingBox,
  OCRSecretMatch,
  OCRSecretFindResult,
} from './ocrTypes';

/**
 * Context words that boost confidence when found near a potential secret
 */
const CONTEXT_BOOST_WORDS: Record<string, string[]> = {
  api_key: ['api', 'key', 'apikey', 'api_key', 'secret', 'access', 'token'],
  password: ['password', 'passwd', 'pwd', 'pass', 'secret', 'credential', 'auth'],
  token: ['token', 'bearer', 'jwt', 'auth', 'authentication', 'access', 'session'],
  email: ['email', 'mail', 'contact', 'address', 'to', 'from', 'cc', 'bcc'],
  phone: ['phone', 'tel', 'telephone', 'mobile', 'cell', 'call', 'contact'],
  ssn: ['ssn', 'social', 'security', 'number', 'ssn#', 'ss#'],
  credit_card: ['card', 'credit', 'debit', 'visa', 'mastercard', 'amex', 'payment'],
  private_key: ['private', 'key', 'rsa', 'pem', 'ssh', 'certificate', 'cert'],
  connection_string: ['connection', 'database', 'db', 'mongo', 'postgres', 'mysql', 'redis'],
  webhook: ['webhook', 'hook', 'callback', 'url', 'endpoint'],
  wallet: ['wallet', 'crypto', 'bitcoin', 'ethereum', 'seed', 'mnemonic', 'recovery'],
  financial: ['bank', 'account', 'iban', 'swift', 'routing', 'aba'],
  healthcare: ['patient', 'medical', 'health', 'mrn', 'hipaa', 'dea'],
  identity: ['passport', 'license', 'id', 'national', 'insurance', 'sin', 'nino'],
  custom: [],
};

/**
 * Get context boost factor based on surrounding words
 */
function getContextBoost(
  type: SensitiveDataType,
  surroundingWords: string[]
): number {
  const boostWords = CONTEXT_BOOST_WORDS[type] || [];
  if (boostWords.length === 0) return 0;

  const lowerWords = surroundingWords.map((w) => w.toLowerCase());
  let matchCount = 0;

  for (const word of lowerWords) {
    if (boostWords.some((bw) => word.includes(bw) || bw.includes(word))) {
      matchCount++;
    }
  }

  // Max boost of 0.15 for strong context
  return Math.min(matchCount * 0.05, 0.15);
}

/**
 * Combine multiple bounding boxes into one enclosing box
 */
function combineBoundingBoxes(boxes: OCRBoundingBox[]): OCRBoundingBox {
  if (boxes.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  if (boxes.length === 1) {
    return { ...boxes[0] };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Find OCR words that correspond to a text match position
 */
function findMatchingWords(
  matchText: string,
  matchStart: number,
  matchEnd: number,
  fullText: string,
  words: OCRWord[]
): { words: OCRWord[]; boxes: OCRBoundingBox[] } {
  const matchedWords: OCRWord[] = [];
  const matchedBoxes: OCRBoundingBox[] = [];

  // Build a position map: character position -> word index
  let charPos = 0;
  const wordPositions: { word: OCRWord; start: number; end: number }[] = [];

  // Reconstruct text positions from words
  // This is approximate since OCR text may have spacing differences
  for (const word of words) {
    const wordStart = fullText.indexOf(word.text, charPos);
    if (wordStart !== -1) {
      wordPositions.push({
        word,
        start: wordStart,
        end: wordStart + word.text.length,
      });
      charPos = wordStart + word.text.length;
    }
  }

  // Find words that overlap with the match
  for (const wp of wordPositions) {
    // Check if this word overlaps with the match range
    if (wp.start < matchEnd && wp.end > matchStart) {
      matchedWords.push(wp.word);
      matchedBoxes.push(wp.word.bbox);
    }
  }

  // Fallback: try substring matching if position-based matching fails
  if (matchedWords.length === 0) {
    const matchLower = matchText.toLowerCase().replace(/\s+/g, '');
    let accumulated = '';

    for (const word of words) {
      const wordLower = word.text.toLowerCase();
      if (matchLower.includes(wordLower) || wordLower.includes(matchLower.slice(0, 10))) {
        accumulated += wordLower;
        matchedWords.push(word);
        matchedBoxes.push(word.bbox);

        if (accumulated.length >= matchLower.length) break;
      }
    }
  }

  return { words: matchedWords, boxes: matchedBoxes };
}

/**
 * Get surrounding context words for a match
 */
function getSurroundingWords(
  matchStart: number,
  matchEnd: number,
  words: OCRWord[],
  fullText: string,
  radius: number = 5
): string[] {
  const contextWords: string[] = [];
  let charPos = 0;
  let matchIndex = -1;

  // Find approximate word indices
  for (let i = 0; i < words.length; i++) {
    const wordPos = fullText.indexOf(words[i].text, charPos);
    if (wordPos !== -1) {
      if (wordPos <= matchStart && matchStart < wordPos + words[i].text.length) {
        matchIndex = i;
      }
      charPos = wordPos + words[i].text.length;
    }
  }

  if (matchIndex >= 0) {
    // Get words before and after
    const startIdx = Math.max(0, matchIndex - radius);
    const endIdx = Math.min(words.length - 1, matchIndex + radius);

    for (let i = startIdx; i <= endIdx; i++) {
      if (i !== matchIndex) {
        contextWords.push(words[i].text);
      }
    }
  }

  return contextWords;
}

/**
 * Mask sensitive text for display
 */
function maskSensitiveText(text: string, type: SensitiveDataType): string {
  switch (type) {
    case 'api_key':
    case 'token':
      if (text.length > 12) {
        return `${text.substring(0, 8)}...${text.substring(text.length - 4)}`;
      }
      return text.substring(0, 4) + '****';

    case 'password':
      return '********';

    case 'email':
      const atIndex = text.indexOf('@');
      if (atIndex > 2) {
        return `${text.substring(0, 2)}***${text.substring(atIndex)}`;
      }
      return '***@***.***';

    case 'phone':
      return text.replace(/\d(?=\d{4})/g, '*');

    case 'ssn':
      return '***-**-' + text.slice(-4);

    case 'credit_card':
      return '**** **** **** ' + text.slice(-4);

    case 'private_key':
      return '-----[PRIVATE KEY]-----';

    case 'connection_string':
      return text.replace(/:([^:@]+)@/, ':****@');

    case 'webhook':
      const urlMatch = text.match(/^(https?:\/\/[^/]+)/);
      if (urlMatch) {
        return urlMatch[1] + '/****';
      }
      return '****';

    case 'wallet':
      if (text.length > 16) {
        return `${text.substring(0, 6)}...${text.substring(text.length - 4)}`;
      }
      return '****';

    default:
      if (text.length > 8) {
        return `${text.substring(0, 4)}...`;
      }
      return '****';
  }
}

/**
 * Stitch multi-line secrets that may span across OCR lines
 */
function stitchMultiLineSecrets(
  ocrResult: OCRResult,
  pattern: SecretPattern
): { text: string; words: OCRWord[] }[] {
  const results: { text: string; words: OCRWord[] }[] = [];

  // For patterns that commonly span lines (like private keys, connection strings)
  const multiLineTypes: SensitiveDataType[] = ['private_key', 'connection_string'];

  if (!multiLineTypes.includes(pattern.type)) {
    return results;
  }

  // Try to match across consecutive lines
  for (let i = 0; i < ocrResult.lines.length - 1; i++) {
    // Combine current line with next line(s)
    let combinedText = ocrResult.lines[i].text;
    const combinedWords = [...ocrResult.lines[i].words];

    for (let j = i + 1; j < Math.min(i + 3, ocrResult.lines.length); j++) {
      combinedText += ' ' + ocrResult.lines[j].text;
      combinedWords.push(...ocrResult.lines[j].words);

      // Try to match the combined text
      try {
        const regex = new RegExp(pattern.regex, 'gi');
        const match = regex.exec(combinedText);

        if (match) {
          results.push({
            text: match[0],
            words: combinedWords,
          });
        }
      } catch {
        // Invalid regex, skip
      }
    }
  }

  return results;
}

/**
 * Find all secrets in OCR results matching the provided patterns
 */
export function findSecretsInOCR(
  ocrResult: OCRResult,
  patterns: SecretPattern[]
): OCRSecretFindResult {
  const startTime = Date.now();
  const matches: OCRSecretMatch[] = [];
  const enabledPatterns = patterns.filter((p) => p.enabled);

  const fullText = ocrResult.text;
  const words = ocrResult.words;

  for (const pattern of enabledPatterns) {
    try {
      const regex = new RegExp(pattern.regex, 'gi');
      let match: RegExpExecArray | null;

      // Find all matches in the full text
      while ((match = regex.exec(fullText)) !== null) {
        const matchText = match[0];
        const matchStart = match.index;
        const matchEnd = matchStart + matchText.length;

        // Find the OCR words corresponding to this match
        const { words: matchedWords, boxes } = findMatchingWords(
          matchText,
          matchStart,
          matchEnd,
          fullText,
          words
        );

        // Skip if we couldn't find bounding boxes
        if (boxes.length === 0) continue;

        // Get surrounding context words
        const contextWords = getSurroundingWords(
          matchStart,
          matchEnd,
          words,
          fullText
        );

        // Calculate confidence
        const avgOCRConfidence =
          matchedWords.length > 0
            ? matchedWords.reduce((sum, w) => sum + w.confidence, 0) / matchedWords.length
            : 50;

        const contextBoost = getContextBoost(pattern.type, contextWords);
        const basePatternConfidence = pattern.severity === 'high' ? 0.85 :
                                       pattern.severity === 'medium' ? 0.7 : 0.6;
        const patternConfidence = Math.min(basePatternConfidence + contextBoost, 1.0);
        const combinedConfidence = (avgOCRConfidence / 100) * patternConfidence;

        matches.push({
          patternId: pattern.id,
          patternName: pattern.name,
          matchedText: matchText,
          maskedText: maskSensitiveText(matchText, pattern.type),
          boundingBoxes: boxes,
          combinedBounds: combineBoundingBoxes(boxes),
          ocrConfidence: avgOCRConfidence,
          patternConfidence,
          combinedConfidence,
          textPosition: {
            start: matchStart,
            end: matchEnd,
          },
          contextWords,
        });
      }

      // Also try multi-line stitching for certain pattern types
      const stitched = stitchMultiLineSecrets(ocrResult, pattern);
      for (const { text: stitchedText, words: stitchedWords } of stitched) {
        // Check if we already found this match
        const alreadyFound = matches.some(
          (m) => m.patternId === pattern.id && m.matchedText === stitchedText
        );
        if (alreadyFound) continue;

        const boxes = stitchedWords.map((w) => w.bbox);
        const avgOCRConfidence =
          stitchedWords.reduce((sum, w) => sum + w.confidence, 0) / stitchedWords.length;

        matches.push({
          patternId: pattern.id,
          patternName: pattern.name,
          matchedText: stitchedText,
          maskedText: maskSensitiveText(stitchedText, pattern.type),
          boundingBoxes: boxes,
          combinedBounds: combineBoundingBoxes(boxes),
          ocrConfidence: avgOCRConfidence,
          patternConfidence: pattern.severity === 'high' ? 0.8 : 0.65,
          combinedConfidence: (avgOCRConfidence / 100) * 0.75,
          textPosition: {
            start: ocrResult.text.indexOf(stitchedText),
            end: ocrResult.text.indexOf(stitchedText) + stitchedText.length,
          },
        });
      }
    } catch (error) {
      console.error(`[TextMatcher] Invalid regex in pattern ${pattern.name}:`, error);
    }
  }

  // Deduplicate overlapping matches (keep higher confidence)
  const dedupedMatches = deduplicateMatches(matches);

  return {
    matches: dedupedMatches,
    processingTime: Date.now() - startTime,
    textLength: fullText.length,
    patternsChecked: enabledPatterns.length,
  };
}

/**
 * Remove overlapping matches, keeping the one with higher confidence
 */
function deduplicateMatches(matches: OCRSecretMatch[]): OCRSecretMatch[] {
  const result: OCRSecretMatch[] = [];

  for (const match of matches) {
    let isDuplicate = false;

    for (let i = 0; i < result.length; i++) {
      const existing = result[i];

      // Check for significant overlap in bounding boxes
      const overlapX = Math.max(
        0,
        Math.min(
          match.combinedBounds.x + match.combinedBounds.width,
          existing.combinedBounds.x + existing.combinedBounds.width
        ) - Math.max(match.combinedBounds.x, existing.combinedBounds.x)
      );
      const overlapY = Math.max(
        0,
        Math.min(
          match.combinedBounds.y + match.combinedBounds.height,
          existing.combinedBounds.y + existing.combinedBounds.height
        ) - Math.max(match.combinedBounds.y, existing.combinedBounds.y)
      );
      const overlapArea = overlapX * overlapY;

      const matchArea = match.combinedBounds.width * match.combinedBounds.height;
      const existingArea = existing.combinedBounds.width * existing.combinedBounds.height;

      // Also check text overlap
      const textOverlap =
        (match.textPosition.start < existing.textPosition.end &&
          match.textPosition.end > existing.textPosition.start);

      // If significant overlap (>50% of smaller area) or text overlap
      if (overlapArea > 0.5 * Math.min(matchArea, existingArea) || textOverlap) {
        isDuplicate = true;
        // Keep the one with higher confidence
        if (match.combinedConfidence > existing.combinedConfidence) {
          result[i] = match;
        }
        break;
      }
    }

    if (!isDuplicate) {
      result.push(match);
    }
  }

  return result;
}

/**
 * Quick check if text likely contains secrets (for pre-filtering)
 */
export function quickSecretCheck(text: string): boolean {
  // Quick heuristics for common secret patterns
  const quickPatterns = [
    /[A-Z]{4}[0-9A-Z]{16,}/,  // AWS-like keys
    /ghp_[a-zA-Z0-9]{36}/,   // GitHub PAT
    /sk_live_/,               // Stripe keys
    /-----BEGIN/,             // Private keys
    /password\s*[:=]/i,       // Password assignments
    /api[_-]?key\s*[:=]/i,   // API key assignments
    /mongodb(\+srv)?:\/\//,   // MongoDB connection strings
    /postgres(ql)?:\/\//,     // PostgreSQL connection strings
  ];

  return quickPatterns.some((pattern) => pattern.test(text));
}

export default findSecretsInOCR;
