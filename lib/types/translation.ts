/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend|backend
 * @principles: Clarity Over Complexity, Data Reliability
 * @standards: Internationalization support, Translation consistency
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Supported languages
export const SUPPORTED_LANGUAGES = {
  ENGLISH: 'en',
  GEORGIAN: 'ka'
} as const;

// Translation categories for organization
export const TRANSLATION_CATEGORIES = {
  UI: 'ui',
  ACCOUNTING: 'accounting',
  REPORTS: 'reports',
  BUSINESS: 'business',
  SYSTEM: 'system',
  VALIDATION: 'validation'
} as const;

// Translation status
export const TRANSLATION_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  PENDING_REVIEW: 'pending_review',
  DEPRECATED: 'deprecated'
} as const;

// Translation schema
export const translationSchema = z.object({
  id: z.string().uuid('Invalid translation ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Translation key and context
  term_key: z.string()
    .min(1, 'Term key is required')
    .max(100, 'Term key too long')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Term key can only contain letters, numbers, dots, underscores, and hyphens'),
  context: z.string()
    .max(50, 'Context too long')
    .optional(),
  category: z.enum([
    TRANSLATION_CATEGORIES.UI,
    TRANSLATION_CATEGORIES.ACCOUNTING,
    TRANSLATION_CATEGORIES.REPORTS,
    TRANSLATION_CATEGORIES.BUSINESS,
    TRANSLATION_CATEGORIES.SYSTEM,
    TRANSLATION_CATEGORIES.VALIDATION
  ]).default(TRANSLATION_CATEGORIES.UI),
  
  // Translation texts
  english_text: z.string()
    .min(1, 'English text is required')
    .max(1000, 'English text too long'),
  georgian_text: z.string()
    .max(1000, 'Georgian text too long')
    .optional(),
  
  // Additional context and notes
  description: z.string()
    .max(500, 'Description too long')
    .optional(),
  usage_notes: z.string()
    .max(500, 'Usage notes too long')
    .optional(),
  translator_notes: z.string()
    .max(500, 'Translator notes too long')
    .optional(),
  
  // Status and management
  status: z.enum([
    TRANSLATION_STATUS.ACTIVE,
    TRANSLATION_STATUS.INACTIVE,
    TRANSLATION_STATUS.PENDING_REVIEW,
    TRANSLATION_STATUS.DEPRECATED
  ]).default(TRANSLATION_STATUS.ACTIVE),
  
  // Version control
  version: z.number()
    .int('Version must be an integer')
    .min(1, 'Version must be at least 1')
    .default(1),
  is_system_default: z.boolean().default(false),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID'),
  last_reviewed_by: z.string().uuid().optional(),
  last_reviewed_at: z.date().optional()
});

// System translation schema (immutable system translations)
export const systemTranslationSchema = z.object({
  id: z.string().uuid('Invalid system translation ID format'),
  
  // Translation key and context
  term_key: z.string()
    .min(1, 'Term key is required')
    .max(100, 'Term key too long')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Term key can only contain letters, numbers, dots, underscores, and hyphens'),
  context: z.string()
    .max(50, 'Context too long')
    .optional(),
  category: z.enum([
    TRANSLATION_CATEGORIES.UI,
    TRANSLATION_CATEGORIES.ACCOUNTING,
    TRANSLATION_CATEGORIES.REPORTS,
    TRANSLATION_CATEGORIES.BUSINESS,
    TRANSLATION_CATEGORIES.SYSTEM,
    TRANSLATION_CATEGORIES.VALIDATION
  ]),
  
  // Translation texts
  english_text: z.string()
    .min(1, 'English text is required')
    .max(1000, 'English text too long'),
  georgian_text: z.string()
    .max(1000, 'Georgian text too long')
    .optional(),
  
  // Additional context
  description: z.string()
    .max(500, 'Description too long')
    .optional(),
  usage_notes: z.string()
    .max(500, 'Usage notes too long')
    .optional(),
  
  // Version
  version: z.number()
    .int('Version must be an integer')
    .min(1, 'Version must be at least 1')
    .default(1),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date())
});

// Translation template schema
export const translationTemplateSchema = z.object({
  id: z.string().uuid('Invalid translation template ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Template information
  template_name: z.string()
    .min(1, 'Template name is required')
    .max(100, 'Template name too long'),
  description: z.string()
    .max(500, 'Description too long')
    .optional(),
  template_type: z.enum(['invoice', 'receipt', 'statement', 'report', 'email']),
  
  // Template content
  template_content: z.string()
    .min(1, 'Template content is required'),
  template_content_ka: z.string().optional(),
  
  // Template variables/placeholders
  variables: z.array(z.string()).default([]),
  
  // Status
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
});

// Create schemas
export const createTranslationSchema = translationSchema.omit({
  id: true,
  version: true,
  created_at: true,
  updated_at: true,
  last_reviewed_by: true,
  last_reviewed_at: true
});

export const updateTranslationSchema = translationSchema.partial().omit({
  id: true,
  organization_id: true,
  term_key: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date()),
  version: z.number().int().min(1).optional()
});

export const createSystemTranslationSchema = systemTranslationSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
});

export const createTranslationTemplateSchema = translationTemplateSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
});

export const updateTranslationTemplateSchema = translationTemplateSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// Type definitions
export type Translation = z.infer<typeof translationSchema>;
export type SystemTranslation = z.infer<typeof systemTranslationSchema>;
export type TranslationTemplate = z.infer<typeof translationTemplateSchema>;
export type CreateTranslationInput = z.infer<typeof createTranslationSchema>;
export type UpdateTranslationInput = z.infer<typeof updateTranslationSchema>;
export type CreateSystemTranslationInput = z.infer<typeof createSystemTranslationSchema>;
export type CreateTranslationTemplateInput = z.infer<typeof createTranslationTemplateSchema>;
export type UpdateTranslationTemplateInput = z.infer<typeof updateTranslationTemplateSchema>;

// Translation types
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[keyof typeof SUPPORTED_LANGUAGES];
export type TranslationCategory = typeof TRANSLATION_CATEGORIES[keyof typeof TRANSLATION_CATEGORIES];
export type TranslationStatus = typeof TRANSLATION_STATUS[keyof typeof TRANSLATION_STATUS];

// Translation context type for frontend
export interface TranslationContext {
  translations: Translation[];
  systemTranslations: SystemTranslation[];
  currentLanguage: SupportedLanguage;
  fallbackLanguage: SupportedLanguage;
  organizationId: string;
}

// Translation function type
export type TranslationFunction = (
  key: string, 
  context?: string, 
  variables?: Record<string, string | number>
) => string;

// Helper functions
export const isActiveTranslation = (translation: Translation): boolean => {
  return translation.status === TRANSLATION_STATUS.ACTIVE;
};

export const isSystemTranslation = (translation: Translation): boolean => {
  return translation.is_system_default;
};

export const getTranslationText = (
  translation: Translation | SystemTranslation,
  language: SupportedLanguage
): string => {
  if (language === SUPPORTED_LANGUAGES.GEORGIAN && translation.georgian_text) {
    return translation.georgian_text;
  }
  return translation.english_text;
};

export const formatTranslationKey = (
  category: TranslationCategory,
  key: string,
  context?: string
): string => {
  const baseKey = `${category}.${key}`;
  return context ? `${baseKey}.${context}` : baseKey;
};

export const parseTranslationKey = (fullKey: string): {
  category?: TranslationCategory;
  key: string;
  context?: string;
} => {
  const parts = fullKey.split('.');
  
  if (parts.length === 1) {
    return { key: parts[0] || fullKey };
  }
  
  if (parts.length === 2) {
    const [category, key] = parts;
    return {
      category: category as TranslationCategory,
      key: key || ''
    };
  }
  
  if (parts.length >= 3) {
    const [category, ...rest] = parts;
    const context = rest.pop();
    const key = rest.join('.');
    
    return {
      category: category as TranslationCategory,
      key,
      ...(context ? { context } : {})
    };
  }
  
  return { key: fullKey };
};

export const interpolateTranslation = (
  text: string,
  variables?: Record<string, string | number>
): string => {
  if (!variables) return text;
  
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = variables[key];
    return value !== undefined ? String(value) : match;
  });
};

export const findTranslation = (
  translations: (Translation | SystemTranslation)[],
  key: string,
  context?: string
): Translation | SystemTranslation | undefined => {
  return translations.find(t => 
    t.term_key === key && 
    (context ? t.context === context : !t.context)
  );
};

export const createTranslationFunction = (
  context: TranslationContext
): TranslationFunction => {
  return (key: string, contextParam?: string, variables?: Record<string, string | number>): string => {
    // First try to find organization-specific translation
    let translation = findTranslation(context.translations, key, contextParam);
    
    // Fallback to system translation
    if (!translation) {
      translation = findTranslation(context.systemTranslations, key, contextParam);
    }
    
    let text: string;
    if (translation) {
      text = getTranslationText(translation, context.currentLanguage);
      
      // If no translation in current language, try fallback
      if (!text && context.currentLanguage !== context.fallbackLanguage) {
        text = getTranslationText(translation, context.fallbackLanguage);
      }
    } else {
      // Return the key if no translation found
      text = key;
    }
    
    return interpolateTranslation(text, variables);
  };
};

export const validateTranslationKey = (key: string): boolean => {
  return /^[a-zA-Z0-9._-]+$/.test(key);
};

export const extractVariablesFromText = (text: string): string[] => {
  const matches = text.match(/\{\{(\w+)\}\}/g);
  return matches ? matches.map(match => match.slice(2, -2)) : [];
};

export const generateTranslationKey = (
  category: TranslationCategory,
  englishText: string,
  context?: string
): string => {
  // Convert English text to a key
  const baseKey = englishText
    .toLowerCase()
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .substring(0, 50);
  
  return formatTranslationKey(category, baseKey, context);
};

export const compareTranslations = (
  translation1: Translation | SystemTranslation,
  translation2: Translation | SystemTranslation
): number => {
  // Sort by category first
  if (translation1.category !== translation2.category) {
    return translation1.category.localeCompare(translation2.category);
  }
  
  // Then by term_key
  return translation1.term_key.localeCompare(translation2.term_key);
};

export const filterTranslationsByCategory = (
  translations: (Translation | SystemTranslation)[],
  category: TranslationCategory
): (Translation | SystemTranslation)[] => {
  return translations.filter(t => t.category === category);
};

export const getUntranslatedKeys = (
  translations: Translation[],
  targetLanguage: SupportedLanguage
): string[] => {
  return translations
    .filter(t => {
      if (targetLanguage === SUPPORTED_LANGUAGES.GEORGIAN) {
        return !t.georgian_text || t.georgian_text.trim() === '';
      }
      return !t.english_text || t.english_text.trim() === '';
    })
    .map(t => t.term_key);
};

// Validation helpers
export const validateTranslation = (data: unknown): Translation => {
  return translationSchema.parse(data);
};

export const validateCreateTranslation = (data: unknown): CreateTranslationInput => {
  return createTranslationSchema.parse(data);
};

export const validateSystemTranslation = (data: unknown): SystemTranslation => {
  return systemTranslationSchema.parse(data);
};

export const validateTranslationTemplate = (data: unknown): TranslationTemplate => {
  return translationTemplateSchema.parse(data);
};

// Default translations for accounting terms
export const DEFAULT_ACCOUNTING_TRANSLATIONS: CreateSystemTranslationInput[] = [
  {
    term_key: 'account_types.asset',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Asset',
    georgian_text: 'აქტივი',
    version: 1
  },
  {
    term_key: 'account_types.liability',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Liability',
    georgian_text: 'ვალდებულება',
    version: 1
  },
  {
    term_key: 'account_types.equity',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Equity',
    georgian_text: 'კაპიტალი',
    version: 1
  },
  {
    term_key: 'account_types.revenue',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Revenue',
    georgian_text: 'შემოსავალი',
    version: 1
  },
  {
    term_key: 'account_types.expense',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Expense',
    georgian_text: 'ხარჯი',
    version: 1
  },
  {
    term_key: 'journal_entry.debit',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Debit',
    georgian_text: 'დებეტი',
    version: 1
  },
  {
    term_key: 'journal_entry.credit',
    category: TRANSLATION_CATEGORIES.ACCOUNTING,
    english_text: 'Credit',
    georgian_text: 'კრედიტი',
    version: 1
  },
  {
    term_key: 'reports.balance_sheet',
    category: TRANSLATION_CATEGORIES.REPORTS,
    english_text: 'Balance Sheet',
    georgian_text: 'ბალანსი',
    version: 1
  },
  {
    term_key: 'reports.income_statement',
    category: TRANSLATION_CATEGORIES.REPORTS,
    english_text: 'Income Statement',
    georgian_text: 'შემოსავლების ანგარიში',
    version: 1
  },
  {
    term_key: 'reports.cash_flow',
    category: TRANSLATION_CATEGORIES.REPORTS,
    english_text: 'Cash Flow Statement',
    georgian_text: 'ფულადი ნაკადების ანგარიში',
    version: 1
  }
];

// Translation export/import types
export interface TranslationExport {
  organizationId: string;
  exportDate: string;
  translations: Translation[];
  metadata: {
    version: string;
    totalCount: number;
    categories: TranslationCategory[];
  };
}

export interface TranslationImport {
  translations: CreateTranslationInput[];
  options: {
    overwriteExisting: boolean;
    validateOnly: boolean;
    skipSystemDefaults: boolean;
  };
}