import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RedactionStyle, AppSettings } from '../../shared/types';

interface OnboardingWizardProps {
  onComplete: (bundle: string | null) => void;
  onSkip: () => void;
  settings: AppSettings | null;
  onSettingsChange: (settings: Partial<AppSettings>) => void;
}

type OnboardingStep =
  | 'welcome'
  | 'hotkeys'
  | 'patterns'
  | 'redaction'
  | 'tray'
  | 'challenge';

interface PatternBundle {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  patterns: string[];
}

const PATTERN_BUNDLES: PatternBundle[] = [
  {
    id: 'developer',
    name: 'Developer',
    description: 'API keys, tokens, secrets, connection strings',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    patterns: ['aws-access-key', 'aws-secret-key', 'github-pat', 'stripe-secret', 'jwt-token', 'postgres-url', 'mongodb-url', 'api-key-generic', 'password-assignment', 'private-key'],
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Credit cards, bank accounts, SSN',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    ),
    patterns: ['credit-card', 'ssn', 'password-assignment'],
  },
  {
    id: 'healthcare',
    name: 'Healthcare',
    description: 'SSN, personal data, medical records',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    ),
    patterns: ['ssn', 'email-address', 'phone-number', 'password-assignment'],
  },
  {
    id: 'custom',
    name: 'Custom',
    description: 'Start fresh and configure your own patterns',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
      </svg>
    ),
    patterns: [],
  },
];

const STEPS: OnboardingStep[] = ['welcome', 'hotkeys', 'patterns', 'redaction', 'tray', 'challenge'];

// Sample image for redaction preview (base64 encoded simple image with "API_KEY=sk_live_xxx")
const SAMPLE_IMAGE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">
  <rect fill="#1e293b" width="400" height="200"/>
  <rect fill="#0f172a" x="20" y="20" width="360" height="160" rx="8"/>
  <text fill="#64748b" font-family="monospace" font-size="12" x="30" y="50">// config.js</text>
  <text fill="#94a3b8" font-family="monospace" font-size="12" x="30" y="75">const config = {</text>
  <text fill="#94a3b8" font-family="monospace" font-size="12" x="45" y="95">apiKey: </text>
  <text fill="#f97316" font-family="monospace" font-size="12" x="110" y="95">"sk_live_abc123xyz789"</text>
  <text fill="#94a3b8" font-family="monospace" font-size="12" x="280" y="95">,</text>
  <text fill="#94a3b8" font-family="monospace" font-size="12" x="45" y="115">password: </text>
  <text fill="#ef4444" font-family="monospace" font-size="12" x="130" y="115">"supersecret123"</text>
  <text fill="#94a3b8" font-family="monospace" font-size="12" x="30" y="135">};</text>
  <text fill="#64748b" font-family="monospace" font-size="12" x="30" y="160">// Detected: 2 secrets</text>
</svg>
`;

function OnboardingWizard({ onComplete, onSkip, settings, onSettingsChange }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('welcome');
  const [selectedBundle, setSelectedBundle] = useState<string>('developer');
  const [previewStyle, setPreviewStyle] = useState<RedactionStyle>('blur');
  const [challengeComplete, setChallengeComplete] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [trayAnimationPhase, setTrayAnimationPhase] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const stepIndex = STEPS.indexOf(currentStep);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (currentStep !== 'challenge' || challengeComplete) {
          goToNextStep();
        }
      } else if (e.key === 'ArrowLeft') {
        goToPreviousStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, challengeComplete]);

  // Tray animation
  useEffect(() => {
    if (currentStep === 'tray') {
      const interval = setInterval(() => {
        setTrayAnimationPhase((prev) => (prev + 1) % 4);
      }, 1500);
      return () => clearInterval(interval);
    }
  }, [currentStep]);

  const goToNextStep = useCallback(() => {
    const nextIndex = stepIndex + 1;
    if (nextIndex < STEPS.length) {
      setCurrentStep(STEPS[nextIndex]);
    } else {
      onComplete(selectedBundle);
    }
  }, [stepIndex, selectedBundle, onComplete]);

  const goToPreviousStep = useCallback(() => {
    const prevIndex = stepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEPS[prevIndex]);
    }
  }, [stepIndex]);

  const handleCaptureTest = async () => {
    setIsCapturing(true);
    try {
      await window.electronAPI.captureFullscreen();
      setChallengeComplete(true);
    } catch (e) {
      console.error('Capture failed:', e);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleHotkeyTest = async () => {
    // Simulate hotkey test - just show feedback
    setIsCapturing(true);
    setTimeout(() => {
      setIsCapturing(false);
    }, 500);
  };

  const renderProgressDots = () => (
    <div className="flex items-center justify-center gap-2 mb-8">
      {STEPS.map((step, index) => (
        <button
          key={step}
          onClick={() => setCurrentStep(step)}
          className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
            index === stepIndex
              ? 'bg-primary-500 scale-125'
              : index < stepIndex
              ? 'bg-primary-500/50'
              : 'bg-dark-600'
          }`}
          aria-label={`Go to step ${index + 1}`}
        />
      ))}
    </div>
  );

  const renderWelcome = () => (
    <div className="text-center animate-fade-in">
      {/* Animated shield icon */}
      <div className="relative w-32 h-32 mx-auto mb-8">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-500 to-primary-700 rounded-3xl rotate-6 opacity-50 animate-pulse" />
        <div className="absolute inset-0 bg-gradient-to-br from-primary-500 to-primary-700 rounded-3xl flex items-center justify-center shadow-2xl shadow-primary-500/30">
          <svg className="w-16 h-16 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
      </div>

      <h1 className="text-3xl font-bold text-white mb-3">
        Welcome to ScreenshotGuard
      </h1>
      <p className="text-lg text-dark-400 mb-8 max-w-md mx-auto">
        Protect your sensitive data with intelligent screen capture. Let's set up your perfect workflow in just a minute.
      </p>

      <div className="flex items-center justify-center gap-6 text-sm text-dark-500">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>Auto-detect secrets</span>
        </div>
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>One-click redaction</span>
        </div>
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>System tray ready</span>
        </div>
      </div>
    </div>
  );

  const renderHotkeys = () => (
    <div className="animate-fade-in max-w-lg mx-auto">
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-blue-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Keyboard Shortcuts</h2>
        <p className="text-dark-400">Quick capture is just a keystroke away</p>
      </div>

      <div className="space-y-4 mb-8">
        <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl border border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2M16 4h2a2 2 0 012 2v2M16 20h2a2 2 0 002-2v-2" />
              </svg>
            </div>
            <div>
              <span className="text-white font-medium">Region Capture</span>
              <p className="text-dark-500 text-sm">Select a specific area</p>
            </div>
          </div>
          <kbd className="px-3 py-2 bg-dark-700 rounded-lg text-dark-300 font-mono text-sm">
            {settings?.regionHotkey || 'Ctrl+Shift+S'}
          </kbd>
        </div>

        <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl border border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <span className="text-white font-medium">Fullscreen Capture</span>
              <p className="text-dark-500 text-sm">Capture entire screen</p>
            </div>
          </div>
          <kbd className="px-3 py-2 bg-dark-700 rounded-lg text-dark-300 font-mono text-sm">
            {settings?.fullscreenHotkey || 'Ctrl+Shift+F'}
          </kbd>
        </div>

        <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl border border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7" />
              </svg>
            </div>
            <div>
              <span className="text-white font-medium">Window Capture</span>
              <p className="text-dark-500 text-sm">Capture a specific window</p>
            </div>
          </div>
          <kbd className="px-3 py-2 bg-dark-700 rounded-lg text-dark-300 font-mono text-sm">
            {settings?.windowHotkey || 'Ctrl+Shift+W'}
          </kbd>
        </div>
      </div>

      <button
        onClick={handleHotkeyTest}
        disabled={isCapturing}
        className="w-full py-3 bg-dark-700 hover:bg-dark-600 text-white rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        {isCapturing ? (
          <>
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>Testing...</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Test Capture</span>
          </>
        )}
      </button>

      <p className="text-center text-dark-500 text-sm mt-4">
        You can customize shortcuts later in Settings
      </p>
    </div>
  );

  const renderPatterns = () => (
    <div className="animate-fade-in max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-orange-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Choose Your Protection</h2>
        <p className="text-dark-400">Select a preset or start with a custom configuration</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        {PATTERN_BUNDLES.map((bundle) => (
          <button
            key={bundle.id}
            onClick={() => setSelectedBundle(bundle.id)}
            className={`p-5 rounded-xl border-2 text-left transition-all ${
              selectedBundle === bundle.id
                ? 'bg-primary-500/10 border-primary-500'
                : 'bg-dark-800 border-dark-700 hover:border-dark-600'
            }`}
          >
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 ${
              selectedBundle === bundle.id ? 'bg-primary-500/20 text-primary-400' : 'bg-dark-700 text-dark-400'
            }`}>
              {bundle.icon}
            </div>
            <h3 className={`font-semibold mb-1 ${selectedBundle === bundle.id ? 'text-white' : 'text-dark-200'}`}>
              {bundle.name}
            </h3>
            <p className="text-sm text-dark-500">{bundle.description}</p>
            {selectedBundle === bundle.id && bundle.patterns.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {bundle.patterns.slice(0, 4).map((p) => (
                  <span key={p} className="px-2 py-0.5 bg-primary-500/20 text-primary-300 text-xs rounded">
                    {p.replace(/-/g, ' ')}
                  </span>
                ))}
                {bundle.patterns.length > 4 && (
                  <span className="px-2 py-0.5 bg-dark-700 text-dark-400 text-xs rounded">
                    +{bundle.patterns.length - 4} more
                  </span>
                )}
              </div>
            )}
          </button>
        ))}
      </div>

      <p className="text-center text-dark-500 text-sm">
        All patterns can be customized later in the Patterns page
      </p>
    </div>
  );

  const renderRedaction = () => (
    <div className="animate-fade-in max-w-lg mx-auto">
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-purple-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Redaction Style</h2>
        <p className="text-dark-400">Choose how to hide sensitive information</p>
      </div>

      {/* Preview area */}
      <div className="relative mb-6 rounded-xl overflow-hidden border border-dark-700">
        <div
          dangerouslySetInnerHTML={{ __html: SAMPLE_IMAGE_SVG }}
          className="w-full"
        />
        {/* Overlay redaction areas based on style */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          {/* API key redaction */}
          <div
            className={`absolute transition-all duration-300 ${
              previewStyle === 'blur'
                ? 'backdrop-blur-md bg-white/5'
                : previewStyle === 'pixelate'
                ? 'bg-gradient-to-r from-dark-600 via-dark-500 to-dark-600'
                : 'bg-black'
            }`}
            style={{ top: '37%', left: '27%', width: '42%', height: '12%', borderRadius: '4px' }}
          />
          {/* Password redaction */}
          <div
            className={`absolute transition-all duration-300 ${
              previewStyle === 'blur'
                ? 'backdrop-blur-md bg-white/5'
                : previewStyle === 'pixelate'
                ? 'bg-gradient-to-r from-dark-600 via-dark-500 to-dark-600'
                : 'bg-black'
            }`}
            style={{ top: '47%', left: '32%', width: '28%', height: '12%', borderRadius: '4px' }}
          />
        </div>
      </div>

      {/* Style options */}
      <div className="grid grid-cols-3 gap-3">
        <button
          onClick={() => {
            setPreviewStyle('blur');
            onSettingsChange({ redactionStyle: 'blur' });
          }}
          className={`p-4 rounded-xl border-2 transition-all ${
            previewStyle === 'blur'
              ? 'bg-primary-500/10 border-primary-500'
              : 'bg-dark-800 border-dark-700 hover:border-dark-600'
          }`}
        >
          <div className="w-10 h-10 bg-dark-700 rounded-lg mx-auto mb-2 flex items-center justify-center">
            <div className="w-6 h-4 bg-dark-500 rounded backdrop-blur" />
          </div>
          <span className={`text-sm font-medium ${previewStyle === 'blur' ? 'text-white' : 'text-dark-300'}`}>
            Blur
          </span>
        </button>

        <button
          onClick={() => {
            setPreviewStyle('pixelate');
            onSettingsChange({ redactionStyle: 'pixelate' });
          }}
          className={`p-4 rounded-xl border-2 transition-all ${
            previewStyle === 'pixelate'
              ? 'bg-primary-500/10 border-primary-500'
              : 'bg-dark-800 border-dark-700 hover:border-dark-600'
          }`}
        >
          <div className="w-10 h-10 bg-dark-700 rounded-lg mx-auto mb-2 flex items-center justify-center">
            <div className="w-6 h-4 grid grid-cols-3 gap-px">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-dark-500 rounded-sm" />
              ))}
            </div>
          </div>
          <span className={`text-sm font-medium ${previewStyle === 'pixelate' ? 'text-white' : 'text-dark-300'}`}>
            Pixelate
          </span>
        </button>

        <button
          onClick={() => {
            setPreviewStyle('solid');
            onSettingsChange({ redactionStyle: 'solid' });
          }}
          className={`p-4 rounded-xl border-2 transition-all ${
            previewStyle === 'solid'
              ? 'bg-primary-500/10 border-primary-500'
              : 'bg-dark-800 border-dark-700 hover:border-dark-600'
          }`}
        >
          <div className="w-10 h-10 bg-dark-700 rounded-lg mx-auto mb-2 flex items-center justify-center">
            <div className="w-6 h-4 bg-black rounded" />
          </div>
          <span className={`text-sm font-medium ${previewStyle === 'solid' ? 'text-white' : 'text-dark-300'}`}>
            Solid Block
          </span>
        </button>
      </div>
    </div>
  );

  const renderTray = () => (
    <div className="animate-fade-in max-w-lg mx-auto">
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">System Tray</h2>
        <p className="text-dark-400">ScreenshotGuard lives in your system tray for quick access</p>
      </div>

      {/* Animated tray demonstration */}
      <div className="relative bg-dark-800 rounded-xl border border-dark-700 p-6 mb-6">
        {/* Fake taskbar */}
        <div className="h-10 bg-dark-700 rounded-lg flex items-center justify-end px-4 gap-2">
          <div className="w-5 h-5 bg-dark-600 rounded" />
          <div className="w-5 h-5 bg-dark-600 rounded" />
          <div className={`w-5 h-5 rounded flex items-center justify-center transition-all duration-300 ${
            trayAnimationPhase >= 1 ? 'bg-primary-500 scale-110' : 'bg-dark-600'
          }`}>
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
        </div>

        {/* Animated pointer */}
        <div
          className={`absolute transition-all duration-500 ease-out ${
            trayAnimationPhase >= 1 ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            right: trayAnimationPhase >= 2 ? '30px' : '80px',
            top: trayAnimationPhase >= 2 ? '28px' : '60px',
          }}
        >
          <svg className="w-6 h-6 text-white drop-shadow-lg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5.5 3.5l13 7.5-7 1.5-1.5 7z" />
          </svg>
        </div>

        {/* Tray menu popup */}
        {trayAnimationPhase >= 3 && (
          <div className="absolute right-4 top-20 w-48 bg-dark-900 rounded-lg border border-dark-600 shadow-xl animate-slide-in">
            <div className="p-2 space-y-1">
              <div className="px-3 py-2 hover:bg-dark-800 rounded flex items-center gap-2 text-sm text-dark-300">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2M16 4h2a2 2 0 012 2v2M16 20h2a2 2 0 002-2v-2" />
                </svg>
                Capture Region
              </div>
              <div className="px-3 py-2 hover:bg-dark-800 rounded flex items-center gap-2 text-sm text-dark-300">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" />
                </svg>
                Fullscreen
              </div>
              <div className="border-t border-dark-700 my-1" />
              <div className="px-3 py-2 hover:bg-dark-800 rounded flex items-center gap-2 text-sm text-dark-300">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Settings
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-3 p-3 bg-dark-800/50 rounded-lg">
          <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-dark-300 text-sm">Right-click for quick actions</span>
        </div>
        <div className="flex items-center gap-3 p-3 bg-dark-800/50 rounded-lg">
          <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-dark-300 text-sm">Double-click to open the main window</span>
        </div>
        <div className="flex items-center gap-3 p-3 bg-dark-800/50 rounded-lg">
          <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-dark-300 text-sm">Always running in the background</span>
        </div>
      </div>
    </div>
  );

  const renderChallenge = () => (
    <div className="animate-fade-in max-w-lg mx-auto text-center">
      <div className="mb-8">
        <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4 transition-all duration-500 ${
          challengeComplete
            ? 'bg-emerald-500 shadow-lg shadow-emerald-500/30'
            : 'bg-primary-500/20'
        }`}>
          {challengeComplete ? (
            <svg className="w-10 h-10 text-white animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-10 h-10 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          )}
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">
          {challengeComplete ? 'Perfect!' : 'First Capture Challenge'}
        </h2>
        <p className="text-dark-400">
          {challengeComplete
            ? "You're all set! Click 'Get Started' to begin protecting your screenshots."
            : "Let's make sure everything works. Take your first screenshot!"}
        </p>
      </div>

      {!challengeComplete ? (
        <button
          onClick={handleCaptureTest}
          disabled={isCapturing}
          className="px-8 py-4 bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white rounded-xl font-semibold text-lg shadow-lg shadow-primary-500/30 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          {isCapturing ? (
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Capturing...</span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Take Screenshot</span>
            </div>
          )}
        </button>
      ) : (
        <div className="space-y-4">
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
            <div className="flex items-center justify-center gap-2 text-emerald-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="font-medium">Capture successful!</span>
            </div>
          </div>
        </div>
      )}

      <p className="text-dark-500 text-sm mt-6">
        {challengeComplete
          ? "Your screenshots are now protected with automatic secret detection."
          : "Or use the keyboard shortcut to capture"}
      </p>
      {!challengeComplete && (
        <kbd className="inline-block px-3 py-1.5 bg-dark-700 rounded-lg text-dark-300 font-mono text-sm mt-2">
          {settings?.fullscreenHotkey || 'Ctrl+Shift+F'}
        </kbd>
      )}
    </div>
  );

  const renderStepContent = () => {
    switch (currentStep) {
      case 'welcome':
        return renderWelcome();
      case 'hotkeys':
        return renderHotkeys();
      case 'patterns':
        return renderPatterns();
      case 'redaction':
        return renderRedaction();
      case 'tray':
        return renderTray();
      case 'challenge':
        return renderChallenge();
      default:
        return null;
    }
  };

  return (
    <div ref={containerRef} className="h-full flex flex-col bg-dark-900">
      {/* Skip button */}
      <div className="absolute top-4 right-4 z-10">
        <button
          onClick={onSkip}
          className="px-4 py-2 text-dark-400 hover:text-dark-200 text-sm transition-colors"
        >
          Skip setup
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-12">
        {renderProgressDots()}
        {renderStepContent()}
      </div>

      {/* Navigation */}
      <div className="p-6 border-t border-dark-800">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <button
            onClick={goToPreviousStep}
            disabled={stepIndex === 0}
            className={`px-5 py-2.5 rounded-lg flex items-center gap-2 transition-colors ${
              stepIndex === 0
                ? 'text-dark-600 cursor-not-allowed'
                : 'text-dark-400 hover:text-white hover:bg-dark-800'
            }`}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back</span>
          </button>

          <div className="text-dark-500 text-sm">
            {stepIndex + 1} of {STEPS.length}
          </div>

          <button
            onClick={goToNextStep}
            disabled={currentStep === 'challenge' && !challengeComplete}
            className={`px-6 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-all ${
              currentStep === 'challenge' && !challengeComplete
                ? 'bg-dark-700 text-dark-500 cursor-not-allowed'
                : 'bg-primary-500 hover:bg-primary-600 text-white'
            }`}
          >
            <span>{stepIndex === STEPS.length - 1 ? 'Get Started' : 'Continue'}</span>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Keyboard hint */}
        <div className="text-center mt-4">
          <span className="text-dark-600 text-xs">
            Use <kbd className="px-1.5 py-0.5 bg-dark-800 rounded text-dark-500">Arrow Keys</kbd> or{' '}
            <kbd className="px-1.5 py-0.5 bg-dark-800 rounded text-dark-500">Enter</kbd> to navigate
          </span>
        </div>
      </div>
    </div>
  );
}

export default OnboardingWizard;
