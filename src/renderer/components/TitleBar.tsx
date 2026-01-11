import React, { useState, useEffect } from 'react';
import ThemeToggle from './ThemeToggle';

function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    window.electronAPI.isMaximized().then(setIsMaximized);
  }, []);

  const handleMinimize = () => {
    window.electronAPI.minimizeWindow();
  };

  const handleMaximize = () => {
    window.electronAPI.maximizeWindow();
    setIsMaximized(!isMaximized);
  };

  const handleClose = () => {
    window.electronAPI.closeWindow();
  };

  return (
    <div className="h-10 bg-dark-950 dark:bg-dark-950 light:bg-white flex items-center justify-between px-4 titlebar-drag select-none border-b border-dark-800 dark:border-dark-800 light:border-dark-200 transition-colors duration-200">
      {/* App icon and title */}
      <div className="flex items-center gap-3">
        <div className="w-6 h-6 bg-primary-500 rounded-md flex items-center justify-center">
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
        <span className="text-sm font-medium text-dark-200 dark:text-dark-200 light:text-dark-700 transition-colors duration-200">ScreenshotGuard</span>
      </div>

      {/* Theme toggle and Window controls */}
      <div className="flex items-center gap-2 titlebar-no-drag">
        {/* Theme Toggle */}
        <ThemeToggle size="sm" />

        {/* Keyboard shortcuts hint */}
        <button
          className="w-8 h-8 flex items-center justify-center hover:bg-dark-800 dark:hover:bg-dark-800 light:hover:bg-dark-200 rounded transition-colors text-dark-400 hover:text-dark-200 dark:text-dark-400 dark:hover:text-dark-200 light:text-dark-500 light:hover:text-dark-700"
          title="Keyboard shortcuts (?)"
          aria-label="Show keyboard shortcuts"
          tabIndex={0}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>

        <div className="w-px h-5 bg-dark-700 dark:bg-dark-700 light:bg-dark-300 mx-1" />
        <button
          onClick={handleMinimize}
          className="w-10 h-8 flex items-center justify-center hover:bg-dark-800 dark:hover:bg-dark-800 light:hover:bg-dark-200 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          title="Minimize"
          aria-label="Minimize window"
          tabIndex={0}
        >
          <svg className="w-4 h-4 text-dark-400 dark:text-dark-400 light:text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        </button>
        <button
          onClick={handleMaximize}
          className="w-10 h-8 flex items-center justify-center hover:bg-dark-800 dark:hover:bg-dark-800 light:hover:bg-dark-200 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          title={isMaximized ? 'Restore' : 'Maximize'}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          tabIndex={0}
        >
          {isMaximized ? (
            <svg className="w-3.5 h-3.5 text-dark-400 dark:text-dark-400 light:text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-2M16 4h2a2 2 0 012 2v2M8 20v-4a2 2 0 012-2h4" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5 text-dark-400 dark:text-dark-400 light:text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2M16 4h2a2 2 0 012 2v2M16 20h2a2 2 0 002-2v-2" />
            </svg>
          )}
        </button>
        <button
          onClick={handleClose}
          className="w-10 h-8 flex items-center justify-center hover:bg-red-600 rounded transition-colors group focus:outline-none focus:ring-2 focus:ring-red-500/50"
          title="Close"
          aria-label="Close window"
          tabIndex={0}
        >
          <svg className="w-4 h-4 text-dark-400 dark:text-dark-400 light:text-dark-500 group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default TitleBar;
