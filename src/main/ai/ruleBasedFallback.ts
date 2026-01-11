/**
 * Rule-Based Fallback AI System
 *
 * Provides helpful responses when Ollama is not available.
 * Uses keyword matching and pre-written responses for common questions.
 * 100% local - no cloud dependencies.
 */

import { AIContext, AIResponse, INDUSTRY_PATTERNS, SuggestedAction } from '../../shared/aiTypes';

interface ResponseRule {
  keywords: string[];
  patterns?: RegExp[];
  response: string;
  suggestedActions?: SuggestedAction[];
  priority: number;
}

// Pre-defined response rules ordered by priority
const RESPONSE_RULES: ResponseRule[] = [
  // Pattern-related questions
  {
    keywords: ['add', 'custom', 'pattern', 'create pattern', 'new pattern'],
    patterns: [/how.*(add|create).*(pattern|regex)/i, /add.*custom/i],
    priority: 10,
    response: `To add custom patterns in ScreenshotGuard:

1. **Navigate to Patterns**: Click the "Patterns" icon in the sidebar (or press the patterns hotkey)
2. **Click "Add Pattern"**: Look for the "+" or "Add Pattern" button
3. **Fill in the details**:
   - **Name**: Give your pattern a descriptive name (e.g., "Internal Project Code")
   - **Type**: Select the category (API Key, Token, Custom, etc.)
   - **Regex**: Enter your regular expression pattern
   - **Description**: Add helpful context for what this pattern detects

**Tips for writing regex patterns:**
- Use \\b for word boundaries
- Use (?:...) for non-capturing groups
- Test your pattern on sample data first
- Start simple and refine as needed

**Example patterns:**
- Project codes: \`PROJ-\\d{4,6}\`
- Internal IDs: \`INT-[A-Z]{2}-\\d{6}\`
- Custom tokens: \`tok_[a-zA-Z0-9]{24,}\``,
    suggestedActions: [
      { id: 'go-patterns', label: 'Go to Patterns', action: 'navigate:patterns' },
      { id: 'view-examples', label: 'View Pattern Examples', action: 'show:pattern-examples' },
    ],
  },

  // Blur vs Pixelate
  {
    keywords: ['blur', 'pixelate', 'difference', 'vs', 'versus', 'compare', 'solid'],
    patterns: [/blur.*pixelate/i, /difference.*(blur|pixelate)/i, /(blur|pixelate|solid).*(vs|versus|or|compare)/i],
    priority: 10,
    response: `**Redaction Styles Comparison:**

**Blur** (Gaussian Blur)
- Creates a smooth, out-of-focus effect
- Best for: Screenshots that need to look professional
- Intensity 1-3: Light blur, shape still visible
- Intensity 7-10: Heavy blur, completely obscured
- Pros: Natural look, reversible feel for reviewers
- Cons: Very low intensity might still be readable

**Pixelate** (Mosaic)
- Creates a blocky, mosaic effect
- Best for: Technical documentation, demos
- Intensity 1-3: Large visible blocks
- Intensity 7-10: Tiny blocks, nearly solid
- Pros: Classic redaction look, clearly intentional
- Cons: Can look less polished

**Solid** (Color Fill)
- Completely covers area with a solid color
- Best for: Maximum security, compliance screenshots
- The redaction color can be customized
- Pros: Impossible to reverse, clean look
- Cons: Obvious redaction, loses context

**Recommendation:** Use **Blur (5-7)** for most cases. Use **Solid** for highly sensitive data like passwords or private keys.`,
    suggestedActions: [
      { id: 'go-settings', label: 'Change Redaction Style', action: 'navigate:settings' },
      { id: 'try-blur', label: 'Try Blur Effect', action: 'set:redactionStyle:blur' },
    ],
  },

  // Hotkey/Keyboard shortcuts
  {
    keywords: ['hotkey', 'keyboard', 'shortcut', 'keybind', 'key combination', 'ctrl', 'alt'],
    patterns: [/set.*hotkey/i, /keyboard.*shortcut/i, /change.*key/i],
    priority: 9,
    response: `**Setting Up Keyboard Shortcuts:**

ScreenshotGuard uses global hotkeys that work even when the app is minimized.

**Default Hotkeys:**
- **Ctrl+Shift+S**: Quick capture (region selection)
- **Ctrl+Shift+W**: Capture active window
- **Ctrl+Shift+F**: Capture full screen

**To change hotkeys:**
1. Go to **Settings** (gear icon in sidebar)
2. Find the **Hotkeys** section
3. Click on the hotkey you want to change
4. Press your desired key combination
5. The new hotkey is saved automatically

**Tips:**
- Use combinations with Ctrl, Alt, or Shift to avoid conflicts
- Avoid common shortcuts like Ctrl+C, Ctrl+V
- Test hotkeys while using other apps to ensure they work globally

**Troubleshooting:**
- If a hotkey doesn't work, another app might be using it
- Try a different combination
- Restart ScreenshotGuard if changes don't apply`,
    suggestedActions: [
      { id: 'go-settings', label: 'Go to Settings', action: 'navigate:settings' },
    ],
  },

  // Automatic detection
  {
    keywords: ['automatic', 'detection', 'detect', 'scan', 'find', 'recognize', 'ocr', 'text'],
    patterns: [/how.*detect/i, /automatic.*work/i, /find.*secret/i],
    priority: 8,
    response: `**How Automatic Detection Works:**

ScreenshotGuard uses a multi-step process to find sensitive data:

**1. Text Recognition (OCR)**
- Scans your screenshot for readable text
- Works on any captured image
- Processes text in multiple orientations

**2. Pattern Matching**
- Compares detected text against your enabled patterns
- Uses regex (regular expressions) for flexible matching
- Built-in patterns cover common secrets:
  - API keys (AWS, Google, Stripe, etc.)
  - Passwords and tokens
  - Credit card numbers
  - Social Security Numbers
  - Email addresses and phone numbers

**3. Confidence Scoring**
- Each match gets a confidence score (0-100%)
- Higher scores = more likely to be actual sensitive data
- Sensitivity level affects the threshold:
  - **Low**: Only high-confidence matches (fewer false positives)
  - **Medium**: Balanced approach (recommended)
  - **High**: Catches more, may have false positives

**4. Visual Highlighting**
- Detected items are highlighted on your screenshot
- Click to select/deselect individual matches
- Apply redaction to all or selected items`,
    suggestedActions: [
      { id: 'view-patterns', label: 'View Enabled Patterns', action: 'navigate:patterns' },
      { id: 'adjust-sensitivity', label: 'Adjust Sensitivity', action: 'navigate:settings' },
    ],
  },

  // Sensitivity level
  {
    keywords: ['sensitivity', 'level', 'threshold', 'low', 'medium', 'high', 'false positive'],
    patterns: [/sensitivity.*affect/i, /what.*sensitivity/i, /change.*sensitivity/i],
    priority: 8,
    response: `**Understanding Sensitivity Levels:**

Sensitivity controls how aggressively ScreenshotGuard detects potential secrets.

**Low Sensitivity**
- Only flags high-confidence matches (90%+)
- Fewer detections, but very accurate
- Best for: Experienced users who know what to look for
- Might miss some edge cases

**Medium Sensitivity** (Recommended)
- Balanced approach (70%+ confidence)
- Good detection with manageable false positives
- Best for: Most users and use cases
- Default setting

**High Sensitivity**
- Catches more potential secrets (50%+ confidence)
- More false positives (safe strings flagged)
- Best for: Highly sensitive environments
- Review each detection carefully

**When to adjust:**
- Getting too many false positives? → Lower sensitivity
- Worried about missing secrets? → Raise sensitivity
- Working with unusual formats? → Try high + custom patterns

**Pro tip:** Start with Medium, then adjust based on your specific screenshots and data types.`,
    suggestedActions: [
      { id: 'go-settings', label: 'Change Sensitivity', action: 'navigate:settings' },
    ],
  },

  // Industry patterns
  {
    keywords: ['industry', 'healthcare', 'finance', 'legal', 'hipaa', 'pci', 'compliance', 'recommend'],
    patterns: [/what.*pattern.*should/i, /pattern.*for.*(my|our)/i, /industry.*pattern/i],
    priority: 9,
    response: generateIndustryResponse(),
    suggestedActions: [
      { id: 'go-patterns', label: 'Configure Patterns', action: 'navigate:patterns' },
    ],
  },

  // Save and export
  {
    keywords: ['save', 'export', 'download', 'file', 'format', 'png', 'jpg', 'jpeg'],
    patterns: [/save.*image/i, /export.*screenshot/i, /file.*format/i],
    priority: 7,
    response: `**Saving and Exporting Screenshots:**

**Quick Save:**
- Press **Ctrl+S** after redacting
- Or click the **Save** button in the toolbar

**Save Options:**
- **PNG**: Best quality, larger file size (default)
- **JPG/JPEG**: Smaller files, slight quality loss
- **WebP**: Modern format, good compression

**Changing Default Format:**
1. Go to Settings
2. Find "Image Format" option
3. Select your preferred format
4. Set quality level (1-100 for JPG/WebP)

**Save Location:**
- Set a default save folder in Settings
- Or choose location each time with "Save As"

**Copy to Clipboard:**
- Click the clipboard icon to copy
- Paste directly into emails, docs, chat apps
- Works with the redacted version`,
    suggestedActions: [
      { id: 'go-settings', label: 'Set Save Location', action: 'navigate:settings' },
    ],
  },

  // Privacy and security
  {
    keywords: ['privacy', 'secure', 'security', 'cloud', 'online', 'data', 'upload', 'local'],
    patterns: [/is.*secure/i, /data.*go/i, /upload.*cloud/i, /privacy/i],
    priority: 10,
    response: `**Privacy & Security in ScreenshotGuard:**

**100% Local Processing**
- All detection runs on YOUR device
- No screenshots are uploaded anywhere
- No cloud services or internet required
- Your data never leaves your computer

**What stays local:**
- All captured screenshots
- Pattern matching and OCR
- Redaction processing
- Settings and preferences
- This AI assistant (uses Ollama or local rules)

**Data Storage:**
- Screenshots: Only saved where YOU choose
- Settings: Stored in your user profile
- Patterns: Local configuration file
- Nothing is transmitted externally

**For Enterprise/Compliance:**
- Air-gapped environments: Fully supported
- HIPAA/PCI/SOC2: No data exposure risk
- Audit-friendly: All processing is local and auditable

**Trust verification:**
- Open source (verify the code yourself)
- No network calls for core functionality
- No analytics or telemetry`,
    suggestedActions: [],
  },

  // Getting started / help
  {
    keywords: ['start', 'begin', 'help', 'tutorial', 'guide', 'how to use', 'first'],
    patterns: [/get.*started/i, /how.*use/i, /first.*time/i, /new.*user/i],
    priority: 5,
    response: `**Getting Started with ScreenshotGuard:**

**Step 1: Take a Screenshot**
- Press **Ctrl+Shift+S** for region selection
- Or use the capture button in the app
- Choose: Region, Window, or Full Screen

**Step 2: Review Detections**
- Sensitive data is automatically highlighted
- Click items to select/deselect for redaction
- Review the detection list on the right

**Step 3: Apply Redaction**
- Click "Redact Selected" or "Redact All"
- Choose style: Blur, Pixelate, or Solid
- Adjust intensity if needed

**Step 4: Save or Share**
- Save to file (Ctrl+S)
- Copy to clipboard for quick sharing
- Both options use the redacted version

**Customize:**
- Add custom patterns for your data types
- Adjust sensitivity level
- Set up your preferred hotkeys

**Need more help?**
Ask me about specific features!`,
    suggestedActions: [
      { id: 'capture', label: 'Take Screenshot', action: 'trigger:capture' },
      { id: 'go-patterns', label: 'View Patterns', action: 'navigate:patterns' },
      { id: 'go-settings', label: 'Open Settings', action: 'navigate:settings' },
    ],
  },

  // Regex help
  {
    keywords: ['regex', 'regular expression', 'pattern syntax', 'escape', 'match'],
    patterns: [/regex.*help/i, /write.*pattern/i, /regular.*expression/i],
    priority: 7,
    response: `**Regex Pattern Writing Guide:**

**Basic Syntax:**
- \`\\d\` - Any digit (0-9)
- \`\\w\` - Word character (a-z, A-Z, 0-9, _)
- \`\\s\` - Whitespace
- \`.\` - Any character
- \`+\` - One or more
- \`*\` - Zero or more
- \`?\` - Optional (zero or one)
- \`{n}\` - Exactly n times
- \`{n,m}\` - Between n and m times

**Common Patterns:**
- API Key: \`[A-Za-z0-9]{32,}\`
- Token: \`[a-zA-Z0-9_-]{20,}\`
- UUID: \`[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\`
- Email: \`[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}\`
- Phone: \`\\+?\\d{1,3}[-.\\s]?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}\`

**Tips:**
- Use \`\\b\` for word boundaries
- Escape special chars: \`. * + ? [ ] ( ) { } \\ ^ $ |\`
- Test patterns at regex101.com before adding
- Start broad, then narrow down`,
    suggestedActions: [
      { id: 'go-patterns', label: 'Add New Pattern', action: 'navigate:patterns' },
    ],
  },
];

function generateIndustryResponse(): string {
  let response = `**Industry-Specific Pattern Recommendations:**\n\n`;

  for (const industry of INDUSTRY_PATTERNS) {
    response += `**${industry.industry}**\n`;
    response += `${industry.description}\n`;
    response += `Recommended patterns:\n`;
    for (const pattern of industry.patterns) {
      response += `- ${pattern}\n`;
    }
    response += `\n`;
  }

  response += `**To enable industry patterns:**\n`;
  response += `1. Go to Patterns page\n`;
  response += `2. Enable/disable patterns based on your needs\n`;
  response += `3. Add custom patterns for organization-specific data\n`;

  return response;
}

// Default fallback for unmatched queries
const DEFAULT_RESPONSE: AIResponse = {
  content: `I'm your local AI assistant for ScreenshotGuard. I can help you with:

- **Adding custom patterns** - Learn how to create regex patterns
- **Redaction styles** - Understand blur vs pixelate vs solid
- **Hotkeys** - Set up keyboard shortcuts
- **Detection settings** - Configure sensitivity levels
- **Industry patterns** - Get recommendations for your field
- **Privacy** - Learn about local-only processing

What would you like to know more about?`,
  source: 'fallback',
  suggestedActions: [
    { id: 'patterns', label: 'Pattern Help', action: 'ask:How do I add custom patterns?' },
    { id: 'redaction', label: 'Redaction Styles', action: 'ask:What\'s the difference between blur and pixelate?' },
    { id: 'settings', label: 'Settings Help', action: 'navigate:settings' },
  ],
};

/**
 * Calculate match score for a query against a rule
 */
function calculateMatchScore(query: string, rule: ResponseRule): number {
  const lowerQuery = query.toLowerCase();
  let score = 0;

  // Check keyword matches
  for (const keyword of rule.keywords) {
    if (lowerQuery.includes(keyword.toLowerCase())) {
      score += 10;
    }
  }

  // Check pattern matches (higher weight)
  if (rule.patterns) {
    for (const pattern of rule.patterns) {
      if (pattern.test(query)) {
        score += 25;
      }
    }
  }

  // Apply priority multiplier
  score *= (1 + rule.priority / 20);

  return score;
}

/**
 * Get response using rule-based matching
 */
export function getRuleBasedResponse(query: string, context?: AIContext): AIResponse {
  let bestMatch: ResponseRule | null = null;
  let bestScore = 0;

  for (const rule of RESPONSE_RULES) {
    const score = calculateMatchScore(query, rule);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = rule;
    }
  }

  // Require minimum score to use a rule
  if (bestMatch && bestScore >= 10) {
    let response = bestMatch.response;

    // Add context-aware additions if available
    if (context) {
      if (context.currentView === 'patterns' && bestMatch.keywords.includes('pattern')) {
        response += `\n\n*Tip: You're already on the Patterns page - look for the "Add Pattern" button!*`;
      }
      if (context.currentView === 'settings' && bestMatch.keywords.includes('hotkey')) {
        response += `\n\n*Tip: You're on the Settings page - scroll to the Hotkeys section!*`;
      }
    }

    return {
      content: response,
      source: 'fallback',
      suggestedActions: bestMatch.suggestedActions,
    };
  }

  return DEFAULT_RESPONSE;
}

/**
 * Get pattern suggestions based on user description
 */
export function getPatternSuggestions(description: string): string[] {
  const suggestions: string[] = [];
  const lower = description.toLowerCase();

  // Industry-based suggestions
  for (const industry of INDUSTRY_PATTERNS) {
    if (lower.includes(industry.industry.toLowerCase())) {
      suggestions.push(...industry.patterns);
    }
  }

  // Keyword-based suggestions
  if (lower.includes('api') || lower.includes('key')) {
    suggestions.push('API Keys', 'Bearer Tokens', 'Secret Keys');
  }
  if (lower.includes('password') || lower.includes('credential')) {
    suggestions.push('Passwords', 'Connection Strings', 'Auth Tokens');
  }
  if (lower.includes('personal') || lower.includes('pii')) {
    suggestions.push('SSN', 'Email Addresses', 'Phone Numbers', 'Credit Cards');
  }
  if (lower.includes('medical') || lower.includes('health')) {
    suggestions.push('Patient IDs', 'Medical Record Numbers', 'Prescription Numbers');
  }
  if (lower.includes('bank') || lower.includes('financial')) {
    suggestions.push('Account Numbers', 'Routing Numbers', 'Credit Card Numbers');
  }

  // Remove duplicates
  return [...new Set(suggestions)];
}
