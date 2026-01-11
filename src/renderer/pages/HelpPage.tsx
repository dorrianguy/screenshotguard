import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  helpTopics,
  HelpTopic,
  HelpCategory,
  helpCategories,
  searchHelpTopics,
  getTopicsByCategory,
  getRelatedTopics,
  getTopicById,
  keyboardShortcuts,
} from '../../shared/helpContent';
import { KeyboardHint } from '../components/HelpTooltip';

interface HelpPageProps {
  initialTopicId?: string;
  onClose?: () => void;
}

function HelpPage({ initialTopicId, onClose }: HelpPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<HelpCategory | 'all'>('all');
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(
    initialTopicId ? getTopicById(initialTopicId) || null : null
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Filter topics based on search and category
  const filteredTopics = useMemo(() => {
    let topics = searchQuery ? searchHelpTopics(searchQuery) : helpTopics;
    if (selectedCategory !== 'all') {
      topics = topics.filter((t) => t.category === selectedCategory);
    }
    return topics;
  }, [searchQuery, selectedCategory]);

  // Group topics by category when not searching
  const groupedTopics = useMemo(() => {
    if (searchQuery || selectedCategory !== 'all') {
      return null;
    }
    return helpCategories.reduce((acc, cat) => {
      acc[cat.id] = getTopicsByCategory(cat.id);
      return acc;
    }, {} as Record<HelpCategory, HelpTopic[]>);
  }, [searchQuery, selectedCategory]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Focus search with /
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      // Close with Escape
      if (e.key === 'Escape') {
        if (selectedTopic) {
          setSelectedTopic(null);
        } else if (searchQuery) {
          setSearchQuery('');
        } else if (onClose) {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedTopic, searchQuery, onClose]);

  // Scroll to top when selecting a topic
  useEffect(() => {
    if (selectedTopic && contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [selectedTopic]);

  // Handle initial topic
  useEffect(() => {
    if (initialTopicId) {
      const topic = getTopicById(initialTopicId);
      if (topic) {
        setSelectedTopic(topic);
        setSelectedCategory(topic.category);
      }
    }
  }, [initialTopicId]);

  const getCategoryIcon = (iconName: string) => {
    const icons: Record<string, React.ReactNode> = {
      rocket: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
        </svg>
      ),
      camera: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      search: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
      'eye-off': (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
        </svg>
      ),
      code: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      ),
      settings: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      keyboard: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
      'help-circle': (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    };
    return icons[iconName] || icons['help-circle'];
  };

  return (
    <div className="h-full flex flex-col bg-dark-900">
      {/* Header */}
      <div className="flex-shrink-0 px-6 py-4 border-b border-dark-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">Help & Documentation</h1>
              <p className="text-sm text-dark-400">Learn how to use ScreenshotGuard</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-dark-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help topics... (press / to focus)"
            className="w-full pl-10 pr-4 py-2.5 bg-dark-800 border border-dark-700 rounded-lg text-white placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500 hover:text-dark-400"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-2">
          <button
            onClick={() => {
              setSelectedCategory('all');
              setSelectedTopic(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-primary-500/20 text-primary-400'
                : 'bg-dark-800 text-dark-400 hover:text-dark-300'
            }`}
          >
            All Topics
          </button>
          {helpCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                setSelectedTopic(null);
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-primary-500/20 text-primary-400'
                  : 'bg-dark-800 text-dark-400 hover:text-dark-300'
              }`}
            >
              {getCategoryIcon(cat.icon)}
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div ref={contentRef} className="flex-1 overflow-y-auto">
        {selectedTopic ? (
          <TopicContent
            topic={selectedTopic}
            onBack={() => setSelectedTopic(null)}
            onSelectTopic={setSelectedTopic}
          />
        ) : (
          <TopicList
            topics={filteredTopics}
            groupedTopics={groupedTopics}
            searchQuery={searchQuery}
            getCategoryIcon={getCategoryIcon}
            onSelectTopic={setSelectedTopic}
          />
        )}
      </div>

      {/* Footer with keyboard hints */}
      <div className="flex-shrink-0 px-6 py-3 border-t border-dark-800 flex items-center justify-between text-xs text-dark-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 bg-dark-800 rounded text-dark-400">/</kbd>
            Search
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 bg-dark-800 rounded text-dark-400">Esc</kbd>
            {selectedTopic ? 'Back' : 'Close'}
          </span>
        </div>
        <span>Press F1 anywhere for quick help</span>
      </div>
    </div>
  );
}

// Topic list view
interface TopicListProps {
  topics: HelpTopic[];
  groupedTopics: Record<HelpCategory, HelpTopic[]> | null;
  searchQuery: string;
  getCategoryIcon: (icon: string) => React.ReactNode;
  onSelectTopic: (topic: HelpTopic) => void;
}

function TopicList({
  topics,
  groupedTopics,
  searchQuery,
  getCategoryIcon,
  onSelectTopic,
}: TopicListProps) {
  if (topics.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center px-6">
        <svg className="w-12 h-12 text-dark-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h3 className="text-lg font-medium text-dark-400 mb-1">No results found</h3>
        <p className="text-dark-500">
          Try searching for something else or browse categories above.
        </p>
      </div>
    );
  }

  // If we have grouped topics and no search, show by category
  if (groupedTopics && !searchQuery) {
    return (
      <div className="p-6 space-y-8">
        {helpCategories.map((cat) => {
          const catTopics = groupedTopics[cat.id];
          if (!catTopics || catTopics.length === 0) return null;
          return (
            <div key={cat.id}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-dark-500">{getCategoryIcon(cat.icon)}</span>
                <h2 className="text-sm font-medium text-dark-400 uppercase tracking-wider">
                  {cat.label}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {catTopics.map((topic) => (
                  <TopicCard key={topic.id} topic={topic} onClick={() => onSelectTopic(topic)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Otherwise show flat list (search results or filtered)
  return (
    <div className="p-6">
      {searchQuery && (
        <p className="text-sm text-dark-500 mb-4">
          {topics.length} result{topics.length !== 1 ? 's' : ''} for "{searchQuery}"
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {topics.map((topic) => (
          <TopicCard key={topic.id} topic={topic} onClick={() => onSelectTopic(topic)} />
        ))}
      </div>
    </div>
  );
}

// Topic card component
interface TopicCardProps {
  topic: HelpTopic;
  onClick: () => void;
}

function TopicCard({ topic, onClick }: TopicCardProps) {
  return (
    <button
      onClick={onClick}
      className="text-left p-4 bg-dark-800 hover:bg-dark-700 border border-dark-700 hover:border-dark-600 rounded-lg transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-white group-hover:text-primary-400 transition-colors mb-1">
            {topic.title}
          </h3>
          <p className="text-sm text-dark-400 line-clamp-2">{topic.shortDescription}</p>
        </div>
        <svg
          className="w-5 h-5 text-dark-600 group-hover:text-dark-400 transition-colors flex-shrink-0 mt-1"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
      {topic.keyboardShortcut && (
        <div className="mt-2">
          <KeyboardHint shortcut={topic.keyboardShortcut} />
        </div>
      )}
    </button>
  );
}

// Topic content view
interface TopicContentProps {
  topic: HelpTopic;
  onBack: () => void;
  onSelectTopic: (topic: HelpTopic) => void;
}

function TopicContent({ topic, onBack, onSelectTopic }: TopicContentProps) {
  const relatedTopics = getRelatedTopics(topic.id);

  return (
    <div className="p-6 max-w-3xl">
      {/* Back button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-dark-400 hover:text-dark-300 transition-colors mb-6"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to topics
      </button>

      {/* Category badge */}
      <div className="inline-block px-2.5 py-1 bg-primary-500/20 text-primary-400 text-xs font-medium rounded-full mb-4 capitalize">
        {topic.category.replace('-', ' ')}
      </div>

      {/* Title */}
      <h1 className="text-2xl font-bold text-white mb-2">{topic.title}</h1>
      <p className="text-dark-400 mb-6">{topic.shortDescription}</p>

      {/* Keyboard shortcut */}
      {topic.keyboardShortcut && (
        <div className="flex items-center gap-3 mb-6 p-4 bg-dark-800 rounded-lg border border-dark-700">
          <span className="text-dark-400 text-sm">Keyboard shortcut:</span>
          <KeyboardHint shortcut={topic.keyboardShortcut} />
        </div>
      )}

      {/* Content */}
      <div className="prose prose-invert prose-sm max-w-none">
        {renderMarkdownContent(topic.fullContent)}
      </div>

      {/* Related topics */}
      {relatedTopics.length > 0 && (
        <div className="mt-8 pt-6 border-t border-dark-700">
          <h3 className="text-sm font-medium text-dark-400 mb-4">Related Topics</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {relatedTopics.map((related) => (
              <button
                key={related.id}
                onClick={() => onSelectTopic(related)}
                className="text-left p-3 bg-dark-800 hover:bg-dark-700 rounded-lg transition-colors group"
              >
                <span className="text-dark-300 group-hover:text-primary-400 transition-colors">
                  {related.title}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Simple markdown-like content renderer
function renderMarkdownContent(content: string): React.ReactNode {
  const paragraphs = content.split('\n\n');

  return paragraphs.map((paragraph, index) => {
    // Headers
    if (paragraph.startsWith('**') && paragraph.endsWith('**') && !paragraph.slice(2, -2).includes('**')) {
      return (
        <h3 key={index} className="text-lg font-semibold text-white mt-6 mb-3">
          {paragraph.slice(2, -2)}
        </h3>
      );
    }

    // Bullet lists
    if (paragraph.startsWith('- ')) {
      const items = paragraph.split('\n').filter((line) => line.startsWith('- '));
      return (
        <ul key={index} className="list-disc list-inside text-dark-400 space-y-2 mb-4">
          {items.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item.substring(2))}</li>
          ))}
        </ul>
      );
    }

    // Numbered lists
    if (/^\d+\.\s/.test(paragraph)) {
      const items = paragraph.split('\n').filter((line) => /^\d+\.\s/.test(line));
      return (
        <ol key={index} className="list-decimal list-inside text-dark-400 space-y-2 mb-4">
          {items.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item.replace(/^\d+\.\s/, ''))}</li>
          ))}
        </ol>
      );
    }

    // Regular paragraphs
    return (
      <p key={index} className="text-dark-400 mb-4 leading-relaxed">
        {renderInlineMarkdown(paragraph)}
      </p>
    );
  });
}

// Render inline markdown (bold, code, etc.)
function renderInlineMarkdown(text: string): React.ReactNode {
  // Split by backticks for inline code
  const parts = text.split(/`([^`]+)`/);

  return parts.map((part, i) => {
    if (i % 2 === 1) {
      // Code
      return (
        <code key={i} className="px-1.5 py-0.5 bg-dark-700 rounded text-primary-400 text-sm font-mono">
          {part}
        </code>
      );
    }
    // Handle bold text
    const boldParts = part.split(/\*\*([^*]+)\*\*/);
    return boldParts.map((boldPart, j) => {
      if (j % 2 === 1) {
        return (
          <strong key={`${i}-${j}`} className="text-white font-medium">
            {boldPart}
          </strong>
        );
      }
      return boldPart;
    });
  });
}

export default HelpPage;
