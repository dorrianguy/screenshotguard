import React, { useState, useEffect } from 'react';
import { SecretPattern, PatternCategory } from '../../shared/types';
import { v4 as uuidv4 } from 'uuid';
import PatternBuilder from '../components/PatternBuilder';
import PatternList from '../components/PatternList';

function PatternsPage() {
  const [patterns, setPatterns] = useState<SecretPattern[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingPattern, setEditingPattern] = useState<SecretPattern | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<PatternCategory | 'all'>('all');

  useEffect(() => {
    loadPatterns();
  }, []);

  const loadPatterns = async () => {
    setIsLoading(true);
    try {
      const loadedPatterns = await window.electronAPI.getPatterns();
      setPatterns(loadedPatterns);
    } catch (e) {
      console.error('Failed to load patterns:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePattern = async (id: string) => {
    const updated = patterns.map(p =>
      p.id === id ? { ...p, enabled: !p.enabled } : p
    );
    setPatterns(updated);
    await window.electronAPI.setPatterns(updated);
  };

  const handleDeletePattern = async (id: string) => {
    const pattern = patterns.find(p => p.id === id);
    if (pattern?.builtIn) return;

    const updated = await window.electronAPI.deletePattern(id);
    setPatterns(updated);
  };

  const handleSavePattern = async (pattern: SecretPattern) => {
    if (editingPattern) {
      // Update existing pattern
      const updated = patterns.map(p =>
        p.id === editingPattern.id ? { ...pattern, id: editingPattern.id } : p
      );
      setPatterns(updated);
      await window.electronAPI.setPatterns(updated);
    } else {
      // Add new pattern
      const newPattern = { ...pattern, id: uuidv4(), builtIn: false };
      const updated = await window.electronAPI.addPattern(newPattern);
      setPatterns(updated);
    }
    setShowBuilder(false);
    setEditingPattern(null);
  };

  const handleEditPattern = (pattern: SecretPattern) => {
    setEditingPattern(pattern);
    setShowBuilder(true);
  };

  const handleImportPatterns = async (newPatterns: SecretPattern[]) => {
    // Add all imported patterns
    let currentPatterns = [...patterns];
    for (const pattern of newPatterns) {
      currentPatterns = await window.electronAPI.addPattern(pattern);
    }
    setPatterns(currentPatterns);
  };

  const handleAddPattern = () => {
    setEditingPattern(null);
    setShowBuilder(true);
  };

  const handleCancelBuilder = () => {
    setShowBuilder(false);
    setEditingPattern(null);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-dark-800">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Detection Patterns</h1>
            <p className="text-sm text-dark-500">Configure patterns for detecting sensitive data</p>
          </div>
          <button
            onClick={handleAddPattern}
            className="flex items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Pattern
          </button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <svg className="w-8 h-8 animate-spin text-primary-500 mx-auto" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="text-dark-500 mt-2">Loading patterns...</p>
          </div>
        </div>
      ) : (
        <PatternList
          patterns={patterns}
          onToggle={handleTogglePattern}
          onEdit={handleEditPattern}
          onDelete={handleDeletePattern}
          onImport={handleImportPatterns}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterCategory={filterCategory}
          onFilterChange={setFilterCategory}
        />
      )}

      {/* Pattern Builder Modal */}
      {showBuilder && (
        <PatternBuilder
          pattern={editingPattern}
          onSave={handleSavePattern}
          onCancel={handleCancelBuilder}
        />
      )}
    </div>
  );
}

export default PatternsPage;
