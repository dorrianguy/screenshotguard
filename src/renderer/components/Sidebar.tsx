import React, { useRef, useCallback } from 'react';

type Page = 'home' | 'capture' | 'history' | 'settings' | 'patterns' | 'help';

interface SidebarProps {
  currentPage: Page;
  onPageChange: (page: Page) => void;
  hasCapture: boolean;
}

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
  badge?: number;
  shortcutKey?: string;
}

function NavItem({ icon, label, isActive, onClick, badge, shortcutKey }: NavItemProps) {
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  }, [onClick]);

  return (
    <button
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={`
        w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200
        focus:outline-none focus:ring-2 focus:ring-primary-500/50
        ${isActive
          ? 'bg-primary-500/20 text-primary-400 dark:bg-primary-500/20 dark:text-primary-400'
          : 'text-dark-400 hover:text-dark-200 hover:bg-dark-800 dark:text-dark-400 dark:hover:text-dark-200 dark:hover:bg-dark-800 light:text-dark-600 light:hover:text-dark-800 light:hover:bg-dark-200'
        }
      `}
      role="menuitem"
      aria-current={isActive ? 'page' : undefined}
      tabIndex={0}
      title={shortcutKey ? `${label} (${shortcutKey})` : label}
    >
      <span className="w-5 h-5">{icon}</span>
      <span className="text-sm font-medium flex-1 text-left">{label}</span>
      {shortcutKey && (
        <kbd className="hidden group-hover:inline-block text-xs px-1.5 py-0.5 bg-dark-700 dark:bg-dark-700 light:bg-dark-300 rounded text-dark-500 dark:text-dark-500 light:text-dark-500">
          {shortcutKey}
        </kbd>
      )}
      {badge !== undefined && badge > 0 && (
        <span className="bg-primary-500 text-white text-xs font-medium px-2 py-0.5 rounded-full">
          {badge}
        </span>
      )}
    </button>
  );
}

function Sidebar({ currentPage, onPageChange, hasCapture }: SidebarProps) {
  const navRef = useRef<HTMLElement>(null);

  const handleCaptureClick = async () => {
    try {
      const result = await window.electronAPI.captureFullscreen();
      // The capture result will be handled by the App component via event listener
    } catch (e) {
      console.error('Capture failed:', e);
    }
  };

  const handleCaptureKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCaptureClick();
    }
  }, []);

  return (
    <div className="w-56 bg-dark-900 dark:bg-dark-900 light:bg-white border-r border-dark-800 dark:border-dark-800 light:border-dark-200 flex flex-col p-3 transition-colors duration-200">
      {/* Quick capture button */}
      <button
        onClick={handleCaptureClick}
        onKeyDown={handleCaptureKeyDown}
        className="mb-4 flex items-center justify-center gap-2 px-4 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-2 focus:ring-offset-dark-900 dark:focus:ring-offset-dark-900 light:focus:ring-offset-white"
        tabIndex={0}
        aria-label="Start new screen capture"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        New Capture
      </button>

      {/* Navigation */}
      <nav ref={navRef} className="flex-1 space-y-1 group" role="menu" aria-label="Main navigation">
        <NavItem
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          }
          label="Home"
          isActive={currentPage === 'home' && !hasCapture}
          onClick={() => onPageChange('home')}
          shortcutKey="1"
        />

        {hasCapture && (
          <NavItem
            icon={
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
            label="Current Capture"
            isActive={currentPage === 'capture'}
            onClick={() => onPageChange('capture')}
            shortcutKey="2"
          />
        )}

        <NavItem
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          label="History"
          isActive={currentPage === 'history'}
          onClick={() => onPageChange('history')}
          shortcutKey="3"
        />

        <NavItem
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          }
          label="Detection Patterns"
          isActive={currentPage === 'patterns'}
          onClick={() => onPageChange('patterns')}
          shortcutKey="4"
        />

        <NavItem
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
          label="Settings"
          isActive={currentPage === 'settings'}
          onClick={() => onPageChange('settings')}
          shortcutKey="5"
        />

        <NavItem
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          label="Help"
          isActive={currentPage === 'help'}
          onClick={() => onPageChange('help')}
          shortcutKey="F1"
        />
      </nav>

      {/* Footer */}
      <div className="pt-3 border-t border-dark-800 dark:border-dark-800 light:border-dark-200 transition-colors duration-200">
        <div className="text-xs text-dark-500 dark:text-dark-500 light:text-dark-500 text-center">
          Press <kbd className="px-1.5 py-0.5 bg-dark-800 dark:bg-dark-800 light:bg-dark-200 rounded text-dark-400 dark:text-dark-400 light:text-dark-600 transition-colors duration-200">Ctrl+Shift+S</kbd> to capture
        </div>
        <div className="mt-2 text-xs text-dark-600 dark:text-dark-600 light:text-dark-400 text-center">
          Press <kbd className="px-1.5 py-0.5 bg-dark-800 dark:bg-dark-800 light:bg-dark-200 rounded text-dark-400 dark:text-dark-400 light:text-dark-600 transition-colors duration-200">F1</kbd> for help
        </div>
      </div>
    </div>
  );
}

export default Sidebar;
