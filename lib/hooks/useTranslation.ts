/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabaseClient } from '@/lib/supabase/client';

interface Translation {
  id: string;
  term_key: string;
  english_text: string;
  georgian_text?: string;
  context?: string;
  category?: string;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

type Language = 'en' | 'ka';
type TranslationCategory = 'ui' | 'accounting' | 'reports' | 'errors' | 'general';

interface UseTranslationOptions {
  organizationId: string;
  defaultLanguage?: Language;
  fallbackLanguage?: Language;
  category?: TranslationCategory;
  enableAutoDetection?: boolean;
  cacheTimeout?: number;
}

interface TranslationReturn {
  t: (key: string, context?: string, fallback?: string) => string;
  language: Language;
  setLanguage: (lang: Language) => void;
  translations: Translation[];
  isLoading: boolean;
  error: Error | null;
  addTranslation: (key: string, english: string, georgian?: string, context?: string) => Promise<void>;
  updateTranslation: (id: string, updates: Partial<Translation>) => Promise<void>;
  isTranslationMissing: (key: string, context?: string) => boolean;
  getMissingTranslations: () => string[];
  exportTranslations: () => Record<string, any>;
  importTranslations: (data: Record<string, any>) => Promise<void>;
}

/**
 * Hook for dynamic translation management with caching and auto-detection
 * Supports English and Georgian languages with fallback mechanisms
 */
export function useTranslation(options: UseTranslationOptions): TranslationReturn {
  const {
    organizationId,
    defaultLanguage = 'en',
    fallbackLanguage = 'en',
    category,
    enableAutoDetection = true,
    cacheTimeout = 300000 // 5 minutes
  } = options;

  const queryClient = useQueryClient();
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const [missingTranslations, setMissingTranslations] = useState<Set<string>>(new Set());

  // Load language preference from localStorage
  useEffect(() => {
    const savedLanguage = localStorage.getItem('app-language') as Language;
    if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'ka')) {
      setLanguage(savedLanguage);
    }
  }, []);

  // Save language preference to localStorage
  const updateLanguage = useCallback((lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('app-language', lang);
    
    // Update document language attribute
    document.documentElement.lang = lang === 'ka' ? 'ka-GE' : 'en-US';
    
    // Update document direction for Georgian (RTL if needed)
    document.documentElement.dir = lang === 'ka' ? 'ltr' : 'ltr'; // Georgian is LTR
  }, []);

  // Fetch translations from database
  const {
    data: translationsResponse,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['translations', organizationId, category],
    queryFn: async () => {
      let query = supabaseClient
        .from('translations')
        .select('*')
        .eq('organization_id', organizationId);

      if (category) {
        query = query.eq('category', category);
      }

      const { data, error } = await query.order('term_key');

      if (error) throw error;
      return { data: (data as unknown as Translation[]) || [], error: null };
    },
    enabled: !!organizationId,
    staleTime: cacheTimeout,
    gcTime: cacheTimeout * 2,
  });

  const translations = translationsResponse?.data || [];

  // Create translation lookup map for performance
  const translationMap = useMemo(() => {
    const map = new Map<string, Translation>();
    translations.forEach(translation => {
      const key = translation.context 
        ? `${translation.term_key}:${translation.context}`
        : translation.term_key;
      map.set(key, translation);
    });
    return map;
  }, [translations]);

  // Main translation function
  const t = useCallback((key: string, context?: string, fallback?: string): string => {
    const lookupKey = context ? `${key}:${context}` : key;
    const translation = translationMap.get(lookupKey);

    if (translation) {
      // Return requested language or fallback
      if (language === 'ka' && translation.georgian_text) {
        return translation.georgian_text;
      }
      if (translation.english_text) {
        return translation.english_text;
      }
    }

    // Track missing translations for auto-detection
    if (enableAutoDetection && !translation) {
      setMissingTranslations(prev => new Set(prev).add(lookupKey));
    }

    // Return fallback or key itself
    return fallback || key;
  }, [language, translationMap, enableAutoDetection]);

  // Add new translation
  const addTranslation = useCallback(async (
    key: string,
    english: string,
    georgian?: string,
    context?: string
  ) => {
    const { error } = await supabaseClient
      .from('translations')
      .insert({
        term_key: key,
        english_text: english,
        georgian_text: georgian,
        context,
        category: category || 'general',
        organization_id: organizationId
      });

    if (error) throw error;

    // Invalidate and refetch translations
    queryClient.invalidateQueries({ queryKey: ['translations', organizationId] });
  }, [organizationId, category, queryClient]);

  // Update existing translation
  const updateTranslation = useCallback(async (
    id: string,
    updates: Partial<Translation>
  ) => {
    const { error } = await supabaseClient
      .from('translations')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) throw error;

    // Invalidate and refetch translations
    queryClient.invalidateQueries({ queryKey: ['translations', organizationId] });
  }, [organizationId, queryClient]);

  // Check if translation is missing
  const isTranslationMissing = useCallback((key: string, context?: string): boolean => {
    const lookupKey = context ? `${key}:${context}` : key;
    return !translationMap.has(lookupKey);
  }, [translationMap]);

  // Get list of missing translations
  const getMissingTranslations = useCallback((): string[] => {
    return Array.from(missingTranslations);
  }, [missingTranslations]);

  // Export translations for backup/migration
  const exportTranslations = useCallback((): Record<string, any> => {
    const exported = {
      metadata: {
        organizationId,
        category,
        exportDate: new Date().toISOString(),
        language,
        totalTranslations: translations.length
      },
      translations: translations.reduce((acc, translation) => {
        const key = translation.context 
          ? `${translation.term_key}:${translation.context}`
          : translation.term_key;
        
        acc[key] = {
          english: translation.english_text,
          georgian: translation.georgian_text,
          context: translation.context,
          category: translation.category
        };
        
        return acc;
      }, {} as Record<string, any>)
    };

    return exported;
  }, [organizationId, category, language, translations]);

  // Import translations from backup/migration
  const importTranslations = useCallback(async (data: Record<string, any>) => {
    if (!data.translations) {
      throw new Error('Invalid translation data format');
    }

    const translationsToImport = Object.entries(data.translations).map(([key, value]: [string, any]) => {
      const [termKey, context] = key.includes(':') ? key.split(':') : [key, undefined];
      
      return {
        term_key: termKey,
        english_text: value.english,
        georgian_text: value.georgian,
        context,
        category: value.category || category || 'general',
        organization_id: organizationId
      };
    });

    const { error } = await supabaseClient
      .from('translations')
      .upsert(translationsToImport, {
        onConflict: 'term_key,context,organization_id'
      });

    if (error) throw error;

    // Invalidate and refetch translations
    queryClient.invalidateQueries({ queryKey: ['translations', organizationId] });
  }, [organizationId, category, queryClient]);

  // Auto-submit missing translations (optional background process)
  useEffect(() => {
    if (!enableAutoDetection || missingTranslations.size === 0) return;

    const submitMissingTranslations = async () => {
      try {
        const missing = Array.from(missingTranslations);
        const translationsToAdd = missing.map(lookupKey => {
          const [termKey, context] = lookupKey.includes(':') 
            ? lookupKey.split(':') 
            : [lookupKey, undefined];
          
          return {
            term_key: termKey,
            english_text: termKey, // Use key as default English text
            context,
            category: 'general',
            organization_id: organizationId
          };
        });

        await supabaseClient
          .from('translations')
          .upsert(translationsToAdd, {
            onConflict: 'term_key,context,organization_id',
            ignoreDuplicates: true
          });

        // Clear missing translations set
        setMissingTranslations(new Set());
        
        // Refetch translations to include newly added ones
        refetch();

      } catch (error) {
        console.error('Failed to auto-submit missing translations:', error);
      }
    };

    // Debounce the submission to avoid too frequent API calls
    const timeoutId = setTimeout(submitMissingTranslations, 5000);
    return () => clearTimeout(timeoutId);
  }, [missingTranslations, enableAutoDetection, organizationId, refetch]);

  return {
    t,
    language,
    setLanguage: updateLanguage,
    translations,
    isLoading,
    error,
    addTranslation,
    updateTranslation,
    isTranslationMissing,
    getMissingTranslations,
    exportTranslations,
    importTranslations
  };
}

/**
 * Hook for formatting localized content (numbers, dates, currency)
 * Works in conjunction with the translation system
 */
export function useLocalization(language: Language) {
  const formatNumber = useCallback((
    value: number,
    options?: Intl.NumberFormatOptions
  ): string => {
    const locale = language === 'ka' ? 'ka-GE' : 'en-US';
    return new Intl.NumberFormat(locale, options).format(value);
  }, [language]);

  const formatCurrency = useCallback((
    value: number,
    currency = 'GEL'
  ): string => {
    const locale = language === 'ka' ? 'ka-GE' : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }, [language]);

  const formatDate = useCallback((
    date: Date | string,
    options?: Intl.DateTimeFormatOptions
  ): string => {
    const locale = language === 'ka' ? 'ka-GE' : 'en-US';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    const defaultOptions: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    };

    return new Intl.DateTimeFormat(locale, options || defaultOptions).format(dateObj);
  }, [language]);

  const formatTime = useCallback((
    date: Date | string,
    options?: Intl.DateTimeFormatOptions
  ): string => {
    const locale = language === 'ka' ? 'ka-GE' : 'en-US';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    const defaultOptions: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit'
    };

    return new Intl.DateTimeFormat(locale, options || defaultOptions).format(dateObj);
  }, [language]);

  const formatPercent = useCallback((
    value: number,
    decimals = 2
  ): string => {
    const locale = language === 'ka' ? 'ka-GE' : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value / 100);
  }, [language]);

  return {
    formatNumber,
    formatCurrency,
    formatDate,
    formatTime,
    formatPercent,
    locale: language === 'ka' ? 'ka-GE' : 'en-US'
  };
}

/**
 * Hook for managing translation namespaces
 * Useful for large applications with module-specific translations
 */
export function useTranslationNamespace(
  organizationId: string,
  namespace: string,
  language: Language = 'en'
) {
  const { t, translations, addTranslation } = useTranslation({
    organizationId,
    category: namespace as TranslationCategory,
    defaultLanguage: language
  });

  const nt = useCallback((key: string, fallback?: string): string => {
    return t(key, namespace, fallback);
  }, [t, namespace]);

  const addNamespacedTranslation = useCallback((
    key: string,
    english: string,
    georgian?: string
  ) => {
    return addTranslation(key, english, georgian, namespace);
  }, [addTranslation, namespace]);

  return {
    t: nt,
    translations: translations.filter(t => t.context === namespace),
    addTranslation: addNamespacedTranslation
  };
}