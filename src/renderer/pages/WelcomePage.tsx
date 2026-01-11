import React from 'react';

interface WelcomePageProps {
  onCaptureRegion: () => void;
}

function WelcomePage({ onCaptureRegion }: WelcomePageProps) {
  return (
    <div className="h-full flex items-center justify-center p-8">
      <div className="max-w-lg text-center">
        {/* Icon */}
        <div className="w-24 h-24 bg-gradient-to-br from-primary-500 to-primary-700 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary-500/25">
          <svg className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-white mb-2">
          Welcome to ScreenshotGuard
        </h1>
        <p className="text-dark-400 mb-8">
          Capture screenshots and automatically detect & redact sensitive information like API keys, passwords, and personal data.
        </p>

        {/* Capture options */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <button
            onClick={onCaptureRegion}
            className="group p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-dark-600"
          >
            <div className="w-12 h-12 bg-primary-500/20 group-hover:bg-primary-500/30 rounded-lg flex items-center justify-center mx-auto mb-3 transition-colors">
              <svg className="w-6 h-6 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-dark-200">Full Screen</span>
          </button>

          <button
            onClick={onCaptureRegion}
            className="group p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-dark-600"
          >
            <div className="w-12 h-12 bg-primary-500/20 group-hover:bg-primary-500/30 rounded-lg flex items-center justify-center mx-auto mb-3 transition-colors">
              <svg className="w-6 h-6 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2M16 4h2a2 2 0 012 2v2M16 20h2a2 2 0 002-2v-2" />
              </svg>
            </div>
            <span className="text-sm font-medium text-dark-200">Select Region</span>
          </button>

          <button
            onClick={async () => {
              const result = await window.electronAPI.captureWindow();
              // Handle result
            }}
            className="group p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-dark-600"
          >
            <div className="w-12 h-12 bg-primary-500/20 group-hover:bg-primary-500/30 rounded-lg flex items-center justify-center mx-auto mb-3 transition-colors">
              <svg className="w-6 h-6 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7" />
              </svg>
            </div>
            <span className="text-sm font-medium text-dark-200">Window</span>
          </button>
        </div>

        {/* Keyboard shortcut reminder */}
        <div className="p-4 bg-dark-800/50 rounded-lg border border-dark-700">
          <p className="text-sm text-dark-400">
            <span className="text-dark-300">Pro tip:</span> Use keyboard shortcuts for quick captures
          </p>
          <div className="flex items-center justify-center gap-4 mt-3">
            <div className="flex items-center gap-2">
              <kbd className="px-2 py-1 bg-dark-700 rounded text-xs text-dark-300">Ctrl+Shift+S</kbd>
              <span className="text-xs text-dark-500">Region</span>
            </div>
            <div className="flex items-center gap-2">
              <kbd className="px-2 py-1 bg-dark-700 rounded text-xs text-dark-300">Ctrl+Shift+F</kbd>
              <span className="text-xs text-dark-500">Fullscreen</span>
            </div>
          </div>
        </div>

        {/* Features list */}
        <div className="mt-8 grid grid-cols-2 gap-4 text-left">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-dark-200">Auto Detection</h3>
              <p className="text-xs text-dark-500">Detects API keys, tokens, passwords</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-dark-200">OCR Powered</h3>
              <p className="text-xs text-dark-500">Text recognition in any app</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-orange-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-dark-200">Smart Redaction</h3>
              <p className="text-xs text-dark-500">Blur, pixelate, or block</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-purple-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-dark-200">Quick Share</h3>
              <p className="text-xs text-dark-500">Copy, save, or share instantly</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomePage;
