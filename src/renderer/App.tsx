import React, { useState, useEffect, useCallback, useRef } from 'react';
import TitleBar from './components/TitleBar';
import Sidebar from './components/Sidebar';
import CaptureView from './pages/CaptureView';
import SettingsPage from './pages/SettingsPage';
import PatternsPage from './pages/PatternsPage';
import WelcomePage from './pages/WelcomePage';
import HelpPage from './pages/HelpPage';
import HistoryPage from './pages/HistoryPage';
import OnboardingPage from './pages/OnboardingPage';
import KeyboardOverlay, { useKeyboardOverlay } from './components/KeyboardOverlay';
import { HelpOverlay } from './components/HelpOverlay';
import { ContextualTipsProvider } from './components/ContextualTips';
import { ToastContainer } from './components/ToastNotification';
import AIAssistant from './components/AIAssistant';
import { ThemeProvider } from './hooks/useTheme';
import { ToastProvider, useToastContext } from './hooks/useToast';
import { CaptureResult, DetectionResult, AppSettings, HistoryCapture } from '../shared/types';

type Page = 'home' | 'capture' | 'history' | 'settings' | 'patterns' | 'help';

// Main app content wrapped with context consumers
function AppContent() {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [previousPage, setPreviousPage] = useState<Page | null>(null);
  const [currentCapture, setCurrentCapture] = useState<CaptureResult | null>(null);
  const [detectionResult, setDetectionResult] = useState<DetectionResult | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);
  const [helpOverlayOpen, setHelpOverlayOpen] = useState(false);
  const [helpOverlayMode, setHelpOverlayMode] = useState<'tour' | 'shortcuts' | 'topic'>('tour');
  const [helpTopicId, setHelpTopicId] = useState<string | undefined>(undefined);
  const keyboardOverlay = useKeyboardOverlay();
  const toast = useToastContext();
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Open help topic handler for contextual tips
  const handleOpenHelpTopic = useCallback((topicId: string) => {
    setHelpTopicId(topicId);
    setHelpOverlayMode('topic');
    setHelpOverlayOpen(true);
  }, []);

  // Open full help page
  const handleOpenFullHelp = useCallback(() => {
    setHelpOverlayOpen(false);
    navigateToPage('help');
  }, []);

  // Page navigation with animation support
  const navigateToPage = useCallback((page: Page) => {
    setPreviousPage(currentPage);
    setCurrentPage(page);
  }, [currentPage]);

  useEffect(() => {
    // Check onboarding state
    window.electronAPI.getOnboardingState().then((state) => {
      setShowOnboarding(!state.completed);
    }).catch(() => {
      // If there's an error, show main app
      setShowOnboarding(false);
    });

    // Load settings
    window.electronAPI.getSettings().then(setSettings);

    // Listen for capture results
    const unsubscribeCapture = window.electronAPI.onCaptureResult((result: CaptureResult) => {
      setCurrentCapture(result);
      navigateToPage('capture');
      processCapture(result);
    });

    // Listen for navigation events
    const unsubscribeNav = window.electronAPI.onNavigate((path: string) => {
      if (path === '/settings') {
        navigateToPage('settings');
      }
    });

    // Listen for window capture request
    const unsubscribeWindow = window.electronAPI.onCaptureWindow(async () => {
      // Show window picker - for now just capture active window
      try {
        const result = await window.electronAPI.captureWindow();
        setCurrentCapture(result);
        navigateToPage('capture');
        processCapture(result);
      } catch (e) {
        console.error('Window capture failed:', e);
        toast.error('Window capture failed');
      }
    });

    return () => {
      unsubscribeCapture();
      unsubscribeNav();
      unsubscribeWindow();
    };
  }, [navigateToPage, toast]);

  // Keyboard navigation for pages
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F1 for help - always works
      if (e.key === 'F1') {
        e.preventDefault();
        if (currentPage === 'help') {
          navigateToPage('home');
        } else {
          navigateToPage('help');
        }
        return;
      }

      // Skip if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Number key navigation
      if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        switch (e.key) {
          case '1':
            navigateToPage('home');
            break;
          case '2':
            if (currentCapture) navigateToPage('capture');
            break;
          case '3':
            navigateToPage('history');
            break;
          case '4':
            navigateToPage('patterns');
            break;
          case '5':
            navigateToPage('settings');
            break;
          case '6':
            navigateToPage('help');
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateToPage, currentCapture, currentPage]);

  // Drag and drop handlers
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set to false if leaving the drop zone entirely
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    const imageFile = files.find(file =>
      file.type.startsWith('image/') ||
      /\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(file.name)
    );

    if (!imageFile) {
      toast.warning('Please drop an image file');
      return;
    }

    try {
      // Read the file and convert to base64
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;

        // Create an image to get dimensions
        const img = new Image();
        img.onload = async () => {
          const result: CaptureResult = {
            id: crypto.randomUUID(),
            imageData,
            timestamp: Date.now(),
            mode: 'region',
            width: img.width,
            height: img.height,
          };

          setCurrentCapture(result);
          navigateToPage('capture');
          toast.success('Image imported successfully');
          processCapture(result);
        };
        img.src = imageData;
      };
      reader.readAsDataURL(imageFile);
    } catch (error) {
      console.error('Failed to import image:', error);
      toast.error('Failed to import image');
    }
  }, [navigateToPage, toast]);

  const processCapture = async (capture: CaptureResult) => {
    setIsProcessing(true);
    try {
      const detection = await window.electronAPI.detectSecrets(capture.id, capture.imageData);
      setDetectionResult(detection);
    } catch (e) {
      console.error('Detection failed:', e);
      setDetectionResult({
        captureId: capture.id,
        matches: [],
        processingTime: 0,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCaptureRegion = useCallback(() => {
    // Trigger region capture - handled by main process
    window.electronAPI.captureFullscreen().then((result) => {
      setCurrentCapture(result);
      navigateToPage('capture');
      processCapture(result);
    }).catch((e) => {
      console.error('Capture failed:', e);
      toast.error('Capture failed');
    });
  }, [navigateToPage, toast]);

  const handleSettingsChange = useCallback(async (newSettings: Partial<AppSettings>) => {
    const updated = await window.electronAPI.setSettings(newSettings);
    setSettings(updated);
    toast.success('Settings saved');
  }, [toast]);

  const handleNewCapture = useCallback(() => {
    setCurrentCapture(null);
    setDetectionResult(null);
    navigateToPage('home');
  }, [navigateToPage]);

  // Open a capture from history
  const handleOpenHistoryCapture = useCallback(async (historyCapture: HistoryCapture) => {
    try {
      // Read the image from the filepath
      const result = await window.electronAPI.historyReadImage(historyCapture.filepath);
      if (!result.success || !result.imageData) {
        toast.error('Failed to load capture: ' + (result.error || 'Unknown error'));
        return;
      }

      // Create a CaptureResult from the history capture
      const capture: CaptureResult = {
        id: historyCapture.id,
        imageData: result.imageData,
        timestamp: historyCapture.timestamp,
        mode: 'region',
        width: historyCapture.width,
        height: historyCapture.height,
      };

      setCurrentCapture(capture);
      navigateToPage('capture');

      // Process the capture for detection
      processCapture(capture);
    } catch (error) {
      console.error('Failed to open history capture:', error);
      toast.error('Failed to open capture');
    }
  }, [navigateToPage, toast]);

  const handleOnboardingComplete = useCallback((bundle: string | null) => {
    setShowOnboarding(false);
    if (bundle) {
      toast.success(`Welcome! Your ${bundle} protection profile is ready.`);
    } else {
      toast.success('Welcome to ScreenshotGuard!');
    }
  }, [toast]);

  const renderPage = () => {
    // Determine animation direction based on navigation
    const getAnimationClass = () => {
      if (!previousPage) return 'animate-fade-in';
      const pages: Page[] = ['home', 'capture', 'history', 'patterns', 'settings', 'help'];
      const prevIndex = pages.indexOf(previousPage);
      const currIndex = pages.indexOf(currentPage);
      if (currIndex > prevIndex) {
        return 'animate-slide-in-right';
      } else if (currIndex < prevIndex) {
        return 'animate-slide-in-left';
      }
      return 'animate-fade-in';
    };

    const animationClass = getAnimationClass();

    const pageContent = (() => {
      switch (currentPage) {
        case 'capture':
          return currentCapture ? (
            <CaptureView
              capture={currentCapture}
              detectionResult={detectionResult}
              isProcessing={isProcessing}
              settings={settings}
              onNewCapture={handleNewCapture}
              onDetectionUpdate={setDetectionResult}
            />
          ) : (
            <WelcomePage onCaptureRegion={handleCaptureRegion} />
          );

        case 'settings':
          return settings ? (
            <SettingsPage settings={settings} onSettingsChange={handleSettingsChange} />
          ) : null;

        case 'patterns':
          return <PatternsPage />;

        case 'history':
          return (
            <HistoryPage
              onOpenCapture={handleOpenHistoryCapture}
            />
          );

        case 'help':
          return (
            <HelpPage
              initialTopicId={helpTopicId}
              onClose={() => navigateToPage('home')}
            />
          );

        default:
          return <WelcomePage onCaptureRegion={handleCaptureRegion} />;
      }
    })();

    return (
      <div key={currentPage} className={`h-full ${animationClass}`}>
        {pageContent}
      </div>
    );
  };

  // Show loading state while checking onboarding status
  if (showOnboarding === null) {
    return (
      <div className="h-full w-full bg-dark-900 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  // Show onboarding wizard for first-time users
  if (showOnboarding) {
    return (
      <div className="h-full w-full bg-dark-900">
        <TitleBar />
        <div className="h-[calc(100%-32px)]">
          <OnboardingPage
            onComplete={handleOnboardingComplete}
            settings={settings}
            onSettingsChange={handleSettingsChange}
          />
        </div>
        <ToastContainer position="bottom-right" />
      </div>
    );
  }

  return (
    <div
      ref={dropZoneRef}
      className={`
        flex flex-col h-full transition-colors duration-200
        bg-dark-900 dark:bg-dark-900 light:bg-gray-50
        ${isDragOver ? 'ring-2 ring-primary-500 ring-inset' : ''}
      `}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <TitleBar />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar
          currentPage={currentPage}
          onPageChange={navigateToPage}
          hasCapture={!!currentCapture}
        />
        <main className="flex-1 overflow-hidden">
          {renderPage()}
        </main>

        {/* Drag overlay */}
        {isDragOver && (
          <div className="absolute inset-0 bg-primary-500/10 backdrop-blur-sm flex items-center justify-center z-40 pointer-events-none animate-fade-in">
            <div className="bg-dark-800 dark:bg-dark-800 light:bg-white border-2 border-dashed border-primary-500 rounded-2xl p-8 text-center shadow-xl">
              <div className="w-16 h-16 bg-primary-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white dark:text-white light:text-dark-800 mb-1">
                Drop image to import
              </h3>
              <p className="text-sm text-dark-400 dark:text-dark-400 light:text-dark-600">
                Release to scan for sensitive data
              </p>
            </div>
          </div>
        )}
      </div>

      {/* AI Assistant */}
      <AIAssistant
        currentView={currentPage}
        onNavigate={(page) => navigateToPage(page as Page)}
        onTriggerAction={(action) => {
          if (action === 'capture') {
            handleCaptureRegion();
          }
        }}
      />

      {/* Help overlay for quick topic view */}
      <HelpOverlay
        isOpen={helpOverlayOpen}
        onClose={() => setHelpOverlayOpen(false)}
        mode={helpOverlayMode}
        initialTopicId={helpTopicId}
        onOpenFullHelp={handleOpenFullHelp}
      />

      {/* Keyboard shortcuts overlay */}
      <KeyboardOverlay isOpen={keyboardOverlay.isOpen} onClose={keyboardOverlay.close} />

      {/* Toast container */}
      <ToastContainer position="bottom-right" />
    </div>
  );
}

// Root App component with providers
function App() {
  return (
    <ThemeProvider defaultTheme="dark">
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
