# ScreenshotGuard

Smart screen capture tool with automatic sensitive data detection and redaction.

## Features

- **Smart Capture**: Global hotkeys for region, window, and fullscreen capture
- **Intelligent Detection**: Automatically detects API keys, tokens, passwords, and personal data
- **Auto-Redaction**: Blur, pixelate, or block detected secrets before sharing
- **OCR-Powered**: Text recognition works in any application
- **Pattern Library**: 20+ built-in patterns with custom pattern support
- **System Tray**: Quick access from the system tray

## Detected Patterns

- AWS Access Keys & Secrets
- GitHub Personal Access Tokens
- Stripe API Keys
- JWT Tokens
- Private Keys (PEM)
- Database Connection Strings
- Email Addresses
- Phone Numbers
- Credit Card Numbers
- Social Security Numbers
- And more...

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Region Capture | `Ctrl+Shift+S` |
| Fullscreen Capture | `Ctrl+Shift+F` |
| Window Capture | `Ctrl+Shift+W` |

## Development

### Prerequisites

- Node.js 18+
- npm or yarn

### Setup

```bash
# Install dependencies
npm install

# Start development
npm run dev

# In a new terminal, start Electron
npm start
```

### Build

```bash
# Build for production
npm run build

# Package as Windows installer
npm run dist
```

## Tech Stack

- Electron
- React + TypeScript
- Tailwind CSS
- Tesseract.js (OCR)
- Jimp (Image processing)

## License

MIT
