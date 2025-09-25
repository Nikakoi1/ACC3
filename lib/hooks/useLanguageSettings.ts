/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling]
 * @last-updated: 2024-12-20
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { type Language } from '@/components/ui/language-switcher';
import { useTranslation } from '@/lib/hooks/useTranslation';

interface LanguageSettings {
  currentLanguage: Language;
  setLanguage: (language: Language) => void;
  isLoading: boolean;
  error: string | null;
  preferences: {
    autoDetect: boolean;
    persistPreference: boolean;
    fallbackLanguage: Language;
  };
  updatePreferences: (preferences: Partial<LanguageSettings['preferences']>) => void;
}

const LANGUAGE_STORAGE_KEY = 'accounting-app-language';
const LANGUAGE_PREFERENCES_KEY = 'accounting-app-language-preferences';

const defaultPreferences = {
  autoDetect: true,
  persistPreference: true,
  fallbackLanguage: 'en' as Language
};

/**
 * Language Management Hook
 * 
 * Provides comprehensive language management including:
 * - Language switching with persistence
 * - Auto-detection based on browser settings
 * - Integration with translation system
 * - User preference management
 * - Error handling and fallback logic
 * 
 * @param organizationId - Current organization ID for translations
 * @returns Language settings and control functions
 */
export function useLanguageSettings(organizationId?: string): LanguageSettings {
  const [currentLanguage, setCurrentLanguage] = useState<Language>('en');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preferences, setPreferencesState] = useState(defaultPreferences);

  // Initialize translation hook
  const { isLoading: translationsLoading, error: translationError } = useTranslation({
    organizationId: organizationId || '',
    defaultLanguage: currentLanguage
  });

  /**
   * Detects user's preferred language from browser settings
   */
  const detectBrowserLanguage = useCallback((): Language => {
    if (typeof window === 'undefined') return 'en';
    
    const browserLang = navigator.language || navigator.languages?.[0];
    
    // Check for Georgian language codes
    if (browserLang?.startsWith('ka') || browserLang?.includes('ge')) {
      return 'ka';
    }
    
    return 'en';
  }, []);

  /**
   * Loads language preference from localStorage
   */
  const loadStoredLanguage = useCallback((): Language | null => {
    if (typeof window === 'undefined') return null;
    
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return stored && ['en', 'ka'].includes(stored) ? (stored as Language) : null;
    } catch (error) {
      console.warn('Failed to load language preference:', error);
      return null;
    }
  }, []);

  /**
   * Loads user preferences from localStorage
   */
  const loadStoredPreferences = useCallback(() => {
    if (typeof window === 'undefined') return defaultPreferences;
    
    try {
      const stored = localStorage.getItem(LANGUAGE_PREFERENCES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...defaultPreferences, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load language preferences:', error);
    }
    
    return defaultPreferences;
  }, []);

  /**
   * Saves language preference to localStorage
   */
  const saveLanguagePreference = useCallback((language: Language) => {
    if (typeof window === 'undefined' || !preferences.persistPreference) return;
    
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch (error) {
      console.warn('Failed to save language preference:', error);
    }
  }, [preferences.persistPreference]);

  /**
   * Saves user preferences to localStorage
   */
  const savePreferences = useCallback((newPreferences: typeof preferences) => {
    if (typeof window === 'undefined') return;
    
    try {
      localStorage.setItem(LANGUAGE_PREFERENCES_KEY, JSON.stringify(newPreferences));
    } catch (error) {
      console.warn('Failed to save language preferences:', error);
    }
  }, []);

  /**
   * Sets the current language with validation and persistence
   */
  const setLanguage = useCallback((language: Language) => {
    setError(null);
    
    if (!['en', 'ka'].includes(language)) {
      setError(`Invalid language: ${language}`);
      return;
    }
    
    setCurrentLanguage(language);
    saveLanguagePreference(language);
    
    // Update document language attribute for accessibility
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'ka' ? 'ka-GE' : 'en-US';
    }
  }, [saveLanguagePreference]);

  /**
   * Updates user preferences
   */
  const updatePreferences = useCallback((newPreferences: Partial<LanguageSettings['preferences']>) => {
    const updatedPreferences = { ...preferences, ...newPreferences };
    setPreferencesState(updatedPreferences);
    savePreferences(updatedPreferences);
    
    // If auto-detect was enabled, re-detect language
    if (newPreferences.autoDetect && !preferences.autoDetect) {
      const detectedLanguage = detectBrowserLanguage();
      setLanguage(detectedLanguage);
    }
  }, [preferences, savePreferences, detectBrowserLanguage, setLanguage]);

  /**
   * Initialize language settings on mount
   */
  useEffect(() => {
    const loadedPreferences = loadStoredPreferences();
    setPreferencesState(loadedPreferences);
    
    let initialLanguage: Language;
    
    // Check for stored preference first
    const storedLanguage = loadStoredLanguage();
    if (storedLanguage && loadedPreferences.persistPreference) {
      initialLanguage = storedLanguage;
    } else if (loadedPreferences.autoDetect) {
      // Auto-detect from browser
      initialLanguage = detectBrowserLanguage();
    } else {
      // Use fallback
      initialLanguage = loadedPreferences.fallbackLanguage;
    }
    
    setCurrentLanguage(initialLanguage);
    
    // Set document language
    if (typeof document !== 'undefined') {
      document.documentElement.lang = initialLanguage === 'ka' ? 'ka-GE' : 'en-US';
    }
    
    setIsLoading(false);
  }, [loadStoredLanguage, loadStoredPreferences, detectBrowserLanguage]);

  /**
   * Handle translation loading states and errors
   */
  useEffect(() => {
    if (translationError) {
      setError(`Translation error: ${translationError.message}`);
    } else {
      setError(null);
    }
  }, [translationError]);

  return {
    currentLanguage,
    setLanguage,
    isLoading: isLoading || translationsLoading,
    error,
    preferences,
    updatePreferences
  };
}

/**
 * Language Context Provider Hook
 * 
 * Simplified hook for components that just need current language and setter.
 * Integrates with organization context automatically.
 * 
 * @param organizationId - Organization ID for translation context
 */
export function useLanguage(organizationId?: string) {
  const { currentLanguage, setLanguage, isLoading, error } = useLanguageSettings(organizationId);
  
  return {
    language: currentLanguage,
    setLanguage,
    isLoading,
    error
  };
}

/**
 * Language Direction Hook
 * 
 * Provides text direction (LTR/RTL) based on current language.
 * Useful for CSS-in-JS and dynamic styling.
 */
export function useLanguageDirection(language?: Language) {
  const { currentLanguage } = useLanguageSettings();
  const lang = language || currentLanguage;
  
  // Georgian is LTR (left-to-right)
  // English is LTR (left-to-right)
  // Both supported languages use LTR direction
  return {
    direction: 'ltr' as const,
    isRTL: false,
    className: 'ltr'
  };
}

/**
 * Browser Language Detection Utility
 * 
 * Standalone function for detecting user's preferred language
 * from browser settings.
 */
export function detectUserLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  
  const browserLang = navigator.language || navigator.languages?.[0];
  
  // Check for Georgian language codes
  if (browserLang?.startsWith('ka') || browserLang?.includes('ge')) {
    return 'ka';
  }
  
  return 'en';
}

/**
 * Language Validation Utility
 * 
 * Validates if a string is a supported language code.
 */
export function isValidLanguage(lang: string): lang is Language {
  return ['en', 'ka'].includes(lang);
}

// Export types for external use
export type { Language, LanguageSettings };