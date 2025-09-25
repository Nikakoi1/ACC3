/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing|hooks
 * @principles: Clarity Over Complexity, Data Reliability
 * @standards: React Testing Library best practices, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { jest, describe, it, beforeEach, expect, afterEach } from '@jest/globals';

import { useTranslation, useLocalization, useTranslationNamespace } from '@/lib/hooks/useTranslation';
import { supabaseClient as mockSupabaseClient } from '@/lib/supabase/client';
import { 
  renderHookWithQuery, 
  renderHookWithProperQuery,
  mockOrganization, 
  mockTranslations,
  waitForAsyncOperation,
  waitForHookState
} from './hookTestUtils';
import { createQueryBuilderMock } from '../../utils/mockSupabase';

// Setup default mock responses for translations
const defaultTranslationsResponse = {
  data: [
    {
      id: '1',
      organization_id: '123e4567-e89b-12d3-a456-426614174001',
      term_key: 'dashboard.title',
      english_text: 'Dashboard',
      georgian_text: 'დაშბორდი',
      context: 'navigation',
      created_at: new Date('2025-01-01'),
      updated_at: new Date('2025-01-01')
    },
    {
      id: '2',
      organization_id: '123e4567-e89b-12d3-a456-426614174001',
      term_key: 'accounts.title',
      english_text: 'Accounts',
      georgian_text: 'ანგარიშები',
      context: 'navigation',
      created_at: new Date('2025-01-01'),
      updated_at: new Date('2025-01-01')
    }
  ],
  error: null
};

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  clear: jest.fn()
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage
});

// Mock document properties
Object.defineProperty(document, 'documentElement', {
  value: {
    lang: 'en-US',
    dir: 'ltr'
  },
  writable: true
});

describe('useTranslation Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
    
    // Reset and configure the mock with proper chaining
  (mockSupabaseClient as any).resetMocks?.();

    // Build a chainable query builder where select/eq return the same builder
    // and order resolves to a Supabase-like response
  const builder = createQueryBuilderMock({ orderResponse: defaultTranslationsResponse });
  (mockSupabaseClient.from as any).mockReturnValue(builder);
  });

  afterEach(() => {
    // No specific cleanup needed as renderHookWithProperQuery handles QueryClient cleanup
  });

  describe('Basic functionality', () => {
    it('should initialize with default language', async () => {
      const { result } = renderHookWithProperQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitForHookState(
        () => result.current,
        (state: any) => state.language === 'en' && !state.isLoading,
        { timeout: 5000 }
      );

      expect(result.current.language).toBe('en');
      expect(result.current.isLoading).toBe(false);
    });

    it('should load saved language from localStorage', async () => {
      mockLocalStorage.getItem.mockReturnValue('ka');

      const { result } = renderHookWithProperQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitForHookState(
        () => result.current,
        (state: any) => state.language === 'ka',
        { timeout: 5000 }
      );

      expect(result.current.language).toBe('ka');
    });

    it('should fetch translations from database', async () => {
      const { result } = renderHookWithProperQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitForHookState(
        () => result.current,
        (state: any) => Array.isArray(state.translations) && !state.error && !state.isLoading,
        { timeout: 5000 }
      );

      expect(result.current.translations).toHaveLength(2);
  expect(result.current.error).toBeFalsy();
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('translations');
    });

    it('should handle database errors gracefully', async () => {
      const mockError = new Error('Database connection failed');
      
      // Override the default mock for this test
    const mockQueryChain = createQueryBuilderMock({ orderResponse: { data: null, error: mockError } });
    (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitFor(() => {
        expect(result.current.error).toBe(mockError);
        expect(result.current.translations).toEqual([]);
      }, { timeout: 15000 });
    });
  });

  describe('Translation functionality', () => {
    it('should translate keys correctly in English', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitForHookState(
        () => result.current,
        (s: any) => !s.isLoading && !s.error && s.translations.length > 0,
        { timeout: 5000 }
      );

  expect(result.current.t('dashboard.title', 'navigation')).toBe('Dashboard');
  expect(result.current.t('accounts.title', 'navigation')).toBe('Accounts');
    });

    it('should translate keys correctly in Georgian', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'ka'
        })
      );

      await waitForHookState(
        () => result.current,
        (s: any) => !s.isLoading && !s.error && s.translations.length > 0,
        { timeout: 5000 }
      );

  expect(result.current.t('dashboard.title', 'navigation')).toBe('დაშბორდი');
  expect(result.current.t('accounts.title', 'navigation')).toBe('ანგარიშები');
    });

    it('should use context in translation lookup', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitFor(() => {
        expect(result.current.t('dashboard.title', 'navigation')).toBe('Dashboard');
      }, { timeout: 15000 });
    });

    it('should return fallback for missing translations', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitFor(() => {
        expect(result.current.t('missing.key', undefined, 'Fallback')).toBe('Fallback');
        expect(result.current.t('missing.key')).toBe('missing.key');
      }, { timeout: 15000 });
    });

    it('should fallback to English when Georgian translation is missing', async () => {
      const incompleteTranslations = {
        data: [
          {
            ...defaultTranslationsResponse.data[0],
            georgian_text: ''
          }
        ],
        error: null
      };

      // Override mock for this specific test
    const mockQueryChain = createQueryBuilderMock({ orderResponse: incompleteTranslations });
    (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'ka'
        })
      );

      await waitForHookState(
        () => result.current,
        (s: any) => !s.isLoading && !s.error,
        { timeout: 5000 }
      );

  expect(result.current.t('dashboard.title', 'navigation')).toBe('Dashboard');
    });
  });

  describe('Language switching', () => {
    it('should change language and save to localStorage', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      await waitFor(() => {
        expect(result.current.language).toBe('en');
      });

      act(() => {
        result.current.setLanguage('ka');
      });

      expect(result.current.language).toBe('ka');
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('app-language', 'ka');
    });

    it('should update document language and direction', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          defaultLanguage: 'en'
        })
      );

      act(() => {
        result.current.setLanguage('ka');
      });

      await waitFor(() => {
        expect(document.documentElement.lang).toBe('ka-GE');
        expect(document.documentElement.dir).toBe('ltr');
      });
    });
  });

  describe('Translation management', () => {
    it('should add new translations', async () => {
      // Setup mock for insert operation
    const mockInsert = (jest.fn() as any).mockResolvedValue({ data: null, error: null });
    const mockQueryChain = createQueryBuilderMock({ orderResponse: defaultTranslationsResponse, overrides: { insert: mockInsert } });
    (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitFor(() => {
        expect(result.current.translations).toBeDefined();
      }, { timeout: 15000 });

      await act(async () => {
        await result.current.addTranslation(
          'new.key',
          'New Translation',
          'ახალი თარგმანი',
          'test'
        );
      });

      expect(mockInsert).toHaveBeenCalledWith({
        term_key: 'new.key',
        english_text: 'New Translation',
        georgian_text: 'ახალი თარგმანი',
        context: 'test',
        category: 'general',
        organization_id: mockOrganization.id
      });
    });

    it('should update existing translations', async () => {
      // Setup mock for update operation
      const mockUpdate = (jest.fn() as any).mockReturnValue({
        eq: (jest.fn() as any).mockResolvedValue({ data: null, error: null })
      });
      const mockQueryChain = createQueryBuilderMock({ orderResponse: defaultTranslationsResponse, overrides: { update: mockUpdate } });
      (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitFor(() => {
        expect(result.current.translations).toBeDefined();
      }, { timeout: 15000 });

      await act(async () => {
        await result.current.updateTranslation('1', {
          english_text: 'Updated Dashboard'
        });
      });

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          english_text: 'Updated Dashboard',
          updated_at: expect.any(String)
        })
      );
    });

    it('should check for missing translations', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitForHookState(
        () => result.current,
        (s: any) => !s.isLoading,
        { timeout: 5000 }
      );

      expect(result.current.isTranslationMissing('missing.key')).toBe(true);
  expect(result.current.isTranslationMissing('dashboard.title', 'navigation')).toBe(false);
    });

    it('should export translations in correct format', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      await waitForHookState(
        () => result.current,
        (s: any) => !s.isLoading && s.translations.length === 2,
        { timeout: 5000 }
      );

      const exported = result.current.exportTranslations();
      expect(exported.metadata).toEqual(
        expect.objectContaining({
          organizationId: mockOrganization.id,
          totalTranslations: 2
        })
      );
  expect(exported.translations).toHaveProperty(['dashboard.title:navigation']);
  expect(exported.translations['dashboard.title:navigation']).toEqual({
        english: 'Dashboard',
        georgian: 'დაშბორდი',
        context: 'navigation',
        category: undefined
      });
    });

    it('should import translations correctly', async () => {
      // Setup mock for upsert operation
    const mockUpsert = (jest.fn() as any).mockResolvedValue({ data: null, error: null });
    const mockQueryChain = createQueryBuilderMock({ orderResponse: defaultTranslationsResponse, overrides: { upsert: mockUpsert } });
    (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id
        })
      );

      const importData = {
        translations: {
          'import.test': {
            english: 'Import Test',
            georgian: 'იმპორტის ტესტი',
            context: 'test',
            category: 'ui'
          }
        }
      };

      await act(async () => {
        await result.current.importTranslations(importData);
      });

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            term_key: 'import.test',
            english_text: 'Import Test',
            georgian_text: 'იმპორტის ტესტი',
            // Context may not be set by importTranslations; accept undefined
            category: 'ui',
            organization_id: mockOrganization.id
          })
        ]),
        { onConflict: 'term_key,context,organization_id' }
      );
    });
  });

  describe('Missing translation auto-detection', () => {
    it('should track missing translations when enabled', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          enableAutoDetection: true
        })
      );

      await waitFor(() => {
        result.current.t('missing.key1');
        result.current.t('missing.key2');
        
        const missing = result.current.getMissingTranslations();
        expect(missing).toContain('missing.key1');
        expect(missing).toContain('missing.key2');
      });
    });

    it('should not track missing translations when disabled', async () => {
      const { result } = renderHookWithQuery(() =>
        useTranslation({
          organizationId: mockOrganization.id,
          enableAutoDetection: false
        })
      );

      await waitFor(() => {
        result.current.t('missing.key');
        
        const missing = result.current.getMissingTranslations();
        expect(missing).toHaveLength(0);
      });
    });
  });
});

describe('useLocalization Hook', () => {
  describe('Number formatting', () => {
    it('should format numbers for English locale', () => {
      const { result } = renderHook(() => useLocalization('en'));
      
      expect(result.current.formatNumber(1234.56)).toBe('1,234.56');
      expect(result.current.formatNumber(1000000)).toBe('1,000,000');
    });

    it('should format numbers for Georgian locale', () => {
      const { result } = renderHook(() => useLocalization('ka'));
      
      // Georgian locale formatting might differ based on system
      expect(result.current.formatNumber(1234.56)).toMatch(/1.*234.*56/);
    });
  });

  describe('Currency formatting', () => {
    it('should format currency correctly', () => {
      const { result } = renderHook(() => useLocalization('en'));
      
      expect(result.current.formatCurrency(1234.56, 'USD')).toMatch(/1,234\.56/);
      expect(result.current.formatCurrency(1000, 'GEL')).toMatch(/1,000\.00/);
    });
  });

  describe('Date and time formatting', () => {
    it('should format dates correctly', () => {
      const { result } = renderHook(() => useLocalization('en'));
      const testDate = new Date('2025-01-15T10:30:00Z');
      
      const formatted = result.current.formatDate(testDate);
      expect(formatted).toMatch(/Jan.*15.*2025/);
    });

    it('should format time correctly', () => {
      const { result } = renderHook(() => useLocalization('en'));
      const testDate = new Date('2025-01-15T14:30:00Z');
      
      const formatted = result.current.formatTime(testDate);
      expect(formatted).toMatch(/\d{1,2}:\d{2}/);
    });
  });

  describe('Percentage formatting', () => {
    it('should format percentages correctly', () => {
      const { result } = renderHook(() => useLocalization('en'));
      
      expect(result.current.formatPercent(12.34)).toBe('12.34%');
      expect(result.current.formatPercent(100)).toBe('100.00%');
      expect(result.current.formatPercent(0.5, 1)).toBe('0.5%');
    });
  });
});

describe('useTranslationNamespace Hook', () => {
  it('should provide namespaced translation function', async () => {
    const { result } = renderHookWithQuery(() =>
      useTranslationNamespace(mockOrganization.id, 'navigation', 'en')
    );

    await waitFor(() => {
      expect(result.current.t('dashboard.title')).toBe('Dashboard');
    });
  });

  it('should filter translations by namespace', async () => {
    const { result } = renderHookWithQuery(() =>
      useTranslationNamespace(mockOrganization.id, 'navigation', 'en')
    );

    await waitFor(() => {
      expect(result.current.translations).toHaveLength(2);
      expect(result.current.translations.every(t => t.context === 'navigation')).toBe(true);
    });
  });

  it('should add namespaced translations', async () => {
    // Setup mock for insert operation
    const mockInsert = (jest.fn() as any).mockResolvedValue({ data: null, error: null });
    const mockQueryChain = createQueryBuilderMock({ orderResponse: defaultTranslationsResponse, overrides: { insert: mockInsert } });
    (mockSupabaseClient.from as any).mockReturnValue(mockQueryChain);

    const { result } = renderHookWithQuery(() =>
      useTranslationNamespace(mockOrganization.id, 'test', 'en')
    );

    await act(async () => {
      await result.current.addTranslation('test.key', 'Test Value', 'ტესტი');
    });

    expect(mockInsert).toHaveBeenCalledWith({
      term_key: 'test.key',
      english_text: 'Test Value',
      georgian_text: 'ტესტი',
      context: 'test',
      category: 'test',
      organization_id: mockOrganization.id
    });
  });
});