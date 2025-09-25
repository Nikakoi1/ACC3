/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';

interface TranslationTerm {
  key: string;
  context?: string;
  category?: string;
  defaultEnglish?: string;
  georgian?: string;
}

interface DetectionOptions {
  organizationId: string;
  enableAutoSubmission?: boolean;
  category?: string;
  batchSize?: number;
  debounceMs?: number;
}

interface TranslationValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

interface TranslationStats {
  totalTerms: number;
  translatedTerms: number;
  missingTranslations: number;
  completionPercentage: number;
  recentlyAdded: number;
  categories: Record<string, number>;
}

/**
 * Utility class for automatic translation term detection and management
 * Handles term extraction, validation, and batch processing
 */
export class TranslationDetector {
  private detectedTerms: Set<string> = new Set();
  private pendingTerms: Map<string, TranslationTerm> = new Map();
  private submissionQueue: TranslationTerm[] = [];
  private debounceTimer: NodeJS.Timeout | null = null;
  private options: Required<DetectionOptions>;

  constructor(options: DetectionOptions) {
    this.options = {
      enableAutoSubmission: true,
      category: 'general',
      batchSize: 50,
      debounceMs: 5000,
      ...options
    };
  }

  /**
   * Extract translatable terms from text content
   * Supports various patterns and conventions
   */
  extractTermsFromText(text: string, context?: string): TranslationTerm[] {
    const terms: TranslationTerm[] = [];
    
    // Pattern 1: t('key') or t("key")
    const tFunctionPattern = /t\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
    let match;
    
    while ((match = tFunctionPattern.exec(text)) !== null) {
      const key = match[1];
      if (key && !this.detectedTerms.has(key)) {
        terms.push({
          key,
          ...(context ? { context } : {}),
          category: this.options.category,
          defaultEnglish: key
        });
        this.detectedTerms.add(key);
      }
    }

    // Pattern 2: {t('key')} or {t("key")} in JSX
    const jsxTPattern = /\{t\s*\(\s*['"`]([^'"`]+)['"`]\s*\)\}/g;
    while ((match = jsxTPattern.exec(text)) !== null) {
      const key = match[1];
      if (key && !this.detectedTerms.has(key)) {
        terms.push({
          key,
          ...(context ? { context } : {}),
          category: this.options.category,
          defaultEnglish: key
        });
        this.detectedTerms.add(key);
      }
    }

    // Pattern 3: data-translate="key" attributes
    const dataTranslatePattern = /data-translate\s*=\s*['"`]([^'"`]+)['"`]/g;
    while ((match = dataTranslatePattern.exec(text)) !== null) {
      const key = match[1];
      if (key && !this.detectedTerms.has(key)) {
        terms.push({
          key,
          ...(context ? { context } : {}),
          category: this.options.category,
          defaultEnglish: key
        });
        this.detectedTerms.add(key);
      }
    }

    // Pattern 4: Translation comments // t: "key"
    const commentPattern = /\/\/\s*t:\s*['"`]([^'"`]+)['"`]/g;
    while ((match = commentPattern.exec(text)) !== null) {
      const key = match[1];
      if (key && !this.detectedTerms.has(key)) {
        terms.push({
          key,
          ...(context ? { context } : {}),
          category: this.options.category,
          defaultEnglish: key
        });
        this.detectedTerms.add(key);
      }
    }

    return terms;
  }

  /**
   * Extract terms from React component
   * Analyzes JSX and component props for translatable content
   */
  extractTermsFromComponent(componentSource: string, componentName?: string): TranslationTerm[] {
    const terms: TranslationTerm[] = [];
    const context = componentName || 'component';

    // Extract from text content
    const textTerms = this.extractTermsFromText(componentSource, context);
    terms.push(...textTerms);

    // Pattern 5: Common UI text patterns
    const uiTextPatterns = [
      /placeholder\s*=\s*['"`]([^'"`]+)['"`]/g,
      /title\s*=\s*['"`]([^'"`]+)['"`]/g,
      /aria-label\s*=\s*['"`]([^'"`]+)['"`]/g,
      /alt\s*=\s*['"`]([^'"`]+)['"`]/g
    ];

    uiTextPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(componentSource)) !== null) {
        const text = match[1];
        if (text && text.length > 2 && !this.detectedTerms.has(text)) {
          const key = this.generateKeyFromText(text);
          terms.push({
            key,
            context: `${context}_ui`,
            category: 'ui',
            defaultEnglish: text
          });
          this.detectedTerms.add(key);
        }
      }
    });

    return terms;
  }

  /**
   * Generate a consistent key from human-readable text
   */
  generateKeyFromText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '') // Remove special characters
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .replace(/^_+|_+$/g, '') // Trim underscores
      .substring(0, 50); // Limit length
  }

  /**
   * Add term to detection queue
   */
  addTerm(term: TranslationTerm): void {
    const key = term.context ? `${term.key}:${term.context}` : term.key;
    this.pendingTerms.set(key, term);
    
    if (this.options.enableAutoSubmission) {
      this.scheduleSubmission();
    }
  }

  /**
   * Schedule automatic submission of detected terms
   */
  private scheduleSubmission(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.submitPendingTerms();
    }, this.options.debounceMs);
  }

  /**
   * Submit pending terms to database
   */
  async submitPendingTerms(): Promise<void> {
    if (this.pendingTerms.size === 0) return;

    const termsToSubmit = Array.from(this.pendingTerms.values());
    this.pendingTerms.clear();

    try {
      await this.submitTermsBatch(termsToSubmit);
      console.log(`✅ Submitted ${termsToSubmit.length} translation terms`);
    } catch (error) {
      console.error('Failed to submit translation terms:', error);
      // Re-add failed terms to pending queue
      termsToSubmit.forEach(term => {
        const key = term.context ? `${term.key}:${term.context}` : term.key;
        this.pendingTerms.set(key, term);
      });
    }
  }

  /**
   * Submit terms in batches to avoid overwhelming the database
   */
  private async submitTermsBatch(terms: TranslationTerm[]): Promise<void> {
    const { batchSize } = this.options;
    
    for (let i = 0; i < terms.length; i += batchSize) {
      const batch = terms.slice(i, i + batchSize);
      const translationsToInsert = batch.map(term => ({
        term_key: term.key,
        english_text: term.defaultEnglish || term.key,
        georgian_text: term.georgian,
        context: term.context,
        category: term.category || this.options.category,
        organization_id: this.options.organizationId
      }));

      const { error } = await supabaseClient
        .from('translations')
        .upsert(translationsToInsert, {
          onConflict: 'term_key,context,organization_id',
          ignoreDuplicates: true
        });

      if (error) throw error;
    }
  }

  /**
   * Get pending terms count
   */
  getPendingCount(): number {
    return this.pendingTerms.size;
  }

  /**
   * Clear all pending terms
   */
  clearPending(): void {
    this.pendingTerms.clear();
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }
}

/**
 * Validate translation data for consistency and completeness
 */
export function validateTranslation(
  key: string,
  englishText: string,
  georgianText?: string,
  context?: string
): TranslationValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate key
  if (!key || key.trim().length === 0) {
    errors.push('Translation key cannot be empty');
  } else if (key.length > 100) {
    errors.push('Translation key is too long (max 100 characters)');
  } else if (!/^[a-z0-9_]+$/i.test(key)) {
    warnings.push('Translation key should only contain letters, numbers, and underscores');
  }

  // Validate English text
  if (!englishText || englishText.trim().length === 0) {
    errors.push('English text cannot be empty');
  } else if (englishText.length > 1000) {
    errors.push('English text is too long (max 1000 characters)');
  }

  // Validate Georgian text
  if (georgianText) {
    if (georgianText.length > 1000) {
      errors.push('Georgian text is too long (max 1000 characters)');
    }
    
    // Check for Georgian script
    const georgianPattern = /[\u10A0-\u10FF]/;
    if (!georgianPattern.test(georgianText)) {
      warnings.push('Georgian text does not contain Georgian script characters');
    }
  }

  // Validate context
  if (context && context.length > 50) {
    errors.push('Context is too long (max 50 characters)');
  }

  // Check for placeholder consistency
  const englishPlaceholders = englishText.match(/{{\s*\w+\s*}}/g) || [];
  const georgianPlaceholders = georgianText?.match(/{{\s*\w+\s*}}/g) || [];
  
  if (englishPlaceholders.length !== georgianPlaceholders.length) {
    warnings.push('Placeholder count mismatch between English and Georgian text');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Get translation statistics for an organization
 */
export async function getTranslationStats(organizationId: string): Promise<TranslationStats> {
  const { data, error } = await supabaseClient
    .from('translations')
    .select('*')
    .eq('organization_id', organizationId);

  if (error) throw error;

  const translations = (data as unknown as any[]) || [];
  const now = Date.now();
  const oneWeekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const totalTerms = translations.length;
  const translatedTerms = translations.filter(t => t.georgian_text && t.georgian_text.trim().length > 0).length;
  const missingTranslations = totalTerms - translatedTerms;
  const completionPercentage = totalTerms > 0 ? (translatedTerms / totalTerms) * 100 : 0;
  const recentlyAdded = translations.filter(t => new Date(t.created_at) > oneWeekAgo).length;

  const categories = translations.reduce((acc, translation) => {
    const category = translation.category || 'general';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return {
    totalTerms,
    translatedTerms,
    missingTranslations,
    completionPercentage,
    recentlyAdded,
    categories
  };
}

/**
 * Export translations in various formats
 */
export function exportTranslationsToFormat(
  translations: any[],
  format: 'json' | 'csv' | 'po' | 'xliff'
): string {
  switch (format) {
    case 'json':
      return JSON.stringify(translations, null, 2);
      
    case 'csv':
      const headers = ['Key', 'English', 'Georgian', 'Context', 'Category'];
      const rows = translations.map(t => [
        t.term_key,
        `"${t.english_text?.replace(/"/g, '""') || ''}"`,
        `"${t.georgian_text?.replace(/"/g, '""') || ''}"`,
        t.context || '',
        t.category || ''
      ]);
      return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
      
    case 'po':
      return translations.map(t => [
        t.context ? `#. Context: ${t.context}` : '',
        `msgid "${t.english_text?.replace(/"/g, '\\"') || ''}"`,
        `msgstr "${t.georgian_text?.replace(/"/g, '\\"') || ''}"`
      ].filter(Boolean).join('\n')).join('\n\n');
      
    case 'xliff':
      const xliffUnits = translations.map(t => `
        <unit id="${t.term_key}">
          <source>${t.english_text || ''}</source>
          <target>${t.georgian_text || ''}</target>
        </unit>`).join('');
      
      return `<?xml version="1.0" encoding="UTF-8"?>
        <xliff version="1.2">
          <file original="translations" datatype="plaintext" source-language="en" target-language="ka">
            <body>${xliffUnits}
            </body>
          </file>
        </xliff>`;
      
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}

/**
 * Import translations from various formats
 */
export function parseTranslationsFromFormat(
  content: string,
  format: 'json' | 'csv' | 'po'
): any[] {
  switch (format) {
    case 'json':
      return JSON.parse(content);
      
    case 'csv':
      const lines = content.trim().split('\n').filter(line => line.trim());
      
      if (lines.length === 0) {
        throw new Error('Empty CSV file');
      }
      
      const firstLine = lines[0];
      if (!firstLine) {
        throw new Error('Invalid CSV format');
      }
      
      const headers = firstLine.split(',');
      const keyIndex = headers.findIndex(h => h.toLowerCase().includes('key'));
      const englishIndex = headers.findIndex(h => h.toLowerCase().includes('english'));
      const georgianIndex = headers.findIndex(h => h.toLowerCase().includes('georgian'));
      
      return lines.slice(1).map(line => {
        const values = line.split(',');
        return {
          term_key: values[keyIndex]?.replace(/"/g, ''),
          english_text: values[englishIndex]?.replace(/"/g, ''),
          georgian_text: values[georgianIndex]?.replace(/"/g, '')
        };
      }).filter(item => item.term_key);
      
    case 'po':
      const entries = content.split(/\n\s*\n/);
      return entries.map(entry => {
        const msgidMatch = entry.match(/msgid\s+"([^"]+)"/);
        const msgstrMatch = entry.match(/msgstr\s+"([^"]*)"/);
        
        if (msgidMatch) {
          return {
            term_key: msgidMatch[1],
            english_text: msgidMatch[1],
            georgian_text: msgstrMatch?.[1] || ''
          };
        }
        return null;
      }).filter(Boolean);
      
    default:
      throw new Error(`Unsupported import format: ${format}`);
  }
}

/**
 * Utility for batch translation operations
 */
export async function batchUpdateTranslations(
  organizationId: string,
  updates: Array<{
    id: string;
    georgian_text?: string;
    english_text?: string;
    context?: string;
    category?: string;
  }>
): Promise<void> {
  const batchSize = 50;
  
  for (let i = 0; i < updates.length; i += batchSize) {
    const batch = updates.slice(i, i + batchSize);
    
    for (const update of batch) {
      const { error } = await supabaseClient
        .from('translations')
        .update({
          ...update,
          updated_at: new Date().toISOString()
        })
        .eq('id', update.id)
        .eq('organization_id', organizationId);
        
      if (error) throw error;
    }
  }
}