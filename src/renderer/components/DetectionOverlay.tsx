import React from 'react';
import { DetectionMatch, SensitiveDataType } from '../../shared/types';

interface DetectionOverlayProps {
  matches: DetectionMatch[];
  imageWidth: number;
  imageHeight: number;
  containerWidth: number;
  containerHeight: number;
  onToggleRedaction: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

const typeColors: Record<SensitiveDataType, { border: string; bg: string; icon: string }> = {
  api_key: { border: 'border-orange-500', bg: 'bg-orange-500/20', icon: '🔑' },
  password: { border: 'border-red-500', bg: 'bg-red-500/20', icon: '🔒' },
  token: { border: 'border-amber-500', bg: 'bg-amber-500/20', icon: '🎫' },
  email: { border: 'border-blue-500', bg: 'bg-blue-500/20', icon: '📧' },
  phone: { border: 'border-violet-500', bg: 'bg-violet-500/20', icon: '📱' },
  ssn: { border: 'border-pink-500', bg: 'bg-pink-500/20', icon: '🆔' },
  credit_card: { border: 'border-emerald-500', bg: 'bg-emerald-500/20', icon: '💳' },
  private_key: { border: 'border-red-600', bg: 'bg-red-600/20', icon: '🔐' },
  connection_string: { border: 'border-indigo-500', bg: 'bg-indigo-500/20', icon: '🔗' },
  custom: { border: 'border-slate-500', bg: 'bg-slate-500/20', icon: '⚡' },
};

function DetectionOverlay({
  matches,
  imageWidth,
  imageHeight,
  containerWidth,
  containerHeight,
  onToggleRedaction,
  selectedId,
  onSelect,
}: DetectionOverlayProps) {
  // Calculate scale to fit image in container
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const scaledWidth = imageWidth * scale;
  const scaledHeight = imageHeight * scale;
  const offsetX = (containerWidth - scaledWidth) / 2;
  const offsetY = (containerHeight - scaledHeight) / 2;

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        left: offsetX,
        top: offsetY,
        width: scaledWidth,
        height: scaledHeight,
      }}
    >
      {matches.map((match) => {
        const colors = typeColors[match.type] || typeColors.custom;
        const x = (match.bounds.x / imageWidth) * scaledWidth;
        const y = (match.bounds.y / imageHeight) * scaledHeight;
        const width = (match.bounds.width / imageWidth) * scaledWidth;
        const height = (match.bounds.height / imageHeight) * scaledHeight;
        const isSelected = selectedId === match.id;

        return (
          <div
            key={match.id}
            className={`
              absolute pointer-events-auto cursor-pointer transition-all duration-150
              border-2 ${colors.border} ${colors.bg}
              ${match.redacted ? 'opacity-90' : 'opacity-50'}
              ${isSelected ? 'ring-2 ring-white ring-offset-1' : ''}
            `}
            style={{
              left: x - 4,
              top: y - 4,
              width: width + 8,
              height: height + 8,
              borderRadius: 4,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(isSelected ? null : match.id);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onToggleRedaction(match.id);
            }}
            title={`${match.patternName}\nDouble-click to ${match.redacted ? 'un-redact' : 'redact'}`}
          >
            {/* Type indicator badge */}
            <div
              className={`
                absolute -top-3 -left-3 w-6 h-6 rounded-full
                flex items-center justify-center text-xs
                ${colors.border.replace('border-', 'bg-')} border-2 border-dark-900
              `}
            >
              {colors.icon}
            </div>

            {/* Redaction toggle indicator */}
            {match.redacted && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="bg-dark-900/80 px-2 py-1 rounded text-xs text-white font-medium">
                  REDACTED
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default DetectionOverlay;
