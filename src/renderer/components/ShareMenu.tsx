import React, { useState, useEffect, useRef } from 'react';
import { ShareService, SERVICE_ICONS } from '../../shared/shareTypes';
import ServiceConnector from './ServiceConnector';
import { DriveShare } from './integrations';
import JiraShare from './integrations/JiraShare';

interface ShareMenuProps {
  imageData: string;
  onClose: () => void;
  onShare: (result: { success: boolean; message: string }) => void;
}

function ShareMenu({ imageData, onClose, onShare }: ShareMenuProps) {
  const [services, setServices] = useState<ShareService[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharingTo, setSharingTo] = useState<string | null>(null);
  const [showConnector, setShowConnector] = useState(false);
  const [showDriveShare, setShowDriveShare] = useState(false);
  const [showJiraShare, setShowJiraShare] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadServices();

    // Close on click outside
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const loadServices = async () => {
    try {
      const connectedServices = await window.electronAPI.getConnectedServices();
      setServices(connectedServices);
    } catch (e) {
      console.error('Failed to load services:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToClipboard = async () => {
    setSharingTo('clipboard');
    try {
      const result = await window.electronAPI.shareToClipboard(imageData);
      if (result.success) {
        onShare({ success: true, message: 'Copied to clipboard' });
      } else {
        onShare({ success: false, message: result.error || 'Failed to copy' });
      }
    } catch (e) {
      onShare({ success: false, message: String(e) });
    } finally {
      setSharingTo(null);
    }
  };

  const handleSaveToFile = async () => {
    setSharingTo('file');
    try {
      const result = await window.electronAPI.shareToFile(imageData);
      if (result.success) {
        onShare({ success: true, message: `Saved to ${result.url}` });
      } else if (result.error !== 'Save cancelled') {
        onShare({ success: false, message: result.error || 'Failed to save' });
      }
    } catch (e) {
      onShare({ success: false, message: String(e) });
    } finally {
      setSharingTo(null);
    }
  };

  const handleEmail = async () => {
    setSharingTo('email');
    try {
      const result = await window.electronAPI.shareToEmail(imageData, {
        subject: 'Screenshot from ScreenshotGuard',
        body: 'Here is a screenshot captured with ScreenshotGuard.',
      });
      if (result.success) {
        onShare({ success: true, message: 'Email client opened. Please attach the screenshot.' });
      } else {
        onShare({ success: false, message: result.error || 'Failed to open email' });
      }
    } catch (e) {
      onShare({ success: false, message: String(e) });
    } finally {
      setSharingTo(null);
    }
  };

  const handleShareToService = async (serviceId: string) => {
    setSharingTo(serviceId);
    try {
      const result = await window.electronAPI.shareToService(imageData, serviceId, {
        makePublic: true,
      });
      if (result.success) {
        onShare({ success: true, message: `Uploaded to ${serviceId}${result.url ? `. URL: ${result.url}` : ''}` });
        // Copy URL to clipboard if available
        if (result.url) {
          await navigator.clipboard.writeText(result.url);
        }
      } else {
        onShare({ success: false, message: result.error || 'Upload failed' });
      }
    } catch (e) {
      onShare({ success: false, message: String(e) });
    } finally {
      setSharingTo(null);
    }
  };

  const handleServiceConnected = () => {
    setShowConnector(false);
    loadServices();
  };

  const handleDriveShare = () => {
    setShowDriveShare(true);
  };

  const handleJiraShare = () => {
    setShowJiraShare(true);
  };

  const handleJiraSuccess = (message: string) => {
    onShare({ success: true, message });
  };

  const handleJiraError = (message: string) => {
    onShare({ success: false, message });
  };

  const handleDriveSuccess = (result: any) => {
    if (result.shareableLink) {
      onShare({ success: true, message: 'Uploaded to Google Drive. Link copied!' });
      navigator.clipboard.writeText(result.shareableLink);
    } else {
      onShare({ success: true, message: 'Uploaded to Google Drive' });
    }
  };

  const connectedServices = services.filter(s => s.connected);
  const disconnectedServices = services.filter(s => !s.connected);

  return (
    <>
      <div
        ref={menuRef}
        className="absolute right-0 top-full mt-2 w-72 bg-dark-900 border border-dark-700 rounded-xl shadow-2xl z-50 overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-dark-800">
          <h3 className="text-sm font-semibold text-dark-100">Share Screenshot</h3>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <svg className="w-6 h-6 animate-spin text-primary-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        ) : (
          <>
            {/* Quick Actions */}
            <div className="p-2 border-b border-dark-800">
              <ShareButton
                icon={SERVICE_ICONS.clipboard}
                label="Copy to Clipboard"
                onClick={handleCopyToClipboard}
                loading={sharingTo === 'clipboard'}
              />
              <ShareButton
                icon={SERVICE_ICONS.save}
                label="Save to File"
                onClick={handleSaveToFile}
                loading={sharingTo === 'file'}
              />
              <ShareButton
                icon={SERVICE_ICONS.email}
                label="Email"
                onClick={handleEmail}
                loading={sharingTo === 'email'}
              />
              <ShareButton
                icon="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"
                label="Google Drive"
                onClick={handleDriveShare}
              />
              <ShareButton
                icon="M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001z"
                label="Jira"
                onClick={handleJiraShare}
              />
            </div>

            {/* Connected Services */}
            {connectedServices.length > 0 && (
              <div className="p-2 border-b border-dark-800">
                <p className="px-2 py-1 text-xs font-medium text-dark-500 uppercase tracking-wide">
                  Connected Services
                </p>
                {connectedServices.map(service => (
                  <ShareButton
                    key={service.id}
                    icon={SERVICE_ICONS[service.icon] || SERVICE_ICONS.clipboard}
                    label={service.name}
                    sublabel={service.lastUsed ? `Last used ${formatRelativeTime(service.lastUsed)}` : undefined}
                    onClick={() => handleShareToService(service.id)}
                    loading={sharingTo === service.id}
                  />
                ))}
              </div>
            )}

            {/* Connect New Service */}
            <div className="p-2">
              <button
                onClick={() => setShowConnector(true)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors hover:bg-dark-800 text-dark-400 hover:text-dark-200"
              >
                <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-dark-800">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">Connect Service</span>
                  <span className="block text-xs text-dark-500">
                    {disconnectedServices.length} services available
                  </span>
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Service Connector Modal */}
      {showConnector && (
        <ServiceConnector
          onClose={() => setShowConnector(false)}
          onConnected={handleServiceConnected}
        />
      )}

      {/* Google Drive Share Modal */}
      {showDriveShare && (
        <DriveShare
          imageData={imageData}
          onClose={() => setShowDriveShare(false)}
          onSuccess={handleDriveSuccess}
        />
      )}

      {/* Jira Share Modal */}
      {showJiraShare && (
        <JiraShare
          imageData={imageData}
          onClose={() => setShowJiraShare(false)}
          onSuccess={handleJiraSuccess}
          onError={handleJiraError}
        />
      )}
    </>
  );
}

interface ShareButtonProps {
  icon: string;
  label: string;
  sublabel?: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}

function ShareButton({ icon, label, sublabel, onClick, loading, disabled }: ShareButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={loading || disabled}
      className={`
        w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors
        ${loading || disabled
          ? 'opacity-50 cursor-not-allowed'
          : 'hover:bg-dark-800'
        }
      `}
    >
      <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-dark-800">
        {loading ? (
          <svg className="w-4 h-4 animate-spin text-primary-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-dark-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
          </svg>
        )}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-dark-200 truncate">{label}</span>
        {sublabel && (
          <span className="block text-xs text-dark-500 truncate">{sublabel}</span>
        )}
      </span>
    </button>
  );
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(date).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(date).toLocaleDateString();
}

export default ShareMenu;
