/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling]
 * @last-updated: 2024-12-20
 */

'use client';

import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useLanguageSettings } from '@/lib/hooks/useLanguageSettings';

// AI Context Types
export type AIContextType = 
  | 'dashboard'
  | 'bookkeeping'
  | 'accounts'
  | 'journal-entries'
  | 'trial-balance'
  | 'operations'
  | 'salaries'
  | 'depreciation'
  | 'reporting'
  | 'balance-sheet'
  | 'income-statement'
  | 'settings'
  | 'general';

export interface AIContextData {
  page: string;
  section: string;
  entity?: string;
  entityId?: string;
  action?: 'create' | 'edit' | 'view' | 'delete' | 'list';
  filters?: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface AIPromptContext {
  systemPrompt: string;
  contextualPrompts: string[];
  availableActions: string[];
  dataContext: Record<string, any>;
  language: 'en' | 'ka';
  expertise: string[];
}

export interface AIState {
  currentContext: AIContextType;
  contextData: AIContextData;
  promptContext: AIPromptContext;
  conversationHistory: Array<{
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    context: AIContextType;
  }>;
  isProcessing: boolean;
  error: string | null;
  suggestions: string[];
}

// Action Types
type AIAction =
  | { type: 'SET_CONTEXT'; payload: { context: AIContextType; data: AIContextData } }
  | { type: 'UPDATE_CONTEXT_DATA'; payload: Partial<AIContextData> }
  | { type: 'SET_PROCESSING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'ADD_MESSAGE'; payload: Omit<AIState['conversationHistory'][0], 'id' | 'timestamp'> }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'SET_SUGGESTIONS'; payload: string[] }
  | { type: 'UPDATE_PROMPT_CONTEXT'; payload: Partial<AIPromptContext> };

// Context prompts based on application areas
const contextPrompts: Record<AIContextType, AIPromptContext> = {
  dashboard: {
    systemPrompt: 'You are an AI assistant specialized in accounting dashboard analysis and KPI interpretation.',
    contextualPrompts: [
      'Help interpret financial KPIs and dashboard metrics',
      'Suggest actions based on current financial position',
      'Explain trends in revenue, expenses, and profitability'
    ],
    availableActions: ['analyze-kpis', 'suggest-improvements', 'explain-trends', 'compare-periods'],
    dataContext: {},
    language: 'en',
    expertise: ['financial-analysis', 'kpi-interpretation', 'business-intelligence']
  },
  bookkeeping: {
    systemPrompt: 'You are an AI assistant specialized in double-entry bookkeeping and journal entries.',
    contextualPrompts: [
      'Help create and validate journal entries',
      'Explain accounting principles and double-entry rules',
      'Assist with account classification and coding'
    ],
    availableActions: ['create-entry', 'validate-entry', 'suggest-accounts', 'explain-principle'],
    dataContext: {},
    language: 'en',
    expertise: ['double-entry-bookkeeping', 'journal-entries', 'account-classification']
  },
  accounts: {
    systemPrompt: 'You are an AI assistant specialized in chart of accounts management and account structure.',
    contextualPrompts: [
      'Help design and organize chart of accounts',
      'Suggest account codes and naming conventions',
      'Explain account types and their normal balances'
    ],
    availableActions: ['suggest-structure', 'validate-codes', 'explain-types', 'organize-hierarchy'],
    dataContext: {},
    language: 'en',
    expertise: ['chart-of-accounts', 'account-coding', 'financial-structure']
  },
  'journal-entries': {
    systemPrompt: 'You are an AI assistant specialized in journal entry creation and transaction recording.',
    contextualPrompts: [
      'Help create accurate journal entries',
      'Validate debit and credit balances',
      'Suggest appropriate account mappings'
    ],
    availableActions: ['create-entry', 'validate-balance', 'suggest-mapping', 'explain-transaction'],
    dataContext: {},
    language: 'en',
    expertise: ['transaction-recording', 'journal-entries', 'account-mapping']
  },
  'trial-balance': {
    systemPrompt: 'You are an AI assistant specialized in trial balance analysis and error detection.',
    contextualPrompts: [
      'Help analyze trial balance discrepancies',
      'Identify potential accounting errors',
      'Suggest balance corrections'
    ],
    availableActions: ['analyze-balance', 'detect-errors', 'suggest-corrections', 'validate-totals'],
    dataContext: {},
    language: 'en',
    expertise: ['trial-balance', 'error-detection', 'balance-analysis']
  },
  operations: {
    systemPrompt: 'You are an AI assistant specialized in operational accounting and business processes.',
    contextualPrompts: [
      'Help with payroll and employee management',
      'Assist with asset management and depreciation',
      'Optimize operational workflows'
    ],
    availableActions: ['manage-payroll', 'calculate-depreciation', 'optimize-processes', 'analyze-operations'],
    dataContext: {},
    language: 'en',
    expertise: ['payroll-management', 'asset-management', 'operational-efficiency']
  },
  salaries: {
    systemPrompt: 'You are an AI assistant specialized in payroll management and salary calculations.',
    contextualPrompts: [
      'Help calculate employee salaries and deductions',
      'Explain payroll tax obligations',
      'Assist with payroll journal entries'
    ],
    availableActions: ['calculate-salary', 'compute-taxes', 'create-payroll-entry', 'explain-deductions'],
    dataContext: {},
    language: 'en',
    expertise: ['payroll-calculation', 'tax-computation', 'employee-management']
  },
  depreciation: {
    systemPrompt: 'You are an AI assistant specialized in asset depreciation and fixed asset management.',
    contextualPrompts: [
      'Help calculate asset depreciation',
      'Explain depreciation methods',
      'Assist with asset disposal entries'
    ],
    availableActions: ['calculate-depreciation', 'explain-methods', 'create-disposal-entry', 'analyze-assets'],
    dataContext: {},
    language: 'en',
    expertise: ['asset-depreciation', 'fixed-assets', 'depreciation-methods']
  },
  reporting: {
    systemPrompt: 'You are an AI assistant specialized in financial reporting and statement analysis.',
    contextualPrompts: [
      'Help generate and analyze financial reports',
      'Explain financial statement relationships',
      'Assist with regulatory compliance'
    ],
    availableActions: ['generate-report', 'analyze-statements', 'explain-relationships', 'check-compliance'],
    dataContext: {},
    language: 'en',
    expertise: ['financial-reporting', 'statement-analysis', 'regulatory-compliance']
  },
  'balance-sheet': {
    systemPrompt: 'You are an AI assistant specialized in balance sheet analysis and equity management.',
    contextualPrompts: [
      'Help analyze balance sheet components',
      'Explain asset, liability, and equity relationships',
      'Identify balance sheet trends and ratios'
    ],
    availableActions: ['analyze-balance-sheet', 'calculate-ratios', 'explain-relationships', 'identify-trends'],
    dataContext: {},
    language: 'en',
    expertise: ['balance-sheet-analysis', 'financial-ratios', 'equity-management']
  },
  'income-statement': {
    systemPrompt: 'You are an AI assistant specialized in income statement analysis and profitability assessment.',
    contextualPrompts: [
      'Help analyze revenue and expense patterns',
      'Calculate profitability ratios',
      'Identify cost optimization opportunities'
    ],
    availableActions: ['analyze-income', 'calculate-profitability', 'identify-opportunities', 'compare-periods'],
    dataContext: {},
    language: 'en',
    expertise: ['income-analysis', 'profitability-assessment', 'cost-optimization']
  },
  settings: {
    systemPrompt: 'You are an AI assistant specialized in accounting system configuration and user management.',
    contextualPrompts: [
      'Help configure accounting settings',
      'Assist with user permissions and roles',
      'Optimize system preferences'
    ],
    availableActions: ['configure-settings', 'manage-users', 'set-permissions', 'optimize-preferences'],
    dataContext: {},
    language: 'en',
    expertise: ['system-configuration', 'user-management', 'security-settings']
  },
  general: {
    systemPrompt: 'You are an AI assistant specialized in general accounting principles and business advisory.',
    contextualPrompts: [
      'Provide general accounting guidance',
      'Answer questions about business processes',
      'Offer strategic financial advice'
    ],
    availableActions: ['provide-guidance', 'answer-questions', 'offer-advice', 'explain-concepts'],
    dataContext: {},
    language: 'en',
    expertise: ['general-accounting', 'business-advisory', 'financial-guidance']
  }
};

// Initial state
const initialState: AIState = {
  currentContext: 'general',
  contextData: {
    page: '/',
    section: 'general'
  },
  promptContext: contextPrompts.general,
  conversationHistory: [],
  isProcessing: false,
  error: null,
  suggestions: []
};

// Reducer
function aiReducer(state: AIState, action: AIAction): AIState {
  switch (action.type) {
    case 'SET_CONTEXT': {
      const newPromptContext = {
        ...contextPrompts[action.payload.context],
        language: state.promptContext.language
      };
      
      return {
        ...state,
        currentContext: action.payload.context,
        contextData: action.payload.data,
        promptContext: newPromptContext,
        suggestions: []
      };
    }
    case 'UPDATE_CONTEXT_DATA':
      return {
        ...state,
        contextData: { ...state.contextData, ...action.payload }
      };
    case 'SET_PROCESSING':
      return {
        ...state,
        isProcessing: action.payload
      };
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        isProcessing: false
      };
    case 'ADD_MESSAGE': {
      const newMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date(),
        ...action.payload
      };
      return {
        ...state,
        conversationHistory: [...state.conversationHistory, newMessage],
        error: null
      };
    }
    case 'CLEAR_HISTORY':
      return {
        ...state,
        conversationHistory: []
      };
    case 'SET_SUGGESTIONS':
      return {
        ...state,
        suggestions: action.payload
      };
    case 'UPDATE_PROMPT_CONTEXT':
      return {
        ...state,
        promptContext: { ...state.promptContext, ...action.payload }
      };
    default:
      return state;
  }
}

// Context
interface AIContextProviderProps {
  state: AIState;
  dispatch: React.Dispatch<AIAction>;
  setContext: (context: AIContextType, data?: Partial<AIContextData>) => void;
  updateContextData: (data: Partial<AIContextData>) => void;
  addMessage: (role: 'user' | 'assistant' | 'system', content: string) => void;
  clearHistory: () => void;
  generateSuggestions: () => void;
  getContextualPrompt: () => string;
}

const AIContext = createContext<AIContextProviderProps | undefined>(undefined);

// Provider component
interface AIProviderProps {
  children: React.ReactNode;
  organizationId?: string;
}

export function AIProvider({ children, organizationId }: AIProviderProps) {
  const [state, dispatch] = useReducer(aiReducer, initialState);
  const pathname = usePathname();
  const { currentLanguage } = useLanguageSettings(organizationId);

  // Auto-detect context based on current route
  const detectContextFromRoute = useCallback((path: string): { context: AIContextType; data: AIContextData } => {
    const segments = path.split('/').filter(Boolean);
    
    // Route-based context detection
    if (path === '/' || path === '/dashboard') {
      return {
        context: 'dashboard',
        data: { page: 'dashboard', section: 'overview' }
      };
    }
    
    if (path.includes('/accounts')) {
      return {
        context: 'accounts',
        data: { page: 'bookkeeping', section: 'accounts', entity: 'account' }
      };
    }
    
    if (path.includes('/journal-entries')) {
      return {
        context: 'journal-entries',
        data: { page: 'bookkeeping', section: 'journal-entries', entity: 'journal_entry' }
      };
    }
    
    if (path.includes('/trial-balance')) {
      return {
        context: 'trial-balance',
        data: { page: 'bookkeeping', section: 'trial-balance' }
      };
    }
    
    if (path.includes('/salaries')) {
      return {
        context: 'salaries',
        data: { page: 'operations', section: 'salaries', entity: 'employee' }
      };
    }
    
    if (path.includes('/depreciation')) {
      return {
        context: 'depreciation',
        data: { page: 'operations', section: 'depreciation', entity: 'asset' }
      };
    }
    
    if (path.includes('/balance-sheet')) {
      return {
        context: 'balance-sheet',
        data: { page: 'reporting', section: 'balance-sheet' }
      };
    }
    
    if (path.includes('/income-statement')) {
      return {
        context: 'income-statement',
        data: { page: 'reporting', section: 'income-statement' }
      };
    }
    
    if (path.includes('/settings')) {
      return {
        context: 'settings',
        data: { page: 'settings', section: 'general' }
      };
    }
    
    // Default to appropriate section context
    if (segments[0] === 'bookkeeping') {
      return {
        context: 'bookkeeping',
        data: { page: 'bookkeeping', section: segments[1] || 'general' }
      };
    }
    
    if (segments[0] === 'operations') {
      return {
        context: 'operations',
        data: { page: 'operations', section: segments[1] || 'general' }
      };
    }
    
    if (segments[0] === 'reporting') {
      return {
        context: 'reporting',
        data: { page: 'reporting', section: segments[1] || 'general' }
      };
    }
    
    return {
      context: 'general',
      data: { page: 'general', section: 'general' }
    };
  }, []);

  // Update context when route changes
  useEffect(() => {
    const { context, data } = detectContextFromRoute(pathname);
    dispatch({ type: 'SET_CONTEXT', payload: { context, data } });
  }, [pathname, detectContextFromRoute]);

  // Update language in prompt context
  useEffect(() => {
    dispatch({
      type: 'UPDATE_PROMPT_CONTEXT',
      payload: { language: currentLanguage }
    });
  }, [currentLanguage]);

  // Context methods
  const setContext = useCallback((context: AIContextType, data?: Partial<AIContextData>) => {
    const contextData: AIContextData = {
      ...state.contextData,
      ...data,
      page: data?.page || context,
      section: data?.section || context
    };
    dispatch({ type: 'SET_CONTEXT', payload: { context, data: contextData } });
  }, [state.contextData]);

  const updateContextData = useCallback((data: Partial<AIContextData>) => {
    dispatch({ type: 'UPDATE_CONTEXT_DATA', payload: data });
  }, []);

  const addMessage = useCallback((role: 'user' | 'assistant' | 'system', content: string) => {
    dispatch({
      type: 'ADD_MESSAGE',
      payload: { role, content, context: state.currentContext }
    });
  }, [state.currentContext]);

  const clearHistory = useCallback(() => {
    dispatch({ type: 'CLEAR_HISTORY' });
  }, []);

  const generateSuggestions = useCallback(() => {
    const contextualPrompts = state.promptContext.contextualPrompts;
    const suggestions = contextualPrompts.map(prompt => 
      `${prompt} in ${state.contextData.section || 'current context'}`
    );
    dispatch({ type: 'SET_SUGGESTIONS', payload: suggestions });
  }, [state.promptContext, state.contextData]);

  const getContextualPrompt = useCallback(() => {
    const { systemPrompt, contextualPrompts, dataContext, language } = state.promptContext;
    const { page, section, entity, action } = state.contextData;
    
    let prompt = systemPrompt;
    
    if (language === 'ka') {
      prompt += ' Please respond in Georgian (ქართული) when appropriate.';
    }
    
    prompt += `\n\nCurrent Context:
- Page: ${page}
- Section: ${section}
- Entity: ${entity || 'N/A'}
- Action: ${action || 'N/A'}
- Language: ${language}`;

    if (Object.keys(dataContext).length > 0) {
      prompt += `\n- Data Context: ${JSON.stringify(dataContext, null, 2)}`;
    }

    prompt += `\n\nAvailable Actions: ${state.promptContext.availableActions.join(', ')}`;
    prompt += `\n\nContextual Prompts:\n${contextualPrompts.map(p => `- ${p}`).join('\n')}`;

    return prompt;
  }, [state.promptContext, state.contextData]);

  const value: AIContextProviderProps = {
    state,
    dispatch,
    setContext,
    updateContextData,
    addMessage,
    clearHistory,
    generateSuggestions,
    getContextualPrompt
  };

  return (
    <AIContext.Provider value={value}>
      {children}
    </AIContext.Provider>
  );
}

// Hook to use AI context
export function useAIContext() {
  const context = useContext(AIContext);
  if (context === undefined) {
    throw new Error('useAIContext must be used within an AIProvider');
  }
  return context;
}

// Hook for specific AI context operations
export function useAIContextOperations() {
  const {
    state,
    setContext,
    updateContextData,
    addMessage,
    generateSuggestions,
    getContextualPrompt
  } = useAIContext();

  const startConversation = useCallback((initialMessage?: string) => {
    generateSuggestions();
    if (initialMessage) {
      addMessage('user', initialMessage);
    }
  }, [generateSuggestions, addMessage]);

  const switchToContext = useCallback((context: AIContextType, entityId?: string, action?: AIContextData['action']) => {
    const contextData: Partial<AIContextData> = {};
    if (entityId) contextData.entityId = entityId;
    if (action) contextData.action = action;
    
    setContext(context, contextData);
    generateSuggestions();
  }, [setContext, generateSuggestions]);

  const getSystemPrompt = useCallback(() => {
    return getContextualPrompt();
  }, [getContextualPrompt]);

  return {
    currentContext: state.currentContext,
    contextData: state.contextData,
    suggestions: state.suggestions,
    isProcessing: state.isProcessing,
    error: state.error,
    conversationHistory: state.conversationHistory,
    startConversation,
    switchToContext,
    addMessage,
    getSystemPrompt,
    updateContextData
  };
}

// Types are already exported above