/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Clarity Over Complexity, Security & Access Control
 * @standards: Multilingual support, Translation accuracy, Performance optimization
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  Translation, 
  CreateTranslationInput, 
  UpdateTranslationInput,
  TranslationContext,
  validateTranslation,
  validateCreateTranslation,
  updateTranslationSchema,
  TRANSLATION_CATEGORIES,
  SUPPORTED_LANGUAGES,
  SystemTranslation,
  TranslationTemplate,
  CreateTranslationTemplateInput,
  UpdateTranslationTemplateInput,
  SupportedLanguage,
  TranslationCategory,
  createTranslationFunction,
  findTranslation,
  getTranslationText,
  TranslationExport,
  TranslationImport
} from '@/lib/types/translation';

export class TranslationService {
  private supabase = supabaseClient;
  private translationCache = new Map<string, Translation[]>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  /**
   * Get translation by ID with RLS enforcement
   */
  async getTranslation(translationId: string): Promise<{ data: Translation | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('translations')
        .select('*')
        .eq('id', translationId)
        .single();

      if (error) {
        console.error('Error fetching translation:', error);
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: null, error: 'Translation not found' };
      }

      const validatedTranslation = validateTranslation(data);
      return { data: validatedTranslation, error: null };
    } catch (error) {
      console.error('Unexpected error in getTranslation:', error);
      return { data: null, error: 'Failed to fetch translation' };
    }
  }

  /**
   * Create new translation
   */
  async createTranslation(input: CreateTranslationInput): Promise<{ data: Translation | null; error: string | null }> {
    try {
      const validatedInput = validateCreateTranslation(input);
      
      // Check for duplicate term key within organization and context
      const { data: existingTranslation } = await this.supabase
        .from('translations')
        .select('id')
        .eq('organization_id', validatedInput.organization_id)
        .eq('term_key', validatedInput.term_key)
        .eq('context', validatedInput.context || 'general')
        .single();

      if (existingTranslation) {
        return { data: null, error: 'Translation with this term key already exists in this context' };
      }

      const { data, error } = await this.supabase
        .from('translations')
        .insert({
          ...validatedInput,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating translation:', error);
        return { data: null, error: error.message };
      }

      // Clear cache for this organization
      this.clearCache(validatedInput.organization_id);

      const validatedTranslation = validateTranslation(data);
      return { data: validatedTranslation, error: null };
    } catch (error) {
      console.error('Unexpected error in createTranslation:', error);
      return { data: null, error: 'Failed to create translation' };
    }
  }

  /**
   * Update translation
   */
  async updateTranslation(
    translationId: string, 
    input: UpdateTranslationInput
  ): Promise<{ data: Translation | null; error: string | null }> {
    try {
      const validatedInput = updateTranslationSchema.parse(input);
      
      // Get current translation for validation
      const { data: currentTranslation, error: currentError } = await this.getTranslation(translationId);
      if (currentError || !currentTranslation) {
        return { data: null, error: 'Translation not found' };
      }

      const { data, error } = await this.supabase
        .from('translations')
        .update({
          ...validatedInput,
          updated_at: new Date()
        })
        .eq('id', translationId)
        .select()
        .single();

      if (error) {
        console.error('Error updating translation:', error);
        return { data: null, error: error.message };
      }

      // Clear cache for this organization
      this.clearCache(currentTranslation.organization_id);

      const validatedTranslation = validateTranslation(data);
      return { data: validatedTranslation, error: null };
    } catch (error) {
      console.error('Unexpected error in updateTranslation:', error);
      return { data: null, error: 'Failed to update translation' };
    }
  }

  /**
   * Delete translation
   */
  async deleteTranslation(translationId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Get translation to clear cache
      const { data: translation } = await this.getTranslation(translationId);
      
      const { error } = await this.supabase
        .from('translations')
        .delete()
        .eq('id', translationId);

      if (error) {
        console.error('Error deleting translation:', error);
        return { success: false, error: error.message };
      }

      // Clear cache for this organization
      if (translation) {
        this.clearCache(translation.organization_id);
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in deleteTranslation:', error);
      return { success: false, error: 'Failed to delete translation' };
    }
  }

  /**
   * Get translations for organization with caching
   */
  async getTranslations(
    organizationId: string,
    filters?: {
      context?: TranslationContext;
      search?: string;
      language?: keyof typeof SUPPORTED_LANGUAGES;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ data: Translation[]; error: string | null; total?: number }> {
    try {
      // Check cache first
      const cacheKey = `${organizationId}_${JSON.stringify(filters || {})}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return { data: cached, error: null };
      }

      let query = this.supabase
        .from('translations')
        .select('*', { count: 'exact' })
        .eq('organization_id', organizationId);

      // Apply filters
      if (filters?.context) {
        query = query.eq('context', filters.context);
      }

      if (filters?.search) {
        query = query.or(`term_key.ilike.%${filters.search}%,english_text.ilike.%${filters.search}%,georgian_text.ilike.%${filters.search}%`);
      }

      // Apply pagination
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      if (filters?.offset) {
        query = query.range(filters.offset, (filters.offset + (filters.limit || 50)) - 1);
      }

      // Order by term key
      query = query.order('term_key');

      const { data, error, count } = await query;

      if (error) {
        console.error('Error fetching translations:', error);
        return { data: [], error: error.message };
      }

      const validatedTranslations = (data || []).map((translation: any) => validateTranslation(translation));
      
      // Cache the results
      this.setCache(cacheKey, validatedTranslations);

      return { data: validatedTranslations, error: null, total: count || 0 };
    } catch (error) {
      console.error('Unexpected error in getTranslations:', error);
      return { data: [], error: 'Failed to fetch translations' };
    }
  }

  /**
   * Translate a term key to target language
   */
  async translate(
    organizationId: string,
    termKey: string,
    targetLanguage: SupportedLanguage = SUPPORTED_LANGUAGES.ENGLISH,
    context?: string
  ): Promise<{ data: string | null; error: string | null }> {
    try {
      const { data: translations, error } = await this.getTranslations(organizationId);
      
      if (error) {
        return { data: null, error };
      }

      const translation = translations.find(t => t.term_key === termKey);
      
      if (!translation) {
        // Return the original term key if no translation found
        return { data: termKey, error: null };
      }

      let translatedText: string;
      
      switch (targetLanguage) {
        case 'ka':
          translatedText = translation.georgian_text || translation.english_text;
          break;
        case 'en':
        default:
          translatedText = translation.english_text;
          break;
      }

      return { data: translatedText, error: null };
    } catch (error) {
      console.error('Unexpected error in translate:', error);
      return { data: termKey, error: 'Failed to translate term' };
    }
  }

  /**
   * Bulk create or update translations
   */
  async bulkUpsertTranslations(
    organizationId: string,
    translations: Array<{
      term_key: string;
      english_text: string;
      georgian_text?: string;
      context?: string;
      description?: string;
    }>
  ): Promise<{ data: Translation[]; error: string | null }> {
    try {
      const translationsToUpsert = translations.map(translation => ({
        organization_id: organizationId,
        term_key: translation.term_key,
        english_text: translation.english_text,
        georgian_text: translation.georgian_text || '',
        context: translation.context || 'general',
        description: translation.description || '',
        created_at: new Date(),
        updated_at: new Date()
      }));

      const { data, error } = await this.supabase
        .from('translations')
        .upsert(translationsToUpsert, {
          onConflict: 'organization_id,term_key,context'
        })
        .select();

      if (error) {
        console.error('Error bulk upserting translations:', error);
        return { data: [], error: error.message };
      }

      // Clear cache for this organization
      this.clearCache(organizationId);

      const validatedTranslations = (data || []).map((translation: any) => validateTranslation(translation));
      return { data: validatedTranslations, error: null };
    } catch (error) {
      console.error('Unexpected error in bulkUpsertTranslations:', error);
      return { data: [], error: 'Failed to bulk upsert translations' };
    }
  }

  /**
   * Export translations for organization
   */
  async exportTranslations(
    organizationId: string,
    format: 'json' | 'csv' = 'json'
  ): Promise<{ data: string | null; error: string | null }> {
    try {
      const { data: translations, error } = await this.getTranslations(organizationId);
      
      if (error) {
        return { data: null, error };
      }

      let exportData: string;

      if (format === 'json') {
        exportData = JSON.stringify(translations, null, 2);
      } else {
        // CSV format
        const headers = ['term_key', 'english_text', 'georgian_text', 'context', 'description'];
        const csvRows = [
          headers.join(','),
          ...translations.map(t => [
            t.term_key,
            `"${t.english_text.replace(/"/g, '""')}"`,
            `"${(t.georgian_text || '').replace(/"/g, '""')}"`,
            t.context,
            `"${(t.description || '').replace(/"/g, '""')}"`
          ].join(','))
        ];
        exportData = csvRows.join('\n');
      }

      return { data: exportData, error: null };
    } catch (error) {
      console.error('Unexpected error in exportTranslations:', error);
      return { data: null, error: 'Failed to export translations' };
    }
  }

  /**
   * Import translations from file content
   */
  async importTranslations(
    organizationId: string,
    fileContent: string,
    format: 'json' | 'csv' = 'json'
  ): Promise<{ data: Translation[]; error: string | null }> {
    try {
      let translationsToImport: Array<{
        term_key: string;
        english_text: string;
        georgian_text?: string;
        context?: string;
        description?: string;
      }>;

      if (format === 'json') {
        const parsedData = JSON.parse(fileContent);
        translationsToImport = Array.isArray(parsedData) ? parsedData : [parsedData];
      } else {
        // Parse CSV - simplified version
        const lines = fileContent.split('\n').filter(line => line.trim());
        if (lines.length < 2) {
          return { data: [], error: 'Invalid CSV format' };
        }
        
        const headers = lines[0]?.split(',') || [];
        
        translationsToImport = lines.slice(1)
          .map(line => {
            const values = line.split(',').map(val => val.replace(/^"|"$/g, '').replace(/""/g, '"'));
            const result: {
              term_key: string;
              english_text: string;
              georgian_text?: string;
              context?: string;
              description?: string;
            } = {
              term_key: values[0] || '',
              english_text: values[1] || '',
            };
            
            if (values[2] && values[2].trim()) {
              result.georgian_text = values[2].trim();
            }
            if (values[3] && values[3].trim()) {
              result.context = values[3].trim();
            }
            if (values[4] && values[4].trim()) {
              result.description = values[4].trim();
            }
            
            return result;
          })
          .filter(item => item.term_key && item.english_text);
      }

      return await this.bulkUpsertTranslations(organizationId, translationsToImport);
    } catch (error) {
      console.error('Unexpected error in importTranslations:', error);
      return { data: [], error: 'Failed to import translations' };
    }
  }

  /**
   * Get translation statistics for organization
   */
  async getTranslationStats(organizationId: string): Promise<{ 
    data: {
      totalTranslations: number;
      completedGeorgianTranslations: number;
      completionPercentage: number;
      translationsByContext: Record<string, number>;
    } | null; 
    error: string | null 
  }> {
    try {
      const { data: translations, error } = await this.getTranslations(organizationId);
      
      if (error) {
        return { data: null, error };
      }

      const totalTranslations = translations.length;
      const completedGeorgianTranslations = translations.filter(t => t.georgian_text && t.georgian_text.trim()).length;
      const completionPercentage = totalTranslations > 0 ? (completedGeorgianTranslations / totalTranslations) * 100 : 0;

      const translationsByContext = translations.reduce((acc, translation) => {
        const context = translation.context || 'general';
        acc[context] = (acc[context] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const stats = {
        totalTranslations,
        completedGeorgianTranslations,
        completionPercentage: Math.round(completionPercentage * 100) / 100,
        translationsByContext
      };

      return { data: stats, error: null };
    } catch (error) {
      console.error('Unexpected error in getTranslationStats:', error);
      return { data: null, error: 'Failed to get translation statistics' };
    }
  }

  /**
   * Search translations across multiple fields
   */
  async searchTranslations(
    organizationId: string,
    searchTerm: string,
    options?: {
      context?: TranslationContext;
      language?: keyof typeof SUPPORTED_LANGUAGES;
      exactMatch?: boolean;
    }
  ): Promise<{ data: Translation[]; error: string | null }> {
    try {
      const { exactMatch = false } = options || {};
      const searchPattern = exactMatch ? searchTerm : `%${searchTerm}%`;

      let query = this.supabase
        .from('translations')
        .select('*')
        .eq('organization_id', organizationId);

      if (options?.context) {
        query = query.eq('context', options.context);
      }

      // Search in term_key, english_text, and georgian_text
      if (exactMatch) {
        query = query.or(`term_key.eq.${searchTerm},english_text.eq.${searchTerm},georgian_text.eq.${searchTerm}`);
      } else {
        query = query.or(`term_key.ilike.${searchPattern},english_text.ilike.${searchPattern},georgian_text.ilike.${searchPattern}`);
      }

      query = query.order('term_key');

      const { data, error } = await query;

      if (error) {
        console.error('Error searching translations:', error);
        return { data: [], error: error.message };
      }

      const validatedTranslations = (data || []).map((translation: any) => validateTranslation(translation));
      return { data: validatedTranslations, error: null };
    } catch (error) {
      console.error('Unexpected error in searchTranslations:', error);
      return { data: [], error: 'Failed to search translations' };
    }
  }

  /**
   * Cache management methods
   */
  private getFromCache(key: string): Translation[] | null {
    const cached = this.translationCache.get(key);
    const expiry = this.cacheExpiry.get(key);
    
    if (cached && expiry && Date.now() < expiry) {
      return cached;
    }
    
    // Clean up expired cache
    this.translationCache.delete(key);
    this.cacheExpiry.delete(key);
    return null;
  }

  private setCache(key: string, translations: Translation[]): void {
    this.translationCache.set(key, translations);
    this.cacheExpiry.set(key, Date.now() + this.CACHE_DURATION);
  }

  private clearCache(organizationId: string): void {
    // Clear all cache entries for the organization
    const keysToDelete: string[] = [];
    for (const key of this.translationCache.keys()) {
      if (key.startsWith(organizationId)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => {
      this.translationCache.delete(key);
      this.cacheExpiry.delete(key);
    });
  }

  /**
   * Utility methods
   */
  
  getSupportedLanguages(): typeof SUPPORTED_LANGUAGES {
    return SUPPORTED_LANGUAGES;
  }

  getTranslationCategories(): typeof TRANSLATION_CATEGORIES {
    return TRANSLATION_CATEGORIES;
  }

  getDefaultLanguage(): SupportedLanguage {
    return SUPPORTED_LANGUAGES.ENGLISH;
  }

  isLanguageSupported(language: string): boolean {
    return Object.values(SUPPORTED_LANGUAGES).includes(language as any);
  }

  formatTranslationKey(context: string, key: string): string {
    return `${context}.${key}`;
  }
}

// Singleton instance
export const translationService = new TranslationService();