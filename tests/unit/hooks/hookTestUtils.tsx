/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing|hooks
 * @principles: Clarity Over Complexity, Testability
 * @standards: React Testing Library best practices, comprehensive coverage
 * @last-updated: 2025-09-22
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { createMockSupabaseClient } from '../../utils/mockSupabase';

/**
 * Create a query client wrapper for testing hooks that use React Query
 */
export function createQueryWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false, // Disable retries for tests
        staleTime: 0, // Ensure fresh data in tests
        gcTime: 0, // Prevent caching issues in tests (was cacheTime in older versions)
        refetchOnWindowFocus: false, // Prevent unexpected refetches
        refetchOnMount: false, // Prevent unexpected refetches
        refetchOnReconnect: false, // Prevent unexpected refetches
      },
      mutations: {
        retry: false,
      },
    },
  });

  return function QueryWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
}

/**
 * Enhanced utility to render hooks with React Query wrapper and proper cleanup
 */
export function renderHookWithProperQuery<T>(
  hook: () => T,
  options?: Parameters<typeof renderHook>[1]
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        refetchOnReconnect: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  const result = renderHook(hook, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    ),
    ...options,
  });

  // Ensure cleanup after each test
  const originalUnmount = result.unmount;
  result.unmount = () => {
    queryClient.clear();
    originalUnmount();
  };

  return result;
}

/**
 * Utility to render hooks with React Query wrapper
 */
export function renderHookWithQuery<T>(
  hook: () => T,
  options?: Parameters<typeof renderHook>[1]
) {
  return renderHook(hook, {
    wrapper: createQueryWrapper(),
    ...options,
  });
}

/**
 * Mock user context data
 */
export const mockUser = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  email: 'test@example.com',
  user_metadata: {
    full_name: 'Test User'
  },
  app_metadata: {},
  aud: 'authenticated',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z'
};

/**
 * Mock organization data
 */
export const mockOrganization = {
  id: '123e4567-e89b-12d3-a456-426614174001',
  name: 'Test Organization',
  industry: 'Technology',
  website: 'https://test.com',
  phone: '+1234567890',
  email: 'contact@test.com',
  tax_number: '123456789',
  registration_number: 'REG123456',
  registration_country: 'US',
  city: 'Test City',
  state: 'Test State',
  postal_code: '12345',
  country: 'US',
  default_currency: 'USD',
  default_language: 'en',
  fiscal_year_end: '12-31',
  created_at: new Date('2025-01-01'),
  updated_at: new Date('2025-01-01'),
  is_active: true
};

/**
 * Mock language settings
 */
export const mockLanguageSettings = {
  currentLanguage: 'en' as const,
  defaultLanguage: 'en' as const,
  availableLanguages: [
    { code: 'en', name: 'English', native: 'English' },
    { code: 'ka', name: 'Georgian', native: 'ქართული' }
  ]
};

/**
 * Mock translation data
 */
export const mockTranslations = [
  {
    id: '1',
    organization_id: mockOrganization.id,
    term_key: 'dashboard.title',
    english_text: 'Dashboard',
    georgian_text: 'დაშბორდი',
    context: 'navigation',
    created_at: new Date('2025-01-01'),
    updated_at: new Date('2025-01-01')
  },
  {
    id: '2',
    organization_id: mockOrganization.id,
    term_key: 'accounts.title',
    english_text: 'Accounts',
    georgian_text: 'ანგარიშები',
    context: 'navigation',
    created_at: new Date('2025-01-01'),
    updated_at: new Date('2025-01-01')
  }
];

/**
 * Utility to wait for async operations in tests
 */
export const waitForAsyncOperation = (ms: number = 0) => 
  new Promise(resolve => setTimeout(resolve, ms));

/**
 * Specialized wait function for hook testing that avoids DOM dependency
 */
export async function waitForHookState<T>(
  getCurrentState: () => T,
  expectedState: (state: T) => boolean,
  options: { timeout?: number; interval?: number } = {}
): Promise<void> {
  const { timeout = 5000, interval = 50 } = options;
  // Delegate to RTL's waitFor which is act-aware and avoids manual polling timeouts
  await waitFor(() => {
    const currentState = getCurrentState();
    if (!expectedState(currentState)) {
      throw new Error('State not ready yet');
    }
  }, { timeout, interval });
}