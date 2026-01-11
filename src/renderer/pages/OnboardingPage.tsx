import React from 'react';
import OnboardingWizard from '../components/OnboardingWizard';
import { AppSettings } from '../../shared/types';

interface OnboardingPageProps {
  onComplete: (bundle: string | null) => void;
  settings: AppSettings | null;
  onSettingsChange: (settings: Partial<AppSettings>) => void;
}

function OnboardingPage({ onComplete, settings, onSettingsChange }: OnboardingPageProps) {
  const handleComplete = async (bundle: string | null) => {
    try {
      await window.electronAPI.completeOnboarding(bundle);
      onComplete(bundle);
    } catch (e) {
      console.error('Failed to complete onboarding:', e);
      // Still proceed even if saving fails
      onComplete(bundle);
    }
  };

  const handleSkip = async () => {
    try {
      await window.electronAPI.completeOnboarding(null);
      onComplete(null);
    } catch (e) {
      console.error('Failed to skip onboarding:', e);
      // Still proceed even if saving fails
      onComplete(null);
    }
  };

  return (
    <div className="h-full w-full bg-dark-900">
      <OnboardingWizard
        onComplete={handleComplete}
        onSkip={handleSkip}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
    </div>
  );
}

export default OnboardingPage;
