import React, { useState, useEffect } from 'react';

interface EmailShareProps {
  imageData: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

function EmailShare({ imageData, onClose, onSuccess, onError }: EmailShareProps) {
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('Screenshot from ScreenshotGuard');
  const [body, setBody] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Validate email format
  const isValidEmail = (email: string): boolean => {
    if (!email.trim()) return true; // Empty is valid (optional for mailto)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  useEffect(() => {
    if (recipient && !isValidEmail(recipient)) {
      setEmailError('Please enter a valid email address');
    } else {
      setEmailError(null);
    }
  }, [recipient]);

  const handleOpenMailClient = async () => {
    setIsLoading(true);
    try {
      // First save the image to temp so user can attach it
      const tempPath = await window.electronAPI.saveImageToTemp(imageData);

      // Open mailto link
      const result = await window.electronAPI.openMailClient({
        to: recipient,
        subject,
        body: body
          ? `${body}\n\n(Screenshot saved to: ${tempPath})`
          : `Please find the attached screenshot.\n\n(Screenshot saved to: ${tempPath})`,
      });

      if (result.success) {
        onSuccess('Mail client opened. Please attach the screenshot from: ' + tempPath);
        onClose();
      } else {
        onError(result.error || 'Failed to open mail client');
      }
    } catch (error) {
      onError(String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendWithEml = async () => {
    setIsLoading(true);
    try {
      const result = await window.electronAPI.createEmailWithAttachment(imageData, {
        to: recipient,
        subject,
        body: body || 'Please find the attached screenshot.',
      });

      if (result.success) {
        onSuccess('Email draft created with attachment. Your mail client should open shortly.');
        onClose();
      } else {
        onError(result.error || 'Failed to create email');
      }
    } catch (error) {
      onError(String(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevealImage = async () => {
    try {
      const tempPath = await window.electronAPI.saveImageToTemp(imageData);
      await window.electronAPI.revealImageInFolder(tempPath);
    } catch (error) {
      onError('Failed to reveal image: ' + String(error));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-dark-900 rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-dark-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-500/20 rounded-lg">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-dark-100">Share via Email</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-dark-800 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5 text-dark-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Recipient */}
          <div>
            <label className="block text-sm font-medium text-dark-300 mb-1.5">
              Recipient (optional)
            </label>
            <input
              type="email"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="recipient@example.com"
              className={`
                w-full px-3 py-2 bg-dark-800 border rounded-lg text-dark-100
                placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50
                ${emailError ? 'border-red-500' : 'border-dark-700'}
              `}
            />
            {emailError && (
              <p className="mt-1 text-xs text-red-400">{emailError}</p>
            )}
          </div>

          {/* Subject */}
          <div>
            <label className="block text-sm font-medium text-dark-300 mb-1.5">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Screenshot from ScreenshotGuard"
              className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-dark-100 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-sm font-medium text-dark-300 mb-1.5">
              Message (optional)
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Add a message..."
              rows={3}
              className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-dark-100 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
            />
          </div>

          {/* Advanced Options Toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm text-dark-400 hover:text-dark-300 transition-colors"
          >
            <svg
              className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
            {showAdvanced ? 'Hide options' : 'Show more options'}
          </button>

          {/* Advanced Options */}
          {showAdvanced && (
            <div className="pt-2 space-y-3">
              <div className="p-3 bg-dark-800/50 rounded-lg border border-dark-700">
                <h4 className="text-sm font-medium text-dark-200 mb-2">Quick Actions</h4>
                <button
                  onClick={handleRevealImage}
                  className="flex items-center gap-2 text-sm text-primary-400 hover:text-primary-300 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
                    />
                  </svg>
                  Save and reveal in folder
                </button>
              </div>

              <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
                <p className="text-xs text-amber-400">
                  <strong>Note:</strong> Due to email protocol limitations, attachments cannot be
                  added automatically via mailto:. The "Email with Attachment" option creates an
                  EML file that your email client can open with the screenshot already attached.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5 py-4 bg-dark-800/50 border-t border-dark-800 space-y-2">
          {/* Primary: EML with attachment */}
          <button
            onClick={handleSendWithEml}
            disabled={isLoading || !!emailError}
            className={`
              w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-colors
              ${isLoading || emailError
                ? 'bg-dark-700 text-dark-500 cursor-not-allowed'
                : 'bg-primary-500 hover:bg-primary-600 text-white'
              }
            `}
          >
            {isLoading ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Preparing...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                  />
                </svg>
                <span>Email with Attachment</span>
              </>
            )}
          </button>

          {/* Secondary: Simple mailto */}
          <button
            onClick={handleOpenMailClient}
            disabled={isLoading || !!emailError}
            className={`
              w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors
              ${isLoading || emailError
                ? 'bg-dark-800 text-dark-500 cursor-not-allowed'
                : 'bg-dark-700 hover:bg-dark-600 text-dark-200'
              }
            `}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
            <span>Open Mail App (attach manually)</span>
          </button>

          {/* Cancel */}
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-dark-400 hover:text-dark-300 text-sm transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default EmailShare;
