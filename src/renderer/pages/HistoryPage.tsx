import React, { useState, useEffect, useCallback } from 'react';
import { HistoryCapture, HistoryViewMode, HistoryFilterType, HistoryStats } from '../../shared/types';
import HistoryItem from '../components/HistoryItem';
import BulkActions from '../components/BulkActions';

interface HistoryPageProps {
  onOpenCapture: (capture: HistoryCapture) => void;
}

function HistoryPage({ onOpenCapture }: HistoryPageProps) {
  const [captures, setCaptures] = useState<HistoryCapture[]>([]);
  const [groupedCaptures, setGroupedCaptures] = useState<Record<string, HistoryCapture[]>>({});
  const [stats, setStats] = useState<HistoryStats | null>(null);
  const [viewMode, setViewMode] = useState<HistoryViewMode>('grid');
  const [filterType, setFilterType] = useState<HistoryFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Load captures
  const loadCaptures = useCallback(async () => {
    setIsLoading(true);
    try {
      const filter: any = {};

      if (filterType === 'redacted') {
        filter.redactedOnly = true;
      } else if (filterType === 'shared') {
        filter.sharedOnly = true;
      } else if (filterType === 'favorites') {
        filter.favoritesOnly = true;
      }

      if (searchQuery) {
        filter.search = searchQuery;
      }

      const [capturesData, groupedData, statsData] = await Promise.all([
        window.electronAPI.historyGetCaptures(filter),
        window.electronAPI.historyGetGrouped(),
        window.electronAPI.historyGetStats(),
      ]);

      setCaptures(capturesData);
      setGroupedCaptures(groupedData);
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load captures:', error);
      showNotification('error', 'Failed to load capture history');
    } finally {
      setIsLoading(false);
    }
  }, [filterType, searchQuery]);

  useEffect(() => {
    loadCaptures();
  }, [loadCaptures]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  // Selection handlers
  const handleSelect = (id: string, multi: boolean) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev);
      if (multi) {
        if (newSet.has(id)) {
          newSet.delete(id);
        } else {
          newSet.add(id);
        }
      } else {
        if (newSet.has(id) && newSet.size === 1) {
          newSet.delete(id);
        } else {
          newSet.clear();
          newSet.add(id);
        }
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(captures.map(c => c.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  // Action handlers
  const handleToggleFavorite = async (id: string) => {
    try {
      await window.electronAPI.historyToggleFavorite(id);
      await loadCaptures();
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
      showNotification('error', 'Failed to update favorite status');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await window.electronAPI.historyDeleteCapture(id, false);
      setSelectedIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
      await loadCaptures();
      showNotification('success', 'Capture deleted');
    } catch (error) {
      console.error('Failed to delete capture:', error);
      showNotification('error', 'Failed to delete capture');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;

    try {
      const ids = Array.from(selectedIds);
      await window.electronAPI.historyDeleteCaptures(ids, false);
      setSelectedIds(new Set());
      await loadCaptures();
      showNotification('success', `Deleted ${ids.length} capture(s)`);
    } catch (error) {
      console.error('Failed to delete captures:', error);
      showNotification('error', 'Failed to delete captures');
    }
  };

  const handleShare = async (id: string) => {
    // Find the capture and open it for sharing
    const capture = captures.find(c => c.id === id);
    if (capture) {
      onOpenCapture(capture);
    }
  };

  const handleBulkExport = async () => {
    if (selectedIds.size === 0) return;

    try {
      // Open save dialog for export location
      const location = await window.electronAPI.openSaveDialog();
      if (!location) return;

      // Export each selected capture
      let exportCount = 0;
      for (const id of selectedIds) {
        const capture = captures.find(c => c.id === id);
        if (capture) {
          const imageResult = await window.electronAPI.historyReadImage(capture.filepath);
          if (imageResult.success && imageResult.imageData) {
            const filename = `capture-${capture.timestamp}.png`;
            await window.electronAPI.saveImage(imageResult.imageData, `${location}/${filename}`);
            exportCount++;
          }
        }
      }

      showNotification('success', `Exported ${exportCount} capture(s)`);
    } catch (error) {
      console.error('Failed to export captures:', error);
      showNotification('error', 'Failed to export captures');
    }
  };

  const handleBulkReRedact = async () => {
    if (selectedIds.size === 0) return;

    // This would open a dialog to select new patterns and re-apply redaction
    // For now, just show a notification
    showNotification('success', 'Re-redaction feature coming soon');
  };

  // Get ordered group keys
  const getOrderedGroupKeys = () => {
    const order = ['Today', 'Yesterday', 'This Week', 'This Month'];
    const keys = Object.keys(groupedCaptures);

    return keys.sort((a, b) => {
      const indexA = order.indexOf(a);
      const indexB = order.indexOf(b);

      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;

      // For month/year groups, sort by date descending
      return b.localeCompare(a);
    });
  };

  // Filter grouped captures based on current filter
  const getFilteredGroupedCaptures = () => {
    const filtered: Record<string, HistoryCapture[]> = {};

    for (const [group, items] of Object.entries(groupedCaptures)) {
      let filteredItems = items;

      if (filterType === 'redacted') {
        filteredItems = items.filter(c => c.redacted);
      } else if (filterType === 'shared') {
        filteredItems = items.filter(c => c.sharedTo.length > 0);
      } else if (filterType === 'favorites') {
        filteredItems = items.filter(c => c.favorite);
      }

      if (searchQuery) {
        filteredItems = filteredItems.filter(c =>
          c.filepath.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }

      if (filteredItems.length > 0) {
        filtered[group] = filteredItems;
      }
    }

    return filtered;
  };

  const filteredGroups = getFilteredGroupedCaptures();
  const orderedKeys = getOrderedGroupKeys().filter(k => filteredGroups[k]);

  return (
    <div className="h-full flex flex-col bg-dark-950">
      {/* Header */}
      <div className="px-6 py-4 border-b border-dark-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-dark-100">Capture History</h1>
            {stats && (
              <p className="text-sm text-dark-400 mt-1">
                {stats.totalCaptures} capture{stats.totalCaptures !== 1 ? 's' : ''}
                {stats.redactedCaptures > 0 && ` - ${stats.redactedCaptures} redacted`}
                {stats.favoriteCaptures > 0 && ` - ${stats.favoriteCaptures} favorite${stats.favoriteCaptures !== 1 ? 's' : ''}`}
              </p>
            )}
          </div>

          {/* View mode toggle */}
          <div className="flex items-center gap-2 bg-dark-800 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded ${viewMode === 'grid' ? 'bg-dark-700 text-primary-400' : 'text-dark-400 hover:text-dark-300'}`}
              title="Grid view"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded ${viewMode === 'list' ? 'bg-dark-700 text-primary-400' : 'text-dark-400 hover:text-dark-300'}`}
              title="List view"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Search and filters */}
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search captures..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-dark-800 border border-dark-700 rounded-lg text-dark-200 placeholder-dark-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1 bg-dark-800 rounded-lg p-1">
            {(['all', 'redacted', 'shared', 'favorites'] as HistoryFilterType[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setFilterType(filter)}
                className={`
                  px-3 py-1.5 text-sm rounded-md transition-colors capitalize
                  ${filterType === filter
                    ? 'bg-dark-700 text-primary-400'
                    : 'text-dark-400 hover:text-dark-300'
                  }
                `}
              >
                {filter === 'all' ? 'All' : filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bulk actions bar */}
      <BulkActions
        selectedCount={selectedIds.size}
        totalCount={captures.length}
        onSelectAll={handleSelectAll}
        onDeselectAll={handleDeselectAll}
        onDelete={handleBulkDelete}
        onExport={handleBulkExport}
        onReRedact={handleBulkReRedact}
      />

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <svg className="w-8 h-8 animate-spin text-primary-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        ) : orderedKeys.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-dark-400">
            <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-lg font-medium mb-2">No captures yet</p>
            <p className="text-sm">Take a screenshot to get started</p>
          </div>
        ) : (
          <div className="space-y-8">
            {orderedKeys.map((group) => (
              <div key={group}>
                <h2 className="text-sm font-medium text-dark-400 mb-3">{group}</h2>
                <div className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4'
                    : 'space-y-2'
                }>
                  {filteredGroups[group].map((capture) => (
                    <HistoryItem
                      key={capture.id}
                      capture={capture}
                      isSelected={selectedIds.has(capture.id)}
                      viewMode={viewMode}
                      onSelect={handleSelect}
                      onClick={onOpenCapture}
                      onToggleFavorite={handleToggleFavorite}
                      onDelete={handleDelete}
                      onShare={handleShare}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Notification */}
      {notification && (
        <div
          className={`
            fixed bottom-4 right-4 px-4 py-3 rounded-lg shadow-lg animate-slide-in
            ${notification.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}
          `}
        >
          <p className="text-white text-sm font-medium">{notification.message}</p>
        </div>
      )}
    </div>
  );
}

export default HistoryPage;
