/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["type-safety", "comprehensive-error-handling"]
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// ===== Base Figma Template Schema =====

export const figmaTemplateSchema = z.object({
  id: z.string().uuid(),
  template_name: z.string().min(1).max(255),
  module_name: z.string().min(1).max(100),
  function_name: z.string().min(1).max(100),
  figma_url: z.string().url(),
  description: z.string().max(1000).nullable(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default('1.0.0'),
  is_active: z.boolean().default(true),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  created_by: z.string().uuid().nullable(),
});

export type FigmaTemplate = z.infer<typeof figmaTemplateSchema>;

// ===== Module and Function Type Definitions =====

export const MODULE_NAMES = [
  'auth',
  'dashboard', 
  'onboarding',
  'bookkeeping',
  'operations',
  'reporting',
  'settings',
  'ai',
  'shared'
] as const;

export type ModuleName = typeof MODULE_NAMES[number];

export const FUNCTION_NAMES_BY_MODULE = {
  auth: ['login', 'register', 'forgot_password', 'reset_password'],
  dashboard: ['overview', 'layout'],
  onboarding: ['organization_setup', 'profile_setup'],
  bookkeeping: ['chart_of_accounts', 'journal_entries', 'journal_entry_form', 'trial_balance', 'general_ledger'],
  operations: ['employees', 'salary_processing', 'assets', 'depreciation'],
  reporting: ['balance_sheet', 'income_statement', 'cash_flow', 'reports_list', 'report_builder'],
  settings: ['users', 'policies', 'currencies', 'translations', 'preferences'],
  ai: ['chat', 'analytics'],
  shared: ['navigation', 'data_tables', 'forms', 'modals', 'loading', 'errors']
} as const;

export type FunctionName<T extends ModuleName = ModuleName> = 
  typeof FUNCTION_NAMES_BY_MODULE[T][number];

// ===== Template Creation and Update Schemas =====

export const createFigmaTemplateSchema = z.object({
  template_name: z.string().min(1).max(255),
  module_name: z.enum(MODULE_NAMES),
  function_name: z.string().min(1).max(100),
  figma_url: z.string().url(),
  description: z.string().max(1000).optional(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/).default('1.0.0'),
  is_active: z.boolean().default(true),
});

export type CreateFigmaTemplate = z.infer<typeof createFigmaTemplateSchema>;

export const updateFigmaTemplateSchema = createFigmaTemplateSchema.partial();
export type UpdateFigmaTemplate = z.infer<typeof updateFigmaTemplateSchema>;

// ===== Template Query and Filter Schemas =====

export const figmaTemplateQuerySchema = z.object({
  module_name: z.enum(MODULE_NAMES).optional(),
  function_name: z.string().optional(),
  is_active: z.boolean().optional(),
  search: z.string().optional(),
  limit: z.number().int().positive().max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type FigmaTemplateQuery = z.infer<typeof figmaTemplateQuerySchema>;

// ===== Template Collection Response Schema =====

export const figmaTemplateCollectionSchema = z.object({
  templates: z.array(figmaTemplateSchema),
  total_count: z.number().int().min(0),
  has_more: z.boolean(),
});

export type FigmaTemplateCollection = z.infer<typeof figmaTemplateCollectionSchema>;

// ===== Template Status and Validation =====

export const TEMPLATE_STATUSES = ['active', 'inactive', 'placeholder'] as const;
export type TemplateStatus = typeof TEMPLATE_STATUSES[number];

export const figmaTemplateStatusSchema = z.object({
  template: figmaTemplateSchema,
  status: z.enum(TEMPLATE_STATUSES),
  is_placeholder: z.boolean(),
  url_accessible: z.boolean(),
  last_checked: z.string().datetime().nullable(),
});

export type FigmaTemplateStatus = z.infer<typeof figmaTemplateStatusSchema>;

// ===== Error Handling =====

export const figmaTemplateErrorSchema = z.object({
  code: z.enum(['TEMPLATE_NOT_FOUND', 'INVALID_URL', 'ACCESS_DENIED', 'DUPLICATE_TEMPLATE']),
  message: z.string(),
  template_id: z.string().uuid().optional(),
  module_name: z.string().optional(),
  function_name: z.string().optional(),
});

export type FigmaTemplateError = z.infer<typeof figmaTemplateErrorSchema>;

// ===== Helper Types for Component Integration =====

export interface FigmaTemplateLinkProps {
  module: ModuleName;
  function: string;
  className?: string;
  variant?: 'button' | 'badge' | 'inline';
  showDescription?: boolean;
  openInNewTab?: boolean;
}

export interface FigmaTemplateHookOptions {
  module: ModuleName;
  function: string;
  enabled?: boolean;
  refetchOnMount?: boolean;
}

// ===== Template Metadata =====

export const TEMPLATE_METADATA = {
  auth: {
    name: 'Authentication',
    description: 'User authentication and authorization flows',
    color: '#4F46E5',
    icon: '🔒'
  },
  dashboard: {
    name: 'Dashboard',
    description: 'Main application dashboard and overview',
    color: '#059669', 
    icon: '📊'
  },
  onboarding: {
    name: 'Onboarding',
    description: 'User and organization setup flows',
    color: '#7C3AED',
    icon: '🚀'
  },
  bookkeeping: {
    name: 'Bookkeeping',
    description: 'Chart of accounts and journal entries',
    color: '#DC2626',
    icon: '📚'
  },
  operations: {
    name: 'Operations', 
    description: 'Employee management and asset tracking',
    color: '#EA580C',
    icon: '⚙️'
  },
  reporting: {
    name: 'Reporting',
    description: 'Financial reports and statements',
    color: '#0891B2',
    icon: '📋'
  },
  settings: {
    name: 'Settings',
    description: 'System configuration and preferences',
    color: '#6B7280',
    icon: '⚙️'
  },
  ai: {
    name: 'AI Assistant',
    description: 'AI-powered analysis and chat interface',
    color: '#DB2777',
    icon: '🤖'
  },
  shared: {
    name: 'Shared Components',
    description: 'Reusable UI components and patterns',
    color: '#374151',
    icon: '🧩'
  }
} as const;

export type TemplateMetadata = typeof TEMPLATE_METADATA[ModuleName];

// ===== Utility Functions =====

export function isPlaceholderUrl(url: string): boolean {
  return url.includes('figma.com/') && !url.includes('figma.com/file/');
}

export function getTemplateDisplayName(template: FigmaTemplate): string {
  return template.template_name || `${template.module_name}/${template.function_name}`;
}

export function getModuleMetadata(moduleName: ModuleName): TemplateMetadata {
  return TEMPLATE_METADATA[moduleName];
}

export function validateModuleFunction(module: ModuleName, functionName: string): boolean {
  const validFunctions = FUNCTION_NAMES_BY_MODULE[module] as readonly string[];
  return validFunctions.includes(functionName);
}

// ===== Export Default Collections =====

export const DEFAULT_FIGMA_TEMPLATES = {
  modules: MODULE_NAMES,
  functions: FUNCTION_NAMES_BY_MODULE,
  metadata: TEMPLATE_METADATA,
  statuses: TEMPLATE_STATUSES,
} as const;