import React, { useState, useEffect } from 'react';
import { SlackChannel, SlackConnectionStatus, SlackShareResult } from '../../../shared/types';

interface SlackShareProps {
  imageData: string;
  onClose: () => void;
  onSuccess: (result: SlackShareResult) => void;
  onError: (error: string) => void;
}

function SlackShare({ imageData, onClose, onSuccess, onError }: SlackShareProps) {
  const [status, setStatus] = useState<SlackConnectionStatus | null>(null);
  const [channels, setChannels] = useState<SlackChannel[]>([]);
  const [recentChannels, setRecentChannels] = useState<SlackChannel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadSlackStatus();
  }, []);

  const loadSlackStatus = async () => {
    setIsLoading(true);
    try {
      const connectionStatus = await window.electronAPI.slackGetStatus();
      setStatus(connectionStatus);

      if (connectionStatus.connected) {
        const [channelList, recent] = await Promise.all([
          window.electronAPI.slackGetChannels(),
          window.electronAPI.slackGetRecentChannels(),
        ]);
        setChannels(channelList);
        setRecentChannels(recent);

        // Pre-select most recent channel if available
        if (recent.length > 0) {
          setSelectedChannel(recent[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load Slack status:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!clientId.trim()) {
      onError('Please enter your Slack Client ID');
      return;
    }
    if (!clientSecret.trim()) {
      onError('Please enter your Slack Client Secret');
      return;
    }

    setIsConnecting(true);
    try {
      const result = await window.electronAPI.slackConnect(clientId.trim(), clientSecret.trim());
      if (result.success) {
        setShowSetup(false);
        await loadSlackStatus();
      } else {
        onError(result.error || 'Failed to connect to Slack');
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await window.electronAPI.slackDisconnect();
      setStatus({ connected: false });
      setChannels([]);
      setRecentChannels([]);
      setSelectedChannel('');
    } catch (err) {
      onError(String(err));
    }
  };

  const handleUpload = async () => {
    if (!selectedChannel) {
      onError('Please select a channel');
      return;
    }

    setIsUploading(true);
    try {
      const result = await window.electronAPI.slackUpload(imageData, {
        channelId: selectedChannel,
        message: message.trim() || undefined,
      });

      if (result.success) {
        onSuccess(result);
      } else {
        onError(result.error || 'Upload failed');
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setIsUploading(false);
    }
  };

  const filteredChannels = searchQuery
    ? channels.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : channels;

  if (isLoading) {
    return (
      <div className="p-6 flex flex-col items-center justify-center">
        <svg className="w-8 h-8 animate-spin text-primary-500 mb-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="text-dark-400">Loading Slack...</p>
      </div>
    );
  }

  // Setup view
  if (!status?.connected || showSetup) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#4A154B] rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Connect to Slack</h3>
              <p className="text-sm text-dark-400">Share screenshots directly to channels</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-dark-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mb-4 p-4 bg-dark-800 rounded-lg text-sm text-dark-300">
          <p className="font-medium text-white mb-2">Setup Instructions:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Go to <button onClick={() => window.electronAPI.openExternal('https://api.slack.com/apps')} className="text-primary-400 hover:underline">api.slack.com/apps</button></li>
            <li>Create a new app from scratch</li>
            <li>Add redirect URL: <code className="bg-dark-700 px-1 rounded">http://localhost:8765/slack/callback</code></li>
            <li>Add User Token Scopes: <code className="bg-dark-700 px-1 rounded">files:write, channels:read, groups:read, chat:write</code></li>
            <li>Copy Client ID and Client Secret below</li>
          </ol>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-dark-300 mb-1">Client ID</label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="Enter your Slack Client ID"
              className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm text-dark-300 mb-1">Client Secret</label>
            <input
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="Enter your Slack Client Secret"
              className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            />
            <p className="text-xs text-dark-500 mt-1">Only used during authorization, never stored</p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConnect}
            disabled={isConnecting || !clientId.trim() || !clientSecret.trim()}
            className="flex-1 px-4 py-2 bg-[#4A154B] hover:bg-[#611f69] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isConnecting ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Connecting...
              </>
            ) : (
              'Connect to Slack'
            )}
          </button>
        </div>
      </div>
    );
  }

  // Share view (connected)
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#4A154B] rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Share to Slack</h3>
            <p className="text-sm text-dark-400">
              Connected to <span className="text-primary-400">{status.teamName}</span>
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 text-dark-400 hover:text-white transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Recent Channels */}
      {recentChannels.length > 0 && (
        <div className="mb-4">
          <label className="block text-sm text-dark-300 mb-2">Recent Channels</label>
          <div className="flex flex-wrap gap-2">
            {recentChannels.map((channel) => (
              <button
                key={channel.id}
                onClick={() => setSelectedChannel(channel.id)}
                className={`
                  px-3 py-1.5 rounded-full text-sm transition-colors
                  ${selectedChannel === channel.id
                    ? 'bg-primary-500 text-white'
                    : 'bg-dark-800 text-dark-300 hover:bg-dark-700'
                  }
                `}
              >
                {channel.is_private ? (
                  <span className="mr-1">&#128274;</span>
                ) : (
                  <span className="mr-1">#</span>
                )}
                {channel.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Channel Selector */}
      <div className="mb-4">
        <label className="block text-sm text-dark-300 mb-2">Select Channel</label>
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search channels..."
            className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 mb-2"
          />
          <div className="max-h-40 overflow-y-auto bg-dark-800 border border-dark-700 rounded-lg">
            {filteredChannels.length === 0 ? (
              <div className="px-3 py-2 text-dark-500 text-sm">No channels found</div>
            ) : (
              filteredChannels.map((channel) => (
                <button
                  key={channel.id}
                  onClick={() => {
                    setSelectedChannel(channel.id);
                    setSearchQuery('');
                  }}
                  className={`
                    w-full px-3 py-2 text-left text-sm transition-colors flex items-center gap-2
                    ${selectedChannel === channel.id
                      ? 'bg-primary-500/20 text-primary-400'
                      : 'text-dark-300 hover:bg-dark-700'
                    }
                  `}
                >
                  {channel.is_private ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  ) : (
                    <span className="text-dark-500">#</span>
                  )}
                  {channel.name}
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Message Input */}
      <div className="mb-4">
        <label className="block text-sm text-dark-300 mb-2">Message (optional)</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Add a message with your screenshot..."
          rows={3}
          className="w-full px-3 py-2 bg-dark-800 border border-dark-700 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 resize-none"
        />
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handleDisconnect}
          className="px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors text-sm"
        >
          Disconnect
        </button>
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-dark-800 hover:bg-dark-700 text-dark-300 rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleUpload}
          disabled={isUploading || !selectedChannel}
          className="flex-1 px-4 py-2 bg-[#4A154B] hover:bg-[#611f69] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isUploading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Uploading...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Share to Slack
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default SlackShare;
