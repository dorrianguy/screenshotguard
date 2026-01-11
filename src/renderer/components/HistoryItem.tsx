import React, { useState } from 'react';
import { HistoryCapture } from '../../shared/types';

interface HistoryItemProps {
  capture: HistoryCapture;
  isSelected: boolean;
  viewMode: 'grid' | 'list';
  onSelect: (id: string, multi: boolean) => void;
  onClick: (capture: HistoryCapture) => void;
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
  onShare: (id: string) => void;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function HistoryItem({
  capture,
  isSelected,
  viewMode,
  onSelect,
  onClick,
  onToggleFavorite,
  onDelete,
  onShare,
}: HistoryItemProps) {
  const [isHovering, setIsHovering] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const handleCheckboxChange = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(capture.id, e.shiftKey || e.ctrlKey || e.metaKey);
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFavorite(capture.id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(capture.id);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShare(capture.id);
  };

  if (viewMode === 'grid') {
    return (
      <div
        className={`
          relative group rounded-lg overflow-hidden cursor-pointer transition-all
          ${isSelected ? 'ring-2 ring-primary-500 bg-primary-500/10' : 'hover:bg-dark-800/50'}
        `}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => {
          setIsHovering(false);
          setShowPreview(false);
        }}
        onClick={() => onClick(capture)}
      >
        {/* Thumbnail */}
        <div className="aspect-video bg-dark-800 overflow-hidden">
          <img
            src={capture.thumbnail}
            alt={`Capture from ${formatDate(capture.timestamp)}`}
            className="w-full h-full object-cover"
          />

          {/* Badges overlay */}
          <div className="absolute top-2 left-2 flex gap-1">
            {capture.redacted && (
              <span className="bg-primary-500/90 text-white text-xs px-1.5 py-0.5 rounded">
                {capture.redactionCount} redacted
              </span>
            )}
            {capture.sharedTo.length > 0 && (
              <span className="bg-blue-500/90 text-white text-xs px-1.5 py-0.5 rounded">
                Shared
              </span>
            )}
          </div>

          {/* Favorite badge */}
          {capture.favorite && (
            <div className="absolute top-2 right-2">
              <svg className="w-5 h-5 text-yellow-400 fill-current" viewBox="0 0 24 24">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
          )}
        </div>

        {/* Selection checkbox */}
        <div
          className={`
            absolute top-2 left-2 w-5 h-5 rounded border-2 flex items-center justify-center
            transition-opacity cursor-pointer
            ${isSelected ? 'bg-primary-500 border-primary-500' : 'bg-dark-900/50 border-dark-400'}
            ${isHovering || isSelected ? 'opacity-100' : 'opacity-0'}
          `}
          onClick={handleCheckboxChange}
        >
          {isSelected && (
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>

        {/* Hover actions */}
        {isHovering && (
          <div className="absolute bottom-2 right-2 flex gap-1">
            <button
              onClick={handleFavorite}
              className={`
                p-1.5 rounded-lg transition-colors
                ${capture.favorite ? 'bg-yellow-500/20 text-yellow-400' : 'bg-dark-900/80 text-dark-300 hover:text-yellow-400'}
              `}
              title={capture.favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <svg className="w-4 h-4" fill={capture.favorite ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
            </button>
            <button
              onClick={handleShare}
              className="p-1.5 rounded-lg bg-dark-900/80 text-dark-300 hover:text-primary-400 transition-colors"
              title="Share"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </button>
            <button
              onClick={handleDelete}
              className="p-1.5 rounded-lg bg-dark-900/80 text-dark-300 hover:text-red-400 transition-colors"
              title="Delete"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        )}

        {/* Info */}
        <div className="p-2">
          <p className="text-xs text-dark-400">{formatDate(capture.timestamp)}</p>
          <p className="text-xs text-dark-500">
            {capture.width} x {capture.height}
            {capture.filesize ? ` - ${formatFileSize(capture.filesize)}` : ''}
          </p>
        </div>

        {/* Larger preview on hover */}
        {showPreview && (
          <div
            className="fixed z-50 pointer-events-none"
            style={{
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="bg-dark-900 rounded-lg shadow-2xl p-2 border border-dark-700">
              <img
                src={capture.thumbnail}
                alt="Preview"
                className="max-w-md max-h-80 object-contain rounded"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // List view
  return (
    <div
      className={`
        flex items-center gap-4 px-4 py-3 rounded-lg cursor-pointer transition-all
        ${isSelected ? 'bg-primary-500/10 border border-primary-500/50' : 'hover:bg-dark-800/50 border border-transparent'}
      `}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onClick={() => onClick(capture)}
    >
      {/* Checkbox */}
      <div
        className={`
          w-5 h-5 rounded border-2 flex items-center justify-center cursor-pointer flex-shrink-0
          ${isSelected ? 'bg-primary-500 border-primary-500' : 'border-dark-500 hover:border-dark-400'}
        `}
        onClick={handleCheckboxChange}
      >
        {isSelected && (
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>

      {/* Thumbnail */}
      <div className="w-16 h-12 rounded overflow-hidden bg-dark-800 flex-shrink-0">
        <img
          src={capture.thumbnail}
          alt={`Capture from ${formatDate(capture.timestamp)}`}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm text-dark-200 truncate">
            {formatDate(capture.timestamp)}
          </p>
          {capture.favorite && (
            <svg className="w-4 h-4 text-yellow-400 fill-current flex-shrink-0" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <p className="text-xs text-dark-500">
            {capture.width} x {capture.height}
            {capture.filesize ? ` - ${formatFileSize(capture.filesize)}` : ''}
          </p>
          {capture.redacted && (
            <span className="bg-primary-500/20 text-primary-400 text-xs px-1.5 py-0.5 rounded">
              {capture.redactionCount} redacted
            </span>
          )}
          {capture.sharedTo.length > 0 && (
            <span className="bg-blue-500/20 text-blue-400 text-xs px-1.5 py-0.5 rounded">
              Shared
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className={`flex gap-1 ${isHovering ? 'opacity-100' : 'opacity-0'} transition-opacity`}>
        <button
          onClick={handleFavorite}
          className={`
            p-2 rounded-lg transition-colors
            ${capture.favorite ? 'text-yellow-400' : 'text-dark-400 hover:text-yellow-400'}
          `}
          title={capture.favorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <svg className="w-4 h-4" fill={capture.favorite ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
          </svg>
        </button>
        <button
          onClick={handleShare}
          className="p-2 rounded-lg text-dark-400 hover:text-primary-400 transition-colors"
          title="Share"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
        </button>
        <button
          onClick={handleDelete}
          className="p-2 rounded-lg text-dark-400 hover:text-red-400 transition-colors"
          title="Delete"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default HistoryItem;
