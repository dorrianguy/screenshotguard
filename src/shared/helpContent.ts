// Help content types and data for ScreenshotGuard contextual help system

export interface HelpTopic {
  id: string;
  title: string;
  shortDescription: string;
  fullContent: string;
  relatedTopics: string[];
  keywords: string[];
  category: HelpCategory;
  keyboardShortcut?: string;
}

export type HelpCategory =
  | 'getting-started'
  | 'capture'
  | 'detection'
  | 'redaction'
  | 'patterns'
  | 'settings'
  | 'keyboard-shortcuts'
  | 'troubleshooting';

export interface ContextualTip {
  id: string;
  title: string;
  message: string;
  triggerCondition: TipTrigger;
  dismissible: boolean;
  showOnce: boolean;
  priority: 'low' | 'medium' | 'high';
  category: HelpCategory;
  learnMoreTopicId?: string;
}

export type TipTrigger =
  | { type: 'first-visit'; page: string }
  | { type: 'feature-use'; feature: string; count: number }
  | { type: 'idle'; page: string; durationMs: number }
  | { type: 'action'; action: string }
  | { type: 'error'; errorType: string };

export interface TooltipContent {
  elementId: string;
  title: string;
  description: string;
  keyboardShortcut?: string;
  learnMoreTopicId?: string;
}

// Keyboard shortcuts reference
export const keyboardShortcuts = {
  capture: {
    region: 'Ctrl+Shift+S',
    fullscreen: 'Ctrl+Shift+F',
    window: 'Ctrl+Shift+W',
  },
  general: {
    help: 'F1',
    settings: 'Ctrl+,',
    newCapture: 'Ctrl+N',
    save: 'Ctrl+S',
    copy: 'Ctrl+C',
    undo: 'Ctrl+Z',
    redo: 'Ctrl+Shift+Z',
  },
  redaction: {
    selectAll: 'Ctrl+A',
    deselectAll: 'Escape',
    applyRedaction: 'Enter',
    toggleRedaction: 'Space',
  },
} as const;

// Comprehensive help topics
export const helpTopics: HelpTopic[] = [
  // Getting Started
  {
    id: 'what-is-screenshotguard',
    title: 'What is ScreenshotGuard?',
    shortDescription: 'Learn about ScreenshotGuard and its purpose',
    fullContent: `ScreenshotGuard is a privacy-focused screenshot tool that automatically detects and redacts sensitive information before you share your screenshots.

**Key Features:**
- Automatic detection of API keys, passwords, tokens, and personal data
- OCR-powered text recognition works in any application
- Multiple redaction styles: blur, pixelate, or solid block
- Customizable detection patterns for your specific needs
- Keyboard shortcuts for quick capture

**Why use ScreenshotGuard?**
Sharing screenshots containing sensitive data is a common security mistake. ScreenshotGuard helps you catch and redact secrets before they're exposed, protecting both you and your organization.`,
    relatedTopics: ['first-capture', 'detection-explained', 'redaction-styles'],
    keywords: ['introduction', 'about', 'overview', 'purpose', 'features'],
    category: 'getting-started',
  },
  {
    id: 'first-capture',
    title: 'Taking Your First Capture',
    shortDescription: 'Learn how to capture your first screenshot',
    fullContent: `**Quick Start Guide**

1. **Full Screen Capture**
   - Click the "New Capture" button in the sidebar, or
   - Press Ctrl+Shift+F anywhere

2. **Region Selection**
   - Press Ctrl+Shift+S to select a specific area
   - Click and drag to select the region you want

3. **Window Capture**
   - Press Ctrl+Shift+W to capture a specific window
   - Click on the window you want to capture

**After Capture:**
ScreenshotGuard automatically scans your screenshot for sensitive data. Detected items will be highlighted and listed in the panel. You can then review and redact them before saving.`,
    relatedTopics: ['capture-modes', 'keyboard-shortcuts-overview', 'auto-detection'],
    keywords: ['start', 'begin', 'first', 'capture', 'screenshot', 'how to'],
    category: 'getting-started',
    keyboardShortcut: 'Ctrl+Shift+S',
  },

  // Capture
  {
    id: 'capture-modes',
    title: 'Capture Modes',
    shortDescription: 'Different ways to capture screenshots',
    fullContent: `**ScreenshotGuard offers three capture modes:**

**Full Screen (Ctrl+Shift+F)**
Captures your entire screen, including all visible windows and the desktop.

**Region Selection (Ctrl+Shift+S)**
Opens an overlay where you can click and drag to select exactly the area you want to capture. Perfect for capturing just a portion of a window or document.

**Window Capture (Ctrl+Shift+W)**
Captures a specific application window. After pressing the shortcut, click on the window you want to capture.

**Capture Delay**
You can set a delay (3, 5, or 10 seconds) in Settings to give yourself time to set up the screen before capture.`,
    relatedTopics: ['capture-delay', 'keyboard-shortcuts-overview', 'first-capture'],
    keywords: ['mode', 'region', 'fullscreen', 'window', 'area', 'select'],
    category: 'capture',
    keyboardShortcut: 'Ctrl+Shift+S',
  },
  {
    id: 'capture-delay',
    title: 'Capture Delay',
    shortDescription: 'Set a timer before capturing',
    fullContent: `**Using Capture Delay**

Sometimes you need to set up your screen before taking a capture. The delay feature gives you time to:
- Open dropdown menus
- Show tooltips or hover states
- Navigate to a specific view
- Position windows

**Setting the Delay:**
1. Go to Settings
2. Find "Capture Delay" option
3. Choose: No delay, 3 seconds, 5 seconds, or 10 seconds

A countdown will appear on screen when you trigger a capture.`,
    relatedTopics: ['capture-modes', 'settings-overview'],
    keywords: ['delay', 'timer', 'countdown', 'wait', 'seconds'],
    category: 'capture',
  },

  // Detection
  {
    id: 'detection-explained',
    title: 'How Detection Works',
    shortDescription: 'Understanding the automatic secret detection',
    fullContent: `**Automatic Secret Detection**

ScreenshotGuard uses a combination of OCR (Optical Character Recognition) and pattern matching to find sensitive data in your screenshots.

**Detection Process:**
1. **Text Extraction** - OCR extracts all visible text from your screenshot
2. **Pattern Matching** - The text is scanned against known secret patterns
3. **Confidence Scoring** - Each match is given a confidence score
4. **Highlighting** - Detected secrets are highlighted on the image

**What We Detect:**
- API keys (AWS, Stripe, GitHub, etc.)
- Passwords and tokens
- Private keys and certificates
- Personal data (SSN, credit cards, phone numbers)
- Database connection strings
- And more via custom patterns

**Sensitivity Levels:**
- **Low**: Only high-confidence matches
- **Medium**: Balanced detection (recommended)
- **High**: Catches more potential secrets, may have false positives`,
    relatedTopics: ['sensitivity-levels', 'custom-patterns', 'false-positives'],
    keywords: ['detect', 'find', 'secret', 'scan', 'ocr', 'automatic'],
    category: 'detection',
  },
  {
    id: 'sensitivity-levels',
    title: 'Sensitivity Levels',
    shortDescription: 'Adjusting detection sensitivity',
    fullContent: `**Detection Sensitivity**

Control how aggressively ScreenshotGuard searches for sensitive data.

**Low Sensitivity**
- Only detects obvious, high-confidence matches
- Fewer false positives
- May miss some edge cases
- Best for: Experienced users who want minimal interruption

**Medium Sensitivity (Recommended)**
- Balanced approach
- Catches most secrets with reasonable accuracy
- Good balance of safety and convenience
- Best for: Most users

**High Sensitivity**
- Maximum detection
- Flags anything that might be sensitive
- More false positives to review
- Best for: High-security environments, compliance needs

**Changing Sensitivity:**
Go to Settings > Detection > Sensitivity Level`,
    relatedTopics: ['detection-explained', 'false-positives', 'settings-overview'],
    keywords: ['sensitivity', 'level', 'aggressive', 'detect', 'threshold'],
    category: 'detection',
  },
  {
    id: 'false-positives',
    title: 'Handling False Positives',
    shortDescription: 'Managing incorrect detections',
    fullContent: `**False Positives**

Sometimes ScreenshotGuard may flag text that isn't actually sensitive. This is called a false positive.

**Why False Positives Happen:**
- Text that looks like a pattern (e.g., product codes that resemble API keys)
- Generic text matching broad patterns
- High sensitivity settings

**How to Handle False Positives:**
1. **Ignore Individual Match**: Click the X on the detection to dismiss it
2. **Adjust Sensitivity**: Lower the sensitivity in Settings
3. **Disable Pattern**: If a specific pattern causes many false positives, disable it in Detection Patterns

**Remember:** It's better to have some false positives than to miss actual secrets. When in doubt, redact it.`,
    relatedTopics: ['sensitivity-levels', 'custom-patterns', 'detection-explained'],
    keywords: ['false', 'positive', 'wrong', 'incorrect', 'mistake', 'ignore'],
    category: 'detection',
  },

  // Redaction
  {
    id: 'redaction-styles',
    title: 'Redaction Styles',
    shortDescription: 'Different ways to hide sensitive data',
    fullContent: `**Redaction Styles**

ScreenshotGuard offers three ways to redact sensitive information:

**Blur**
Applies a gaussian blur to the area, making text unreadable while maintaining the general visual context. Best for professional screenshots where you want a clean look.

**Pixelate**
Replaces the area with large pixels. A classic redaction style that clearly indicates something is hidden.

**Solid Block**
Covers the area with a solid color. Most secure option - completely removes any visual information. You can customize the color.

**Choosing a Style:**
Go to Settings > Redaction > Style

**Adjusting Intensity:**
For blur and pixelate, you can adjust the intensity (1-10) to control how much the content is obscured.`,
    relatedTopics: ['applying-redaction', 'redaction-color', 'settings-overview'],
    keywords: ['blur', 'pixelate', 'block', 'style', 'cover', 'hide'],
    category: 'redaction',
  },
  {
    id: 'applying-redaction',
    title: 'Applying Redaction',
    shortDescription: 'How to redact detected secrets',
    fullContent: `**Applying Redaction**

**Automatic Redaction**
When "Auto Redact" is enabled in Settings, detected secrets are automatically redacted. You can review and undo specific redactions before saving.

**Manual Redaction**
1. Review detected items in the detection panel
2. Click on an item to see it highlighted on the image
3. Use the toggle to redact or unredact each item
4. Press Enter or click "Apply" when ready

**Batch Operations**
- **Select All**: Ctrl+A to select all detections
- **Redact Selected**: Apply redaction to all selected items
- **Clear All**: Remove all redactions and start fresh

**Custom Regions**
You can also manually draw redaction boxes on areas not automatically detected. Click and drag on the image preview to create custom redaction regions.`,
    relatedTopics: ['redaction-styles', 'auto-redact', 'custom-redaction'],
    keywords: ['apply', 'redact', 'hide', 'mask', 'manual', 'automatic'],
    category: 'redaction',
  },
  {
    id: 'auto-redact',
    title: 'Auto-Redaction',
    shortDescription: 'Automatic redaction of detected secrets',
    fullContent: `**Auto-Redaction Feature**

When enabled, ScreenshotGuard automatically applies redaction to all detected sensitive data as soon as a screenshot is captured.

**Benefits:**
- Faster workflow - no need to manually select each item
- Safer default - secrets are hidden by default
- Still reviewable - you can undo specific redactions

**Enabling Auto-Redact:**
Go to Settings > Redaction > Enable "Auto-redact detected secrets"

**Review Process:**
Even with auto-redact enabled, always review before saving:
1. Check the detection list for accuracy
2. Unredact any false positives
3. Add any custom redactions for missed items
4. Save when satisfied`,
    relatedTopics: ['applying-redaction', 'sensitivity-levels', 'false-positives'],
    keywords: ['auto', 'automatic', 'redact', 'enable', 'default'],
    category: 'redaction',
  },

  // Patterns
  {
    id: 'custom-patterns',
    title: 'Custom Detection Patterns',
    shortDescription: 'Create your own detection rules',
    fullContent: `**Custom Detection Patterns**

Add your own regex patterns to detect domain-specific sensitive data.

**Creating a Custom Pattern:**
1. Go to Detection Patterns
2. Click "Add Pattern"
3. Enter:
   - **Name**: Descriptive name for the pattern
   - **Type**: Category (api_key, password, custom, etc.)
   - **Regex**: Regular expression to match
   - **Description**: What this pattern catches

**Example Patterns:**
- Internal API: \`MYAPP-[A-Z0-9]{16}\`
- Employee ID: \`EMP-\d{6}\`
- Internal URLs: \`https?://internal\\.company\\.com/.*\`

**Tips:**
- Test your regex before adding
- Use non-greedy matches (\`.*?\` instead of \`.*\`)
- Consider word boundaries (\`\\b\`)
- Escape special characters

**Managing Patterns:**
- Enable/disable patterns individually
- Built-in patterns cannot be deleted but can be disabled
- Export/import pattern sets (coming soon)`,
    relatedTopics: ['built-in-patterns', 'detection-explained', 'patterns-page'],
    keywords: ['custom', 'pattern', 'regex', 'add', 'create', 'rule'],
    category: 'patterns',
  },
  {
    id: 'built-in-patterns',
    title: 'Built-in Patterns',
    shortDescription: 'Pre-configured detection patterns',
    fullContent: `**Built-in Detection Patterns**

ScreenshotGuard includes patterns for common sensitive data types:

**Cloud & Infrastructure**
- AWS Access Keys and Secret Keys
- Google Cloud API Keys
- Azure Connection Strings
- Stripe API Keys
- GitHub Tokens

**Personal Data**
- Social Security Numbers
- Credit Card Numbers
- Phone Numbers
- Email Addresses

**Authentication**
- Bearer Tokens
- JWT Tokens
- OAuth Tokens
- Private Keys (RSA, SSH)

**Database**
- Connection Strings
- Database URLs
- MongoDB URIs

**Each Pattern Includes:**
- Name and description
- Severity level (low, medium, high)
- Category for organization
- Enable/disable toggle

Built-in patterns are regularly updated. Custom patterns take priority if there's a conflict.`,
    relatedTopics: ['custom-patterns', 'sensitivity-levels', 'patterns-page'],
    keywords: ['built-in', 'default', 'pattern', 'included', 'preset'],
    category: 'patterns',
  },

  // Settings
  {
    id: 'settings-overview',
    title: 'Settings Overview',
    shortDescription: 'Configure ScreenshotGuard to your needs',
    fullContent: `**Settings Overview**

Access settings via the sidebar or Ctrl+,

**Capture Settings**
- Keyboard shortcuts for different capture modes
- Capture delay (0, 3, 5, 10 seconds)
- Default save location

**Detection Settings**
- Sensitivity level (low, medium, high)
- Enable/disable specific detection types

**Redaction Settings**
- Redaction style (blur, pixelate, solid)
- Auto-redact toggle
- Intensity level (1-10)
- Block color (for solid style)

**Output Settings**
- Image format (PNG, JPG, WebP)
- Quality (1-100)
- Default filename pattern

**General Settings**
- Start with Windows
- Show notifications
- Minimize to tray`,
    relatedTopics: ['keyboard-shortcuts-overview', 'sensitivity-levels', 'redaction-styles'],
    keywords: ['settings', 'configure', 'options', 'preferences', 'customize'],
    category: 'settings',
    keyboardShortcut: 'Ctrl+,',
  },
  {
    id: 'keyboard-shortcuts-overview',
    title: 'Keyboard Shortcuts',
    shortDescription: 'All keyboard shortcuts reference',
    fullContent: `**Keyboard Shortcuts**

**Capture**
- \`Ctrl+Shift+S\` - Region selection capture
- \`Ctrl+Shift+F\` - Full screen capture
- \`Ctrl+Shift+W\` - Window capture

**General**
- \`F1\` - Open help
- \`Ctrl+,\` - Open settings
- \`Ctrl+N\` - New capture
- \`Ctrl+S\` - Save current image
- \`Ctrl+C\` - Copy to clipboard

**Editing**
- \`Ctrl+Z\` - Undo
- \`Ctrl+Shift+Z\` - Redo
- \`Ctrl+A\` - Select all detections
- \`Escape\` - Deselect all
- \`Space\` - Toggle redaction on selected
- \`Enter\` - Apply all redactions

**Customizing Shortcuts:**
Go to Settings > Keyboard to customize the capture shortcuts.`,
    relatedTopics: ['first-capture', 'capture-modes', 'settings-overview'],
    keywords: ['keyboard', 'shortcut', 'hotkey', 'keybind', 'key', 'ctrl'],
    category: 'keyboard-shortcuts',
  },

  // Troubleshooting
  {
    id: 'ocr-not-working',
    title: 'OCR Not Detecting Text',
    shortDescription: 'Troubleshooting text detection issues',
    fullContent: `**OCR Not Detecting Text**

If ScreenshotGuard isn't detecting text in your screenshots:

**Check Image Quality**
- Ensure text is clearly visible and not too small
- Higher resolution captures work better
- Very small or blurry text may not be detected

**Check Contrast**
- Low contrast text (light gray on white) is harder to detect
- Standard dark text on light backgrounds works best

**Check Language**
- Currently supports Latin character sets
- Other scripts may have limited support

**Try These Solutions:**
1. Increase capture resolution in Settings
2. Capture a larger region around the text
3. Ensure the text isn't obscured by overlays

**Still Not Working?**
- Check if the detection patterns are enabled
- Try increasing sensitivity level
- Make sure auto-detection is enabled`,
    relatedTopics: ['detection-explained', 'sensitivity-levels', 'troubleshooting-general'],
    keywords: ['ocr', 'text', 'detect', 'not working', 'issue', 'problem'],
    category: 'troubleshooting',
  },
  {
    id: 'troubleshooting-general',
    title: 'General Troubleshooting',
    shortDescription: 'Common issues and solutions',
    fullContent: `**General Troubleshooting**

**Hotkeys Not Working**
- Check if another app is using the same shortcut
- Try running ScreenshotGuard as administrator
- Verify shortcuts in Settings

**App Won't Start**
- Check system tray for minimized app
- Try restarting the application
- Check for conflicting software

**Capture Is Black or Corrupted**
- GPU driver issue - try updating drivers
- Disable hardware acceleration if available
- Try a different capture mode

**High Memory Usage**
- Clear capture history
- Reduce capture quality in settings
- Restart the application periodically

**Settings Not Saving**
- Run as administrator
- Check disk space
- Verify write permissions to app folder`,
    relatedTopics: ['ocr-not-working', 'settings-overview'],
    keywords: ['troubleshoot', 'problem', 'issue', 'help', 'fix', 'not working'],
    category: 'troubleshooting',
  },
];

// Contextual tips that appear based on user actions
export const contextualTips: ContextualTip[] = [
  {
    id: 'welcome-first-capture',
    title: 'Ready to capture!',
    message: 'Press Ctrl+Shift+S to quickly capture a region, or click "New Capture" to get started.',
    triggerCondition: { type: 'first-visit', page: 'home' },
    dismissible: true,
    showOnce: true,
    priority: 'high',
    category: 'getting-started',
    learnMoreTopicId: 'first-capture',
  },
  {
    id: 'patterns-customize',
    title: 'Did you know?',
    message: 'You can add custom detection patterns for your company\'s internal secrets and identifiers.',
    triggerCondition: { type: 'first-visit', page: 'patterns' },
    dismissible: true,
    showOnce: true,
    priority: 'medium',
    category: 'patterns',
    learnMoreTopicId: 'custom-patterns',
  },
  {
    id: 'settings-hotkeys',
    title: 'Customize your workflow',
    message: 'You can change keyboard shortcuts to match your preferred workflow in the Keyboard section.',
    triggerCondition: { type: 'first-visit', page: 'settings' },
    dismissible: true,
    showOnce: true,
    priority: 'medium',
    category: 'settings',
    learnMoreTopicId: 'keyboard-shortcuts-overview',
  },
  {
    id: 'first-detection',
    title: 'Secrets detected!',
    message: 'We found potential sensitive data. Review each item and click to toggle redaction. Press Enter to apply all.',
    triggerCondition: { type: 'action', action: 'first-detection' },
    dismissible: true,
    showOnce: true,
    priority: 'high',
    category: 'detection',
    learnMoreTopicId: 'applying-redaction',
  },
  {
    id: 'multiple-captures',
    title: 'Pro tip',
    message: 'You can use Ctrl+Shift+F for full screen or Ctrl+Shift+W for window capture for faster workflows.',
    triggerCondition: { type: 'feature-use', feature: 'capture', count: 5 },
    dismissible: true,
    showOnce: true,
    priority: 'low',
    category: 'capture',
    learnMoreTopicId: 'capture-modes',
  },
  {
    id: 'redaction-undo',
    title: 'Did you know?',
    message: 'You can undo redactions with Ctrl+Z if you accidentally redacted something.',
    triggerCondition: { type: 'feature-use', feature: 'redact', count: 3 },
    dismissible: true,
    showOnce: true,
    priority: 'low',
    category: 'redaction',
    learnMoreTopicId: 'applying-redaction',
  },
  {
    id: 'false-positive-help',
    title: 'Too many detections?',
    message: 'If you\'re seeing many false positives, try lowering the sensitivity level in Settings.',
    triggerCondition: { type: 'feature-use', feature: 'dismiss-detection', count: 5 },
    dismissible: true,
    showOnce: true,
    priority: 'medium',
    category: 'detection',
    learnMoreTopicId: 'false-positives',
  },
  {
    id: 'idle-help-reminder',
    title: 'Need help?',
    message: 'Press F1 at any time to open the help documentation.',
    triggerCondition: { type: 'idle', page: 'capture', durationMs: 30000 },
    dismissible: true,
    showOnce: false,
    priority: 'low',
    category: 'getting-started',
  },
  {
    id: 'auto-redact-suggestion',
    title: 'Automate your workflow',
    message: 'Enable auto-redact in Settings to automatically hide detected secrets on capture.',
    triggerCondition: { type: 'feature-use', feature: 'manual-redact', count: 10 },
    dismissible: true,
    showOnce: true,
    priority: 'medium',
    category: 'redaction',
    learnMoreTopicId: 'auto-redact',
  },
];

// Tooltip content for UI elements
export const tooltipContent: Record<string, TooltipContent> = {
  'new-capture-btn': {
    elementId: 'new-capture-btn',
    title: 'New Capture',
    description: 'Capture a new screenshot. Automatically detects and highlights sensitive data.',
    keyboardShortcut: 'Ctrl+Shift+S',
    learnMoreTopicId: 'first-capture',
  },
  'detection-list': {
    elementId: 'detection-list',
    title: 'Detected Secrets',
    description: 'Items that may contain sensitive data. Click to toggle redaction for each item.',
    learnMoreTopicId: 'detection-explained',
  },
  'redaction-style': {
    elementId: 'redaction-style',
    title: 'Redaction Style',
    description: 'Choose how sensitive data is hidden: blur, pixelate, or solid block.',
    learnMoreTopicId: 'redaction-styles',
  },
  'sensitivity-level': {
    elementId: 'sensitivity-level',
    title: 'Detection Sensitivity',
    description: 'Controls how aggressively ScreenshotGuard searches for secrets. Higher = more detections, more false positives.',
    learnMoreTopicId: 'sensitivity-levels',
  },
  'auto-redact': {
    elementId: 'auto-redact',
    title: 'Auto-Redact',
    description: 'Automatically apply redaction to all detected secrets when capturing.',
    learnMoreTopicId: 'auto-redact',
  },
  'patterns-list': {
    elementId: 'patterns-list',
    title: 'Detection Patterns',
    description: 'Regex patterns used to identify sensitive data. Enable, disable, or add your own.',
    learnMoreTopicId: 'custom-patterns',
  },
  'save-btn': {
    elementId: 'save-btn',
    title: 'Save Image',
    description: 'Save the screenshot with all redactions applied.',
    keyboardShortcut: 'Ctrl+S',
  },
  'copy-btn': {
    elementId: 'copy-btn',
    title: 'Copy to Clipboard',
    description: 'Copy the redacted image to clipboard for easy pasting.',
    keyboardShortcut: 'Ctrl+C',
  },
  'apply-all-btn': {
    elementId: 'apply-all-btn',
    title: 'Apply All Redactions',
    description: 'Apply redaction to all detected items at once.',
    keyboardShortcut: 'Enter',
  },
  'capture-delay': {
    elementId: 'capture-delay',
    title: 'Capture Delay',
    description: 'Wait before capturing to set up your screen (e.g., open menus).',
    learnMoreTopicId: 'capture-delay',
  },
};

// Helper functions
export function getTopicById(id: string): HelpTopic | undefined {
  return helpTopics.find((topic) => topic.id === id);
}

export function searchHelpTopics(query: string): HelpTopic[] {
  const lowerQuery = query.toLowerCase().trim();
  if (!lowerQuery) return helpTopics;

  return helpTopics
    .filter((topic) => {
      const searchText = [
        topic.title,
        topic.shortDescription,
        topic.fullContent,
        ...topic.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return searchText.includes(lowerQuery);
    })
    .sort((a, b) => {
      // Prioritize title matches
      const aTitle = a.title.toLowerCase().includes(lowerQuery) ? 1 : 0;
      const bTitle = b.title.toLowerCase().includes(lowerQuery) ? 1 : 0;
      if (aTitle !== bTitle) return bTitle - aTitle;

      // Then keyword matches
      const aKeyword = a.keywords.some((k) => k.includes(lowerQuery)) ? 1 : 0;
      const bKeyword = b.keywords.some((k) => k.includes(lowerQuery)) ? 1 : 0;
      return bKeyword - aKeyword;
    });
}

export function getTopicsByCategory(category: HelpCategory): HelpTopic[] {
  return helpTopics.filter((topic) => topic.category === category);
}

export function getRelatedTopics(topicId: string): HelpTopic[] {
  const topic = getTopicById(topicId);
  if (!topic) return [];
  return topic.relatedTopics
    .map((id) => getTopicById(id))
    .filter((t): t is HelpTopic => t !== undefined);
}

export const helpCategories: { id: HelpCategory; label: string; icon: string }[] = [
  { id: 'getting-started', label: 'Getting Started', icon: 'rocket' },
  { id: 'capture', label: 'Capture', icon: 'camera' },
  { id: 'detection', label: 'Detection', icon: 'search' },
  { id: 'redaction', label: 'Redaction', icon: 'eye-off' },
  { id: 'patterns', label: 'Patterns', icon: 'code' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'keyboard-shortcuts', label: 'Keyboard Shortcuts', icon: 'keyboard' },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: 'help-circle' },
];
