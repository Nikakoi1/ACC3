/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling]
 * @last-updated: 2024-12-20
 */

'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useAIContext, type AIContextType } from '@/lib/contexts/AIContext';
import { useLanguageSettings } from '@/lib/hooks/useLanguageSettings';

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  context: AIContextType;
  metadata?: Record<string, any>;
}

export interface AIResponse {
  content: string;
  suggestions?: string[];
  actions?: Array<{
    type: string;
    label: string;
    data?: any;
  }>;
  confidence?: number;
}

export interface AIConversationOptions {
  maxTokens?: number;
  temperature?: number;
  includeContext?: boolean;
  includHistory?: boolean;
  maxHistoryMessages?: number;
}

/**
 * Context-Aware AI Hook
 * 
 * Provides intelligent AI assistance that adapts to the current application context.
 * Integrates with the AI context system to provide relevant prompts and suggestions.
 * 
 * Features:
 * - Context-aware prompt generation
 * - Conversation history management
 * - Multilingual support
 * - Streaming responses
 * - Action suggestions
 * - Error handling and recovery
 * 
 * @param organizationId - Current organization ID for context
 * @returns AI conversation interface
 */
export function useContextualAI(organizationId?: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingResponse, setStreamingResponse] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  
  const {
    state,
    addMessage,
    getContextualPrompt,
    updateContextData
  } = useAIContext();
  
  const { currentLanguage } = useLanguageSettings(organizationId);

  /**
   * Cancels any ongoing AI request
   */
  const cancelRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setIsStreaming(false);
    setStreamingResponse('');
  }, []);

  /**
   * Sends a message to the AI with context
   */
  const sendMessage = useCallback(async (
    message: string,
    options: AIConversationOptions = {}
  ): Promise<AIResponse | null> => {
    setError(null);
    setIsLoading(true);
    
    // Cancel any existing request
    cancelRequest();
    
    // Create new abort controller
    abortControllerRef.current = new AbortController();
    
    try {
      // Add user message to history
      addMessage('user', message);
      
      // Build request payload
      const systemPrompt = getContextualPrompt();
      const conversationHistory = options.includHistory !== false 
        ? state.conversationHistory.slice(-(options.maxHistoryMessages || 10))
        : [];
      
      const payload = {
        message,
        systemPrompt,
        conversationHistory,
        context: {
          type: state.currentContext,
          data: state.contextData,
          language: currentLanguage,
          organizationId
        },
        options: {
          maxTokens: options.maxTokens || 2000,
          temperature: options.temperature || 0.7,
          includeContext: options.includeContext !== false
        }
      };

      // Make API request
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) {
        throw new Error(`AI request failed: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Response stream not available');
      }

      setIsStreaming(true);
      let fullResponse = '';
      
      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) break;
          
          const chunk = new TextDecoder().decode(value);
          const lines = chunk.split('\n').filter(line => line.trim());
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              
              if (data === '[DONE]') {
                continue;
              }
              
              try {
                const parsed = JSON.parse(data);
                
                if (parsed.content) {
                  fullResponse += parsed.content;
                  setStreamingResponse(fullResponse);
                }
                
                if (parsed.error) {
                  throw new Error(parsed.error);
                }
              } catch (parseError) {
                console.warn('Failed to parse AI response chunk:', parseError);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
        setIsStreaming(false);
        setStreamingResponse('');
      }

      // Add assistant response to history
      addMessage('assistant', fullResponse);
      
      // Parse final response for actions and suggestions
      const aiResponse: AIResponse = {
        content: fullResponse,
        suggestions: generateContextualSuggestions(),
        confidence: 0.8 // Default confidence
      };

      setIsLoading(false);
      return aiResponse;
      
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return null; // Request was cancelled
      }
      
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setError(errorMessage);
      setIsLoading(false);
      setIsStreaming(false);
      setStreamingResponse('');
      
      return null;
    }
  }, [
    state.currentContext,
    state.contextData,
    state.conversationHistory,
    currentLanguage,
    organizationId,
    addMessage,
    getContextualPrompt,
    cancelRequest
  ]);

  /**
   * Generates contextual suggestions based on current context
   */
  const generateContextualSuggestions = useCallback((): string[] => {
    const context = state.currentContext;
    const section = state.contextData.section;
    
    const baseSuggestions: Record<AIContextType, string[]> = {
      dashboard: [
        'Analyze current financial performance',
        'Show revenue trends for this period',
        'What are the key areas for improvement?'
      ],
      bookkeeping: [
        'Help me create a journal entry',
        'Explain double-entry bookkeeping rules',
        'Validate my account balances'
      ],
      accounts: [
        'Suggest account structure for my business',
        'Explain account types and their purposes',
        'Help organize my chart of accounts'
      ],
      'journal-entries': [
        'Create an entry for this transaction',
        'Check if my debits equal credits',
        'Suggest the correct account mapping'
      ],
      'trial-balance': [
        'Analyze my trial balance for errors',
        'Why doesn\'t my trial balance balance?',
        'Help me find discrepancies'
      ],
      operations: [
        'Calculate employee payroll',
        'Manage asset depreciation',
        'Optimize business processes'
      ],
      salaries: [
        'Calculate net salary after deductions',
        'Explain payroll tax obligations',
        'Create payroll journal entries'
      ],
      depreciation: [
        'Calculate asset depreciation',
        'Explain different depreciation methods',
        'Record asset disposal'
      ],
      reporting: [
        'Generate financial statements',
        'Analyze financial ratios',
        'Prepare regulatory reports'
      ],
      'balance-sheet': [
        'Analyze balance sheet structure',
        'Calculate financial ratios',
        'Explain asset and liability relationships'
      ],
      'income-statement': [
        'Analyze profit and loss trends',
        'Calculate profitability ratios',
        'Identify cost optimization opportunities'
      ],
      settings: [
        'Configure accounting preferences',
        'Set up user permissions',
        'Optimize system settings'
      ],
      general: [
        'Explain accounting principles',
        'Provide business guidance',
        'Answer general questions'
      ]
    };

    return baseSuggestions[context] || baseSuggestions.general;
  }, [state.currentContext, state.contextData]);

  /**
   * Quick action to ask for help with current context
   */
  const askForHelp = useCallback((specific?: string) => {
    const context = state.currentContext;
    const section = state.contextData.section;
    
    let helpMessage = specific || `I need help with ${section || context}`;
    
    if (state.contextData.entity && state.contextData.action) {
      helpMessage += ` - specifically ${state.contextData.action}ing ${state.contextData.entity}`;
    }
    
    return sendMessage(helpMessage);
  }, [state.currentContext, state.contextData, sendMessage]);

  /**
   * Explain current context or specific concept
   */
  const explainConcept = useCallback((concept?: string) => {
    const target = concept || state.currentContext;
    const language = currentLanguage === 'ka' ? 'Georgian' : 'English';
    
    return sendMessage(
      `Please explain ${target} in ${language}. Make it clear and easy to understand.`
    );
  }, [state.currentContext, currentLanguage, sendMessage]);

  /**
   * Get suggestions for current context
   */
  const getSuggestions = useCallback(() => {
    return generateContextualSuggestions();
  }, [generateContextualSuggestions]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      cancelRequest();
    };
  }, [cancelRequest]);

  return {
    // State
    isLoading,
    isStreaming,
    error,
    streamingResponse,
    conversationHistory: state.conversationHistory,
    currentContext: state.currentContext,
    
    // Actions
    sendMessage,
    askForHelp,
    explainConcept,
    getSuggestions,
    cancelRequest,
    
    // Utils
    updateContextData
  };
}

/**
 * AI Quick Actions Hook
 * 
 * Provides quick AI-powered actions for common accounting tasks.
 */
export function useAIQuickActions(organizationId?: string) {
  const { sendMessage } = useContextualAI(organizationId);
  
  const validateJournalEntry = useCallback((entry: any) => {
    return sendMessage(
      `Please validate this journal entry: ${JSON.stringify(entry, null, 2)}. 
       Check if debits equal credits and if accounts are appropriate.`
    );
  }, [sendMessage]);
  
  const suggestAccounts = useCallback((transactionDescription: string) => {
    return sendMessage(
      `For this transaction: "${transactionDescription}", which accounts should I debit and credit?`
    );
  }, [sendMessage]);
  
  const explainRatio = useCallback((ratioName: string, value: number) => {
    return sendMessage(
      `My ${ratioName} ratio is ${value}. What does this mean and how can I improve it?`
    );
  }, [sendMessage]);
  
  const analyzeVariance = useCallback((budgetVsActual: any) => {
    return sendMessage(
      `Please analyze these budget vs actual variances: ${JSON.stringify(budgetVsActual, null, 2)}. 
       What are the main causes and how should I address them?`
    );
  }, [sendMessage]);
  
  return {
    validateJournalEntry,
    suggestAccounts,
    explainRatio,
    analyzeVariance
  };
}

// Types are already exported above