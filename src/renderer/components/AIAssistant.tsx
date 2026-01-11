import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AIMessage, AIResponse, QUICK_QUESTIONS, OllamaStatus } from '../../shared/aiTypes';

interface AIAssistantProps {
  currentView: string;
  onNavigate?: (page: string) => void;
  onTriggerAction?: (action: string) => void;
}

// Generate unique IDs
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

export default function AIAssistant({ currentView, onNavigate, onTriggerAction }: AIAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const [showQuickActions, setShowQuickActions] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Check Ollama status on mount
  useEffect(() => {
    window.electronAPI.checkOllamaStatus?.().then(setOllamaStatus).catch(() => {
      setOllamaStatus({ available: false, error: 'Could not check Ollama status' });
    });
  }, []);

  // Add greeting when chat opens for the first time
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      window.electronAPI.getAIGreeting?.().then((response: AIResponse) => {
        setMessages([
          {
            id: generateId(),
            role: 'assistant',
            content: response.content,
            timestamp: new Date(),
          },
        ]);
      }).catch(() => {
        // Fallback greeting if API not available
        setMessages([
          {
            id: generateId(),
            role: 'assistant',
            content: `Hello! I'm your local AI assistant for ScreenshotGuard.\n\nI can help you with pattern configuration, redaction settings, and more. What would you like to know?`,
            timestamp: new Date(),
          },
        ]);
      });
    }
  }, [isOpen, messages.length]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized]);

  const handleSendMessage = useCallback(async (message: string) => {
    if (!message.trim() || isLoading) return;

    const userMessage: AIMessage = {
      id: generateId(),
      role: 'user',
      content: message.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);
    setShowQuickActions(false);

    try {
      const response: AIResponse = await window.electronAPI.queryAI?.(message, currentView) || {
        content: 'AI assistant is not available. Please check the application setup.',
        source: 'fallback',
      };

      const assistantMessage: AIMessage = {
        id: generateId(),
        role: 'assistant',
        content: response.content,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // Handle suggested actions
      if (response.suggestedActions) {
        // Store for display in UI
      }
    } catch (error) {
      const errorMessage: AIMessage = {
        id: generateId(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [currentView, isLoading]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(inputValue);
    }
  };

  const handleQuickQuestion = (question: string) => {
    handleSendMessage(question);
  };

  const handleActionClick = (action: string) => {
    if (action.startsWith('navigate:')) {
      const page = action.replace('navigate:', '');
      onNavigate?.(page);
    } else if (action.startsWith('trigger:')) {
      const trigger = action.replace('trigger:', '');
      onTriggerAction?.(trigger);
    } else if (action.startsWith('ask:')) {
      const question = action.replace('ask:', '');
      handleSendMessage(question);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setShowQuickActions(true);
  };

  // Render markdown-like content
  const renderContent = (content: string) => {
    // Split by code blocks and regular text
    const parts = content.split(/```[\s\S]*?```/g);
    const codeBlocks = content.match(/```[\s\S]*?```/g) || [];

    return (
      <div className="whitespace-pre-wrap">
        {parts.map((part, i) => (
          <React.Fragment key={i}>
            {renderTextWithFormatting(part)}
            {codeBlocks[i] && (
              <pre className="bg-dark-800 rounded p-2 my-2 text-xs overflow-x-auto">
                <code>{codeBlocks[i].replace(/```\w*\n?/g, '').replace(/```$/g, '')}</code>
              </pre>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderTextWithFormatting = (text: string) => {
    // Handle bold (**text**)
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-primary-400">
            {part.slice(2, -2)}
          </strong>
        );
      }
      // Handle bullet points
      if (part.includes('\n- ')) {
        return part.split('\n').map((line, j) => {
          if (line.startsWith('- ')) {
            return (
              <div key={`${i}-${j}`} className="flex items-start gap-2 ml-2">
                <span className="text-primary-400 mt-1">&#8226;</span>
                <span>{line.slice(2)}</span>
              </div>
            );
          }
          return <span key={`${i}-${j}`}>{line}{j < part.split('\n').length - 1 ? '\n' : ''}</span>;
        });
      }
      return <span key={i}>{part}</span>;
    });
  };

  // Floating button when closed
  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-primary-600 hover:bg-primary-500
                   rounded-full shadow-lg flex items-center justify-center transition-all
                   hover:scale-110 z-50"
        title="AI Assistant"
      >
        <svg
          className="w-7 h-7 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
          />
        </svg>
        {ollamaStatus?.available && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-dark-900" />
        )}
      </button>
    );
  }

  // Minimized state
  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-dark-800 border border-dark-600 rounded-lg px-4 py-2
                     flex items-center gap-2 shadow-lg hover:bg-dark-700 transition-colors"
        >
          <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          <span className="text-sm text-gray-300">AI Assistant</span>
          {isLoading && (
            <span className="w-2 h-2 bg-primary-400 rounded-full animate-pulse" />
          )}
        </button>
      </div>
    );
  }

  // Full chat panel
  return (
    <div className="fixed bottom-6 right-6 w-96 h-[500px] bg-dark-800 border border-dark-600
                    rounded-xl shadow-2xl flex flex-col z-50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-dark-900 border-b border-dark-600">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          <span className="font-medium text-gray-200">AI Assistant</span>
          {ollamaStatus?.available ? (
            <span className="text-xs px-2 py-0.5 bg-green-900/50 text-green-400 rounded-full">
              Ollama
            </span>
          ) : (
            <span className="text-xs px-2 py-0.5 bg-yellow-900/50 text-yellow-400 rounded-full">
              Local
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={clearChat}
            className="p-1.5 hover:bg-dark-700 rounded text-gray-400 hover:text-gray-200"
            title="Clear chat"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
          <button
            onClick={() => setIsMinimized(true)}
            className="p-1.5 hover:bg-dark-700 rounded text-gray-400 hover:text-gray-200"
            title="Minimize"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 12H6" />
            </svg>
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 hover:bg-dark-700 rounded text-gray-400 hover:text-gray-200"
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-4 py-2 ${
                message.role === 'user'
                  ? 'bg-primary-600 text-white'
                  : 'bg-dark-700 text-gray-200'
              }`}
            >
              <div className="text-sm">{renderContent(message.content)}</div>
              <div className="text-xs opacity-50 mt-1">
                {new Date(message.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-dark-700 rounded-lg px-4 py-3">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 bg-primary-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-primary-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-primary-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        {/* Quick actions */}
        {showQuickActions && messages.length <= 1 && !isLoading && (
          <div className="space-y-2">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Quick questions</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.slice(0, 4).map((q) => (
                <button
                  key={q.id}
                  onClick={() => handleQuickQuestion(q.question)}
                  className="text-xs px-3 py-1.5 bg-dark-700 hover:bg-dark-600
                             text-gray-300 rounded-full transition-colors"
                >
                  {q.question}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-dark-600">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            className="flex-1 bg-dark-700 border border-dark-600 rounded-lg px-4 py-2
                       text-sm text-gray-200 placeholder-gray-500
                       focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
            disabled={isLoading}
          />
          <button
            onClick={() => handleSendMessage(inputValue)}
            disabled={!inputValue.trim() || isLoading}
            className="p-2 bg-primary-600 hover:bg-primary-500 disabled:bg-dark-600
                       disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2 text-center">
          100% local - your data never leaves your device
        </p>
      </div>
    </div>
  );
}
