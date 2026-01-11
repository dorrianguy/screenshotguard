// AI Assistant Types - 100% Local, No Cloud Dependency

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface AIContext {
  currentView: string;
  recentActions: string[];
  detectedPatterns: string[];
  settings?: {
    redactionStyle: string;
    sensitivityLevel: string;
  };
}

export interface AIResponse {
  content: string;
  source: 'ollama' | 'cloud' | 'fallback';
  suggestedActions?: SuggestedAction[];
}

export interface SuggestedAction {
  id: string;
  label: string;
  action: string;
  description?: string;
}

export interface OllamaStatus {
  available: boolean;
  model?: string;
  error?: string;
}

// Pre-defined quick questions for the UI
export const QUICK_QUESTIONS = [
  {
    id: 'add-patterns',
    question: 'How do I add custom patterns?',
    category: 'patterns',
  },
  {
    id: 'blur-vs-pixelate',
    question: "What's the difference between blur and pixelate?",
    category: 'redaction',
  },
  {
    id: 'hotkey-setup',
    question: 'How do I set up keyboard shortcuts?',
    category: 'settings',
  },
  {
    id: 'auto-detect',
    question: 'How does automatic detection work?',
    category: 'detection',
  },
  {
    id: 'sensitivity',
    question: 'What does sensitivity level affect?',
    category: 'settings',
  },
  {
    id: 'industry-patterns',
    question: 'What patterns should I use for my industry?',
    category: 'patterns',
  },
] as const;

// Industry pattern suggestions
export interface IndustryPatternSuggestion {
  industry: string;
  patterns: string[];
  description: string;
}

export const INDUSTRY_PATTERNS: IndustryPatternSuggestion[] = [
  {
    industry: 'Healthcare',
    patterns: ['Patient ID', 'Medical Record Number', 'HIPAA identifiers', 'Prescription numbers'],
    description: 'Patterns for protecting PHI (Protected Health Information)',
  },
  {
    industry: 'Finance',
    patterns: ['Account numbers', 'Routing numbers', 'SSN', 'Credit card numbers', 'Tax IDs'],
    description: 'Patterns for financial data protection and PCI compliance',
  },
  {
    industry: 'Software Development',
    patterns: ['API keys', 'Tokens', 'Private keys', 'Connection strings', 'Webhook URLs'],
    description: 'Patterns for protecting secrets in code and configurations',
  },
  {
    industry: 'Legal',
    patterns: ['Case numbers', 'Client IDs', 'SSN', 'Contract references'],
    description: 'Patterns for attorney-client privilege and confidential documents',
  },
  {
    industry: 'Education',
    patterns: ['Student IDs', 'FERPA identifiers', 'Grade information', 'Parent contact info'],
    description: 'Patterns for student data privacy (FERPA compliance)',
  },
  {
    industry: 'General Business',
    patterns: ['Employee IDs', 'Email addresses', 'Phone numbers', 'Internal project codes'],
    description: 'Common patterns for general business confidentiality',
  },
];

// IPC channels for AI assistant
export const AI_IPC_CHANNELS = {
  AI_QUERY: 'ai:query',
  AI_CHECK_OLLAMA: 'ai:check-ollama',
  AI_GET_CONTEXT: 'ai:get-context',
} as const;
