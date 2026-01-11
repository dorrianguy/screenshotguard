import React, { useState, useEffect, useCallback } from 'react';
import { DriveFolder, DriveConnectionStatus, DriveUploadResult } from '../../../shared/types';

interface DriveShareProps {
  imageData: string;
  onClose: () => void;
  onSuccess?: (result: DriveUploadResult) => void;
}

type Step = 'credentials' | 'connect' | 'folder' | 'upload';

interface FolderPath {
  id: string;
  name: string;
}

function DriveShare({ imageData, onClose, onSuccess }: DriveShareProps) {
  const [step, setStep] = useState<Step>('credentials');
  const [status, setStatus] = useState<DriveConnectionStatus | null>(null);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [folderPath, setFolderPath] = useState<FolderPath[]>([{ id: 'root', name: 'My Drive' }]);
  const [selectedFolder, setSelectedFolder] = useState<DriveFolder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<DriveUploadResult | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [credentials, setCredentials] = useState({
    clientId: '',
    clientSecret: '',
  });
  const [hasCredentials, setHasCredentials] = useState(false);

  // Check connection status on mount
  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    setLoading(true);
    try {
      // Check if credentials are configured
      const creds = await window.electronAPI.driveGetCredentials();
      setHasCredentials(!!creds);

      if (creds) {
        // Check if connected
        const connectionStatus = await window.electronAPI.driveGetStatus();
        setStatus(connectionStatus);

        if (connectionStatus.connected) {
          setStep('folder');
          loadFolders();
        } else {
          setStep('connect');
        }
      } else {
        setStep('credentials');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveCredentials = async () => {
    if (!credentials.clientId || !credentials.clientSecret) {
      setError('Please enter both Client ID and Client Secret');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await window.electronAPI.driveSetCredentials({
        clientId: credentials.clientId,
        clientSecret: credentials.clientSecret,
      });

      if (result.success) {
        setHasCredentials(true);
        setStep('connect');
      } else {
        setError(result.error || 'Failed to save credentials');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const connect = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await window.electronAPI.driveConnect();

      if (result.success) {
        const connectionStatus = await window.electronAPI.driveGetStatus();
        setStatus(connectionStatus);
        setStep('folder');
        loadFolders();
      } else {
        setError(result.error || 'Failed to connect to Google Drive');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const disconnect = async () => {
    setLoading(true);
    try {
      await window.electronAPI.driveDisconnect();
      setStatus({ connected: false });
      setStep('connect');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadFolders = async (parentId?: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = await window.electronAPI.driveListFolders(parentId);
      if (result.success) {
        setFolders(result.folders);
      } else {
        setError(result.error || 'Failed to load folders');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const navigateToFolder = (folder: DriveFolder) => {
    setFolderPath([...folderPath, { id: folder.id, name: folder.name }]);
    setSelectedFolder(folder);
    loadFolders(folder.id);
  };

  const navigateToPath = (index: number) => {
    const newPath = folderPath.slice(0, index + 1);
    setFolderPath(newPath);
    const parentId = index === 0 ? undefined : newPath[newPath.length - 1].id;
    loadFolders(parentId === 'root' ? undefined : parentId);
    setSelectedFolder(index === 0 ? null : { id: parentId!, name: newPath[newPath.length - 1].name });
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) {
      setError('Please enter a folder name');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const parentId = folderPath.length > 1 ? folderPath[folderPath.length - 1].id : undefined;
      const result = await window.electronAPI.driveCreateFolder(
        newFolderName.trim(),
        parentId === 'root' ? undefined : parentId
      );

      if (result.success && result.folder) {
        setNewFolderName('');
        setShowNewFolderInput(false);
        // Refresh folder list
        loadFolders(parentId === 'root' ? undefined : parentId);
      } else {
        setError(result.error || 'Failed to create folder');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const uploadImage = async () => {
    setLoading(true);
    setError(null);
    setUploadProgress('Uploading to Google Drive...');
    setStep('upload');

    try {
      const fileName = `screenshot-${Date.now()}.png`;
      const folderId = selectedFolder?.id || folderPath[folderPath.length - 1].id;

      const result = await window.electronAPI.driveUpload(imageData, {
        fileName,
        folderId: folderId === 'root' ? undefined : folderId,
        createShareableLink: true,
      });

      if (result.success) {
        setUploadResult(result);
        setUploadProgress(null);
        onSuccess?.(result);
      } else {
        setError(result.error || 'Failed to upload image');
        setStep('folder');
      }
    } catch (err: any) {
      setError(err.message);
      setStep('folder');
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    if (uploadResult?.shareableLink) {
      navigator.clipboard.writeText(uploadResult.shareableLink);
    }
  };

  const openInDrive = () => {
    if (uploadResult?.shareableLink) {
      window.electronAPI.openExternal(uploadResult.shareableLink);
    }
  };

  const renderCredentialsStep = () => (
    <div className="space-y-4">
      <div className="bg-dark-800/50 rounded-lg p-4 border border-dark-700">
        <h3 className="text-sm font-medium text-white mb-2">Setup Google Drive Integration</h3>
        <p className="text-xs text-dark-400 mb-4">
          To use Google Drive, you need to create OAuth credentials in Google Cloud Console.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-dark-400 mb-1">Client ID</label>
            <input
              type="text"
              value={credentials.clientId}
              onChange={(e) => setCredentials({ ...credentials, clientId: e.target.value })}
              placeholder="Your OAuth Client ID"
              className="w-full px-3 py-2 bg-dark-900 border border-dark-700 rounded-lg text-sm text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-xs text-dark-400 mb-1">Client Secret</label>
            <input
              type="password"
              value={credentials.clientSecret}
              onChange={(e) => setCredentials({ ...credentials, clientSecret: e.target.value })}
              placeholder="Your OAuth Client Secret"
              className="w-full px-3 py-2 bg-dark-900 border border-dark-700 rounded-lg text-sm text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            />
          </div>
        </div>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
        <h4 className="text-xs font-medium text-amber-400 mb-1">How to get credentials:</h4>
        <ol className="text-xs text-dark-400 space-y-1 list-decimal list-inside">
          <li>Go to Google Cloud Console</li>
          <li>Create a new project or select existing</li>
          <li>Enable Google Drive API</li>
          <li>Create OAuth 2.0 credentials (Desktop app)</li>
          <li>Copy Client ID and Client Secret</li>
        </ol>
        <button
          onClick={() => window.electronAPI.openExternal('https://console.cloud.google.com/apis/credentials')}
          className="mt-2 text-xs text-primary-400 hover:text-primary-300"
        >
          Open Google Cloud Console
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg text-sm transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={saveCredentials}
          disabled={loading || !credentials.clientId || !credentials.clientSecret}
          className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Saving...' : 'Save Credentials'}
        </button>
      </div>
    </div>
  );

  const renderConnectStep = () => (
    <div className="space-y-4">
      <div className="text-center py-6">
        <div className="w-16 h-16 bg-dark-800 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-primary-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" fill="none"/>
          </svg>
        </div>
        <h3 className="text-lg font-medium text-white mb-2">Connect to Google Drive</h3>
        <p className="text-sm text-dark-400">
          Click below to authorize ScreenshotGuard to upload screenshots to your Google Drive.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg text-sm transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={connect}
          disabled={loading}
          className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm transition-colors disabled:opacity-50"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Connecting...
            </span>
          ) : (
            'Connect to Google Drive'
          )}
        </button>
      </div>

      {hasCredentials && (
        <button
          onClick={() => setStep('credentials')}
          className="w-full text-xs text-dark-500 hover:text-dark-400"
        >
          Change OAuth credentials
        </button>
      )}
    </div>
  );

  const renderFolderStep = () => (
    <div className="space-y-4">
      {/* Connection info */}
      {status?.email && (
        <div className="flex items-center justify-between bg-dark-800/50 rounded-lg px-3 py-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center">
              <svg className="w-3 h-3 text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="text-xs text-dark-400">{status.email}</span>
          </div>
          <button
            onClick={disconnect}
            className="text-xs text-dark-500 hover:text-red-400"
          >
            Disconnect
          </button>
        </div>
      )}

      {/* Breadcrumb navigation */}
      <div className="flex items-center gap-1 text-xs overflow-x-auto pb-1">
        {folderPath.map((folder, index) => (
          <React.Fragment key={folder.id}>
            {index > 0 && <span className="text-dark-600">/</span>}
            <button
              onClick={() => navigateToPath(index)}
              className={`px-1.5 py-0.5 rounded hover:bg-dark-800 whitespace-nowrap ${
                index === folderPath.length - 1 ? 'text-primary-400' : 'text-dark-400'
              }`}
            >
              {folder.name}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Folder list */}
      <div className="bg-dark-800/50 rounded-lg border border-dark-700 max-h-48 overflow-y-auto">
        {loading && folders.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <svg className="w-6 h-6 animate-spin text-primary-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        ) : folders.length === 0 ? (
          <div className="text-center py-8 text-dark-500 text-sm">
            No folders found
          </div>
        ) : (
          <div className="divide-y divide-dark-700">
            {folders.map((folder) => (
              <button
                key={folder.id}
                onClick={() => navigateToFolder(folder)}
                className="w-full flex items-center gap-3 px-3 py-2 hover:bg-dark-700/50 text-left transition-colors"
              >
                <svg className="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                </svg>
                <span className="text-sm text-dark-300 truncate">{folder.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Create folder */}
      {showNewFolderInput ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="New folder name"
            className="flex-1 px-3 py-2 bg-dark-900 border border-dark-700 rounded-lg text-sm text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && createFolder()}
          />
          <button
            onClick={createFolder}
            disabled={loading || !newFolderName.trim()}
            className="px-3 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm disabled:opacity-50"
          >
            Create
          </button>
          <button
            onClick={() => {
              setShowNewFolderInput(false);
              setNewFolderName('');
            }}
            className="px-3 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg text-sm"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowNewFolderInput(true)}
          className="flex items-center gap-2 text-xs text-dark-400 hover:text-primary-400"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create new folder
        </button>
      )}

      {/* Selected location */}
      <div className="bg-dark-800/30 rounded-lg px-3 py-2">
        <span className="text-xs text-dark-500">Upload to: </span>
        <span className="text-xs text-dark-300">
          {folderPath.map((f) => f.name).join(' / ')}
        </span>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg text-sm transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={uploadImage}
          disabled={loading}
          className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm transition-colors disabled:opacity-50"
        >
          Upload Here
        </button>
      </div>
    </div>
  );

  const renderUploadStep = () => (
    <div className="space-y-4">
      {uploadProgress && !uploadResult && (
        <div className="text-center py-8">
          <svg className="w-12 h-12 animate-spin text-primary-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-sm text-dark-300">{uploadProgress}</p>
        </div>
      )}

      {uploadResult?.success && (
        <div className="text-center py-4">
          <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-white mb-2">Upload Complete!</h3>
          <p className="text-sm text-dark-400 mb-4">
            Your screenshot has been uploaded to Google Drive.
          </p>

          {uploadResult.shareableLink && (
            <div className="bg-dark-800/50 rounded-lg p-3 mb-4">
              <p className="text-xs text-dark-500 mb-2">Shareable Link:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={uploadResult.shareableLink}
                  readOnly
                  className="flex-1 px-3 py-2 bg-dark-900 border border-dark-700 rounded text-xs text-dark-300"
                />
                <button
                  onClick={copyLink}
                  className="px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded text-xs text-dark-300"
                  title="Copy link"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={openInDrive}
              className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg text-sm transition-colors"
            >
              Open in Drive
            </button>
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg text-sm transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-dark-900 rounded-xl shadow-2xl w-full max-w-md mx-4 border border-dark-800">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-dark-800">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
            </svg>
            <h2 className="text-sm font-semibold text-white">Share to Google Drive</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-dark-800 rounded text-dark-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              <p className="text-xs text-red-400">{error}</p>
              <button
                onClick={() => setError(null)}
                className="text-xs text-red-300 hover:text-red-200 mt-1"
              >
                Dismiss
              </button>
            </div>
          )}

          {step === 'credentials' && renderCredentialsStep()}
          {step === 'connect' && renderConnectStep()}
          {step === 'folder' && renderFolderStep()}
          {step === 'upload' && renderUploadStep()}
        </div>
      </div>
    </div>
  );
}

export default DriveShare;
