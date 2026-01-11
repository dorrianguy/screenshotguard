import React from 'react';
import { useThemeContext, Theme } from '../hooks/useTheme';

interface ThemeToggleProps {
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function ThemeToggle({ showLabel = false, size = 'md', className = '' }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useThemeContext();

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  const handleClick = () => {
    toggleTheme();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleTheme();
    }
  };

  const SunIcon = () => (
    <svg className={iconSizes[size]} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
  );

  const MoonIcon = () => (
    <svg className={iconSizes[size]} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      />
    </svg>
  );

  const SystemIcon = () => (
    <svg className={iconSizes[size]} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    </svg>
  );

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={`
          ${sizeClasses[size]}
          flex items-center justify-center
          rounded-lg transition-all duration-200
          hover:bg-dark-700 dark:hover:bg-dark-700 light:hover:bg-dark-200
          text-dark-400 hover:text-dark-200 dark:text-dark-400 dark:hover:text-dark-200
          light:text-dark-600 light:hover:text-dark-800
          focus:outline-none focus:ring-2 focus:ring-primary-500/50
          titlebar-no-drag
        `}
        title={`Current: ${theme === 'system' ? `System (${resolvedTheme})` : theme}. Click to toggle.`}
        aria-label={`Toggle theme. Current: ${theme}`}
        tabIndex={0}
      >
        <div className="relative">
          {/* Dark mode - show sun to switch to light */}
          <div
            className={`
              transform transition-all duration-300 ease-out
              ${resolvedTheme === 'dark' ? 'rotate-0 opacity-100 scale-100' : 'rotate-90 opacity-0 scale-75 absolute inset-0'}
            `}
          >
            <SunIcon />
          </div>
          {/* Light mode - show moon to switch to dark */}
          <div
            className={`
              transform transition-all duration-300 ease-out
              ${resolvedTheme === 'light' ? 'rotate-0 opacity-100 scale-100' : '-rotate-90 opacity-0 scale-75 absolute inset-0'}
            `}
          >
            <MoonIcon />
          </div>
        </div>
      </button>

      {showLabel && (
        <span className="text-sm text-dark-400 dark:text-dark-400 light:text-dark-600 capitalize">
          {theme}
        </span>
      )}
    </div>
  );
}

// Dropdown variant for settings page
interface ThemeDropdownProps {
  className?: string;
}

export function ThemeDropdown({ className = '' }: ThemeDropdownProps) {
  const { theme, setTheme } = useThemeContext();

  const options: { value: Theme; label: string; icon: React.ReactNode }[] = [
    {
      value: 'light',
      label: 'Light',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      value: 'dark',
      label: 'Dark',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      ),
    },
    {
      value: 'system',
      label: 'System',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
  ];

  return (
    <div className={`flex gap-2 ${className}`}>
      {options.map(option => (
        <button
          key={option.value}
          onClick={() => setTheme(option.value)}
          className={`
            flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200
            ${theme === option.value
              ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
              : 'bg-dark-800 text-dark-400 border border-dark-700 hover:bg-dark-700 hover:text-dark-300'
            }
            focus:outline-none focus:ring-2 focus:ring-primary-500/50
          `}
          aria-pressed={theme === option.value}
          tabIndex={0}
        >
          {option.icon}
          <span className="text-sm font-medium">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export default ThemeToggle;
