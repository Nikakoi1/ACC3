/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend|backend
 * @principles: Clarity Over Complexity, Data Reliability
 * @standards: AI assistance patterns, Context management
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// AI conversation types
export const AI_CONVERSATION_TYPES = {
  ACCOUNTING_HELP: 'accounting_help',
  TRANSACTION_ANALYSIS: 'transaction_analysis',
  REPORT_GENERATION: 'report_generation',
  POLICY_GUIDANCE: 'policy_guidance',
  ERROR_RESOLUTION: 'error_resolution',
  TRAINING: 'training',
  GENERAL: 'general'
} as const;

// AI message roles
export const AI_MESSAGE_ROLES = {
  USER: 'user',
  ASSISTANT: 'assistant',
  SYSTEM: 'system'
} as const;

// AI conversation status
export const AI_CONVERSATION_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ARCHIVED: 'archived',
  ESCALATED: 'escalated'
} as const;

// AI context types for different business scenarios
export const AI_CONTEXT_TYPES = {
  JOURNAL_ENTRY: 'journal_entry',
  ACCOUNT_ANALYSIS: 'account_analysis',
  RECONCILIATION: 'reconciliation',
  FINANCIAL_REPORTING: 'financial_reporting',
  COMPLIANCE_CHECK: 'compliance_check',
  BUDGET_ANALYSIS: 'budget_analysis',
  AUDIT_PREPARATION: 'audit_preparation',
  TAX_PLANNING: 'tax_planning'
} as const;

// AI conversation schema
export const aiConversationSchema = z.object({
  id: z.string().uuid('Invalid conversation ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  user_id: z.string().uuid('Invalid user ID'),
  
  // Conversation metadata
  title: z.string()
    .min(1, 'Conversation title is required')
    .max(255, 'Conversation title too long'),
  conversation_type: z.enum([
    AI_CONVERSATION_TYPES.ACCOUNTING_HELP,
    AI_CONVERSATION_TYPES.TRANSACTION_ANALYSIS,
    AI_CONVERSATION_TYPES.REPORT_GENERATION,
    AI_CONVERSATION_TYPES.POLICY_GUIDANCE,
    AI_CONVERSATION_TYPES.ERROR_RESOLUTION,
    AI_CONVERSATION_TYPES.TRAINING,
    AI_CONVERSATION_TYPES.GENERAL
  ]),
  description: z.string()
    .max(1000, 'Description too long')
    .optional(),
  
  // Context information
  context_type: z.enum([
    AI_CONTEXT_TYPES.JOURNAL_ENTRY,
    AI_CONTEXT_TYPES.ACCOUNT_ANALYSIS,
    AI_CONTEXT_TYPES.RECONCILIATION,
    AI_CONTEXT_TYPES.FINANCIAL_REPORTING,
    AI_CONTEXT_TYPES.COMPLIANCE_CHECK,
    AI_CONTEXT_TYPES.BUDGET_ANALYSIS,
    AI_CONTEXT_TYPES.AUDIT_PREPARATION,
    AI_CONTEXT_TYPES.TAX_PLANNING
  ]).optional(),
  context_data: z.record(z.string(), z.any()).default({}),
  
  // Related entities
  related_account_ids: z.array(z.string().uuid()).default([]),
  related_journal_entry_ids: z.array(z.string().uuid()).default([]),
  related_report_ids: z.array(z.string().uuid()).default([]),
  
  // Conversation state
  status: z.enum([
    AI_CONVERSATION_STATUS.ACTIVE,
    AI_CONVERSATION_STATUS.COMPLETED,
    AI_CONVERSATION_STATUS.ARCHIVED,
    AI_CONVERSATION_STATUS.ESCALATED
  ]).default(AI_CONVERSATION_STATUS.ACTIVE),
  
  // Analytics and tracking
  message_count: z.number().int().min(0).default(0),
  total_tokens_used: z.number().int().min(0).default(0),
  last_activity_at: z.date().default(() => new Date()),
  resolution_time_minutes: z.number().int().min(0).optional(),
  user_satisfaction_rating: z.number().int().min(1).max(5).optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  completed_at: z.date().optional(),
  archived_at: z.date().optional()
});

// AI message schema
export const aiMessageSchema = z.object({
  id: z.string().uuid('Invalid message ID format'),
  conversation_id: z.string().uuid('Invalid conversation ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Message content
  role: z.enum([
    AI_MESSAGE_ROLES.USER,
    AI_MESSAGE_ROLES.ASSISTANT,
    AI_MESSAGE_ROLES.SYSTEM
  ]),
  content: z.string()
    .min(1, 'Message content is required')
    .max(10000, 'Message content too long'),
  
  // Message metadata
  message_order: z.number().int().min(0),
  tokens_used: z.number().int().min(0).default(0),
  processing_time_ms: z.number().int().min(0).optional(),
  
  // Context and attachments
  context_snapshot: z.record(z.string(), z.any()).optional(),
  attached_files: z.array(z.object({
    file_name: z.string(),
    file_type: z.string(),
    file_size: z.number().int(),
    file_url: z.string().url()
  })).default([]),
  
  // AI model information
  ai_model: z.string().optional(),
  ai_temperature: z.number().min(0).max(2).optional(),
  ai_max_tokens: z.number().int().min(1).optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  user_id: z.string().uuid().optional() // Only for user messages
});

// AI context snapshot schema
export const aiContextSnapshotSchema = z.object({
  id: z.string().uuid('Invalid snapshot ID format'),
  conversation_id: z.string().uuid('Invalid conversation ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Snapshot metadata
  snapshot_name: z.string()
    .min(1, 'Snapshot name is required')
    .max(255, 'Snapshot name too long'),
  description: z.string()
    .max(1000, 'Description too long')
    .optional(),
  
  // Financial context
  financial_data: z.object({
    // Account balances at time of snapshot
    account_balances: z.array(z.object({
      account_id: z.string().uuid(),
      account_code: z.string(),
      account_name: z.string(),
      balance: z.number(),
      balance_date: z.date()
    })).default([]),
    
    // Recent transactions
    recent_transactions: z.array(z.object({
      transaction_id: z.string().uuid(),
      description: z.string(),
      amount: z.number(),
      date: z.date(),
      account_id: z.string().uuid()
    })).default([]),
    
    // Key financial metrics
    financial_metrics: z.record(z.string(), z.number()).default({}),
    
    // Period information
    reporting_period: z.object({
      start_date: z.date(),
      end_date: z.date(),
      period_name: z.string()
    }).optional()
  }).default(() => ({
    account_balances: [],
    recent_transactions: [],
    financial_metrics: {}
  })),
  
  // Organizational context
  organizational_context: z.object({
    organization_name: z.string(),
    fiscal_year_end: z.string(),
    currency: z.string(),
    accounting_method: z.enum(['accrual', 'cash']).default('accrual'),
    industry: z.string().optional(),
    employee_count: z.number().int().optional(),
    annual_revenue: z.number().optional()
  }).optional(),
  
  // User preferences and history
  user_context: z.object({
    user_role: z.string(),
    user_permissions: z.array(z.string()).default([]),
    preferred_language: z.enum(['en', 'ka']).default('en'),
    experience_level: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
    recent_actions: z.array(z.string()).default([]),
    common_tasks: z.array(z.string()).default([])
  }).optional(),
  
  // System state
  system_context: z.object({
    active_features: z.array(z.string()).default([]),
    recent_errors: z.array(z.string()).default([]),
    performance_metrics: z.record(z.string(), z.number()).default({}),
    integration_status: z.record(z.string(), z.string()).default({})
  }).default(() => ({
    active_features: [],
    recent_errors: [],
    performance_metrics: {},
    integration_status: {}
  })),
  
  // Snapshot versioning
  version: z.number().int().min(1).default(1),
  is_current: z.boolean().default(true),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
});

// AI analytics schema
export const aiAnalyticsSchema = z.object({
  id: z.string().uuid('Invalid analytics ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Time period
  period_start: z.date(),
  period_end: z.date(),
  
  // Usage metrics
  total_conversations: z.number().int().min(0).default(0),
  total_messages: z.number().int().min(0).default(0),
  total_tokens_used: z.number().int().min(0).default(0),
  average_conversation_length: z.number().min(0).default(0),
  average_response_time_ms: z.number().min(0).default(0),
  
  // Conversation type breakdown
  conversation_type_breakdown: z.record(z.string(), z.number()).default({}),
  
  // User engagement
  active_users: z.number().int().min(0).default(0),
  user_satisfaction_average: z.number().min(1).max(5).optional(),
  completion_rate: z.number().min(0).max(1).default(0),
  
  // Top queries and topics
  top_queries: z.array(z.object({
    query: z.string(),
    count: z.number().int(),
    category: z.string()
  })).default([]),
  
  // Error tracking
  error_rate: z.number().min(0).max(1).default(0),
  common_errors: z.array(z.string()).default([]),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  calculated_at: z.date().default(() => new Date())
});

// Create schemas
export const createAiConversationSchema = aiConversationSchema.omit({
  id: true,
  message_count: true,
  total_tokens_used: true,
  last_activity_at: true,
  created_at: true,
  updated_at: true,
  completed_at: true,
  archived_at: true
});

export const updateAiConversationSchema = aiConversationSchema.partial().omit({
  id: true,
  organization_id: true,
  user_id: true,
  created_at: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

export const createAiMessageSchema = aiMessageSchema.omit({
  id: true,
  created_at: true
});

export const createAiContextSnapshotSchema = aiContextSnapshotSchema.omit({
  id: true,
  version: true,
  is_current: true,
  created_at: true
});

export const updateAiContextSnapshotSchema = aiContextSnapshotSchema.partial().omit({
  id: true,
  conversation_id: true,
  organization_id: true,
  created_at: true,
  created_by: true
});

// Type definitions
export type AiConversation = z.infer<typeof aiConversationSchema>;
export type AiMessage = z.infer<typeof aiMessageSchema>;
export type AiContextSnapshot = z.infer<typeof aiContextSnapshotSchema>;
export type AiAnalytics = z.infer<typeof aiAnalyticsSchema>;
export type CreateAiConversationInput = z.infer<typeof createAiConversationSchema>;
export type UpdateAiConversationInput = z.infer<typeof updateAiConversationSchema>;
export type CreateAiMessageInput = z.infer<typeof createAiMessageSchema>;
export type CreateAiContextSnapshotInput = z.infer<typeof createAiContextSnapshotSchema>;
export type UpdateAiContextSnapshotInput = z.infer<typeof updateAiContextSnapshotSchema>;

// AI types
export type AiConversationType = typeof AI_CONVERSATION_TYPES[keyof typeof AI_CONVERSATION_TYPES];
export type AiMessageRole = typeof AI_MESSAGE_ROLES[keyof typeof AI_MESSAGE_ROLES];
export type AiConversationStatus = typeof AI_CONVERSATION_STATUS[keyof typeof AI_CONVERSATION_STATUS];
export type AiContextType = typeof AI_CONTEXT_TYPES[keyof typeof AI_CONTEXT_TYPES];

// Helper interfaces
export interface AiResponse {
  message: string;
  suggestions?: string[];
  actions?: Array<{
    type: string;
    label: string;
    data: Record<string, any>;
  }>;
  confidence?: number;
  requires_confirmation?: boolean;
}

export interface AiRequest {
  message: string;
  context?: Record<string, any>;
  conversation_id?: string;
  max_tokens?: number;
  temperature?: number;
}

// Helper functions
export const isActiveConversation = (conversation: AiConversation): boolean => {
  return conversation.status === AI_CONVERSATION_STATUS.ACTIVE;
};

export const isCompletedConversation = (conversation: AiConversation): boolean => {
  return conversation.status === AI_CONVERSATION_STATUS.COMPLETED;
};

export const getConversationDuration = (conversation: AiConversation): number | null => {
  if (!conversation.completed_at) return null;
  return Math.round((conversation.completed_at.getTime() - conversation.created_at.getTime()) / 60000);
};

export const formatAiMessage = (message: AiMessage): string => {
  const timestamp = message.created_at.toLocaleTimeString();
  const role = message.role.charAt(0).toUpperCase() + message.role.slice(1);
  return `[${timestamp}] ${role}: ${message.content}`;
};

export const calculateTokenCost = (tokens: number, model = 'gpt-3.5-turbo'): number => {
  // Simplified token cost calculation - would be based on actual pricing
  const costPerToken = model.includes('gpt-4') ? 0.00003 : 0.000002;
  return tokens * costPerToken;
};

export const getConversationTypeDisplayName = (type: AiConversationType): string => {
  const displayNames: Record<AiConversationType, string> = {
    [AI_CONVERSATION_TYPES.ACCOUNTING_HELP]: 'Accounting Help',
    [AI_CONVERSATION_TYPES.TRANSACTION_ANALYSIS]: 'Transaction Analysis',
    [AI_CONVERSATION_TYPES.REPORT_GENERATION]: 'Report Generation',
    [AI_CONVERSATION_TYPES.POLICY_GUIDANCE]: 'Policy Guidance',
    [AI_CONVERSATION_TYPES.ERROR_RESOLUTION]: 'Error Resolution',
    [AI_CONVERSATION_TYPES.TRAINING]: 'Training',
    [AI_CONVERSATION_TYPES.GENERAL]: 'General Inquiry'
  };
  return displayNames[type];
};

export const generateConversationTitle = (
  type: AiConversationType,
  firstMessage: string
): string => {
  const prefix = getConversationTypeDisplayName(type);
  const preview = firstMessage.length > 50 
    ? firstMessage.substring(0, 50) + '...'
    : firstMessage;
  return `${prefix}: ${preview}`;
};

export const extractFinancialEntities = (message: string): {
  amounts: number[];
  accounts: string[];
  dates: string[];
} => {
  // Simplified entity extraction - would use more sophisticated NLP
  const amounts = message.match(/\$?[\d,]+\.?\d*/g)?.map(a => parseFloat(a.replace(/[$,]/g, ''))) || [];
  const accounts = message.match(/\b\d{4,}\b/g) || [];
  const dates = message.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) || [];
  
  return { amounts, accounts, dates };
};

export const buildAiContext = (
  conversation: AiConversation,
  accountBalances?: Array<{ account_id: string; balance: number }>,
  recentTransactions?: Array<{ id: string; description: string; amount: number }>
): Record<string, any> => {
  return {
    conversation_type: conversation.conversation_type,
    organization_id: conversation.organization_id,
    related_accounts: conversation.related_account_ids,
    related_entries: conversation.related_journal_entry_ids,
    context_data: conversation.context_data,
    account_balances: accountBalances || [],
    recent_transactions: recentTransactions || [],
    timestamp: new Date().toISOString()
  };
};

export const filterConversationsByType = (
  conversations: AiConversation[],
  type: AiConversationType
): AiConversation[] => {
  return conversations.filter(c => c.conversation_type === type);
};

export const getConversationStats = (conversations: AiConversation[]): {
  total: number;
  active: number;
  completed: number;
  averageMessages: number;
  averageTokens: number;
} => {
  const total = conversations.length;
  const active = conversations.filter(c => c.status === AI_CONVERSATION_STATUS.ACTIVE).length;
  const completed = conversations.filter(c => c.status === AI_CONVERSATION_STATUS.COMPLETED).length;
  const averageMessages = conversations.reduce((sum, c) => sum + c.message_count, 0) / total || 0;
  const averageTokens = conversations.reduce((sum, c) => sum + c.total_tokens_used, 0) / total || 0;
  
  return {
    total,
    active,
    completed,
    averageMessages: Math.round(averageMessages * 100) / 100,
    averageTokens: Math.round(averageTokens)
  };
};

export const createSystemMessage = (
  conversationId: string,
  organizationId: string,
  content: string
): CreateAiMessageInput => {
  return {
    conversation_id: conversationId,
    organization_id: organizationId,
    role: AI_MESSAGE_ROLES.SYSTEM,
    content,
    message_order: 0,
    tokens_used: 0,
    attached_files: []
  };
};

// Validation helpers
export const validateAiConversation = (data: unknown): AiConversation => {
  return aiConversationSchema.parse(data);
};

export const validateCreateAiConversation = (data: unknown): CreateAiConversationInput => {
  return createAiConversationSchema.parse(data);
};

export const validateAiMessage = (data: unknown): AiMessage => {
  return aiMessageSchema.parse(data);
};

export const validateCreateAiMessage = (data: unknown): CreateAiMessageInput => {
  return createAiMessageSchema.parse(data);
};

export const validateAiContextSnapshot = (data: unknown): AiContextSnapshot => {
  return aiContextSnapshotSchema.parse(data);
};

// Default configurations
export const DEFAULT_AI_SETTINGS = {
  maxTokens: 2000,
  temperature: 0.7,
  model: 'gpt-3.5-turbo',
  maxConversationHistory: 50,
  enableContextSnapshot: true,
  autoArchiveAfterDays: 30
};

export const SYSTEM_PROMPTS = {
  [AI_CONVERSATION_TYPES.ACCOUNTING_HELP]: `You are an expert accounting assistant. Help users with accounting questions, journal entries, and financial reporting. Always follow GAAP principles and provide accurate, helpful guidance.`,
  
  [AI_CONVERSATION_TYPES.TRANSACTION_ANALYSIS]: `You are a financial transaction analyst. Help users understand and analyze financial transactions, identify patterns, and ensure proper categorization.`,
  
  [AI_CONVERSATION_TYPES.REPORT_GENERATION]: `You are a financial reporting specialist. Assist users in generating and interpreting financial reports, ensuring accuracy and compliance with accounting standards.`,
  
  [AI_CONVERSATION_TYPES.POLICY_GUIDANCE]: `You are an accounting policy advisor. Provide guidance on accounting policies, procedures, and best practices based on GAAP and industry standards.`,
  
  [AI_CONVERSATION_TYPES.ERROR_RESOLUTION]: `You are a problem-solving assistant. Help users identify, understand, and resolve accounting errors and discrepancies in their financial data.`,
  
  [AI_CONVERSATION_TYPES.TRAINING]: `You are an accounting trainer. Provide educational content and training on accounting concepts, software usage, and best practices.`,
  
  [AI_CONVERSATION_TYPES.GENERAL]: `You are a helpful accounting assistant. Provide general assistance with accounting software and procedures.`
};

// Common AI query templates
export const AI_QUERY_TEMPLATES = {
  BALANCE_INQUIRY: "What is the current balance for account {account_name}?",
  TRANSACTION_HELP: "Help me create a journal entry for {transaction_description}",
  REPORT_REQUEST: "Generate a {report_type} report for {period}",
  RECONCILIATION: "Help me reconcile {account_name} for {period}",
  POLICY_QUESTION: "What is the policy for {topic}?",
  ERROR_ANALYSIS: "I have an error: {error_description}. How do I fix it?"
};