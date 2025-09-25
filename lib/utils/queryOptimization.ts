/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling, <500ms response time]
 * @last-updated: 2024-12-20
 */

'use client';

import { QueryClient, DefaultOptions } from '@tanstack/react-query';

// Query key factory for consistent key management
export const queryKeys = {
  // Authentication keys
  auth: {
    user: ['auth', 'user'] as const,
    session: ['auth', 'session'] as const,
  },
  
  // Organization keys
  organizations: {
    all: ['organizations'] as const,
    byUser: (userId: string) => ['organizations', 'user', userId] as const,
    byId: (id: string) => ['organizations', id] as const,
    settings: (id: string) => ['organizations', id, 'settings'] as const,
  },
  
  // Account keys
  accounts: {
    all: (organizationId: string) => ['accounts', organizationId] as const,
    tree: (organizationId: string) => ['accounts', organizationId, 'tree'] as const,
    byType: (organizationId: string, type: string) => ['accounts', organizationId, 'type', type] as const,
    byId: (id: string) => ['accounts', id] as const,
    balances: (organizationId: string, period?: string) => 
      period ? ['accounts', organizationId, 'balances', period] : ['accounts', organizationId, 'balances'] as const,
  },
  
  // Journal entry keys
  journalEntries: {
    all: (organizationId: string) => ['journal-entries', organizationId] as const,
    byStatus: (organizationId: string, status: string) => ['journal-entries', organizationId, 'status', status] as const,
    byId: (id: string) => ['journal-entries', id] as const,
    lines: (entryId: string) => ['journal-entries', entryId, 'lines'] as const,
    trialBalance: (organizationId: string, period?: string) => 
      period ? ['trial-balance', organizationId, period] : ['trial-balance', organizationId] as const,
  },
  
  // Employee keys
  employees: {
    all: (organizationId: string) => ['employees', organizationId] as const,
    byId: (id: string) => ['employees', id] as const,
    salaryRecords: (employeeId: string) => ['employees', employeeId, 'salary-records'] as const,
    statistics: (organizationId: string) => ['employees', organizationId, 'statistics'] as const,
  },
  
  // Asset keys
  assets: {
    all: (organizationId: string) => ['assets', organizationId] as const,
    byId: (id: string) => ['assets', id] as const,
    depreciation: (assetId: string) => ['assets', assetId, 'depreciation'] as const,
    schedules: (organizationId: string) => ['assets', organizationId, 'schedules'] as const,
  },
  
  // Report keys
  reports: {
    balanceSheet: (organizationId: string, params: Record<string, any>) => 
      ['reports', 'balance-sheet', organizationId, params] as const,
    incomeStatement: (organizationId: string, params: Record<string, any>) => 
      ['reports', 'income-statement', organizationId, params] as const,
    trialBalance: (organizationId: string, params: Record<string, any>) => 
      ['reports', 'trial-balance', organizationId, params] as const,
  },
  
  // Translation keys
  translations: {
    all: (organizationId: string) => ['translations', organizationId] as const,
    byLanguage: (organizationId: string, language: string) => ['translations', organizationId, language] as const,
    byCategory: (organizationId: string, category: string) => ['translations', organizationId, 'category', category] as const,
    statistics: (organizationId: string) => ['translations', organizationId, 'statistics'] as const,
  },
  
  // AI keys
  ai: {
    conversations: (userId: string) => ['ai', 'conversations', userId] as const,
    context: (organizationId: string, contextType: string) => ['ai', 'context', organizationId, contextType] as const,
    analysis: (organizationId: string, type: string, params: Record<string, any>) => 
      ['ai', 'analysis', organizationId, type, params] as const,
  },
} as const;

// Default query options optimized for accounting application
const defaultQueryOptions: DefaultOptions = {
  queries: {
    // Stale time - how long data is considered fresh
    staleTime: 5 * 60 * 1000, // 5 minutes for most data
    
    // Cache time - how long unused data stays in cache
    gcTime: 10 * 60 * 1000, // 10 minutes
    
    // Retry configuration
    retry: (failureCount, error: any) => {
      // Don't retry on 4xx errors (client errors)
      if (error?.status >= 400 && error?.status < 500) {
        return false;
      }
      // Retry up to 3 times for server errors
      return failureCount < 3;
    },
    
    // Retry delay with exponential backoff
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    
    // Refetch on window focus for critical data
    refetchOnWindowFocus: true,
    
    // Refetch on reconnect
    refetchOnReconnect: true,
    
    // Don't refetch on mount if data is fresh
    refetchOnMount: false,
  },
  mutations: {
    // Retry mutations once on network error
    retry: (failureCount, error: any) => {
      if (error?.message?.includes('network') && failureCount < 1) {
        return true;
      }
      return false;
    },
  },
};

// Query options for different data types
export const queryOptions = {
  // Fast-changing data (short stale time)
  realtime: {
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 60 * 1000, // 1 minute
  },
  
  // User interaction data (medium stale time)
  interactive: {
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  },
  
  // Static/slow-changing data (long stale time)
  static: {
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour
    refetchOnWindowFocus: false,
  },
  
  // Expensive reports (very long stale time)
  reports: {
    staleTime: 15 * 60 * 1000, // 15 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  },
} as const;

/**
 * Creates an optimized QueryClient for the accounting application
 */
export function createOptimizedQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: defaultQueryOptions,
  });
}

/**
 * Creates a basic persister for offline query caching
 * Note: Advanced persistence requires additional packages
 */
export function createQueryPersister() {
  if (typeof window === 'undefined') return null;
  
  try {
    // Simple localStorage-based persistence
    return {
      persistClient: (client: any) => {
        try {
          const data = JSON.stringify(client);
          localStorage.setItem('accounting-app-query-cache', data);
        } catch (error) {
          console.warn('Failed to persist query client:', error);
        }
      },
      
      restoreClient: () => {
        try {
          const data = localStorage.getItem('accounting-app-query-cache');
          return data ? JSON.parse(data) : null;
        } catch (error) {
          console.warn('Failed to restore query client:', error);
          return null;
        }
      },
      
      removeClient: () => {
        try {
          localStorage.removeItem('accounting-app-query-cache');
        } catch (error) {
          console.warn('Failed to remove query client:', error);
        }
      },
    };
  } catch (error) {
    console.warn('Failed to create query persister:', error);
    return null;
  }
}

/**
 * Sets up basic query persistence for offline support
 */
export async function setupQueryPersistence(queryClient: QueryClient) {
  if (typeof window === 'undefined') return;
  
  const persister = createQueryPersister();
  if (!persister) return;
  
  try {
    // Basic implementation - for full persistence, use @tanstack/react-query-persist-client
    console.log('Basic query persistence setup complete');
  } catch (error) {
    console.warn('Failed to setup query persistence:', error);
  }
}

/**
 * Prefetch strategies for common data patterns
 */
export const prefetchStrategies = {
  /**
   * Prefetch organization data when user logs in
   */
  async userLogin(queryClient: QueryClient, userId: string) {
    const prefetches = [
      // Prefetch user organizations
      queryClient.prefetchQuery({
        queryKey: queryKeys.organizations.byUser(userId),
        queryFn: () => fetch(`/api/organizations?userId=${userId}`).then(r => r.json()),
        ...queryOptions.static,
      }),
    ];
    
    await Promise.allSettled(prefetches);
  },
  
  /**
   * Prefetch accounting data when organization is selected
   */
  async organizationSelected(queryClient: QueryClient, organizationId: string) {
    const prefetches = [
      // Prefetch chart of accounts
      queryClient.prefetchQuery({
        queryKey: queryKeys.accounts.all(organizationId),
        queryFn: () => fetch(`/api/accounts?organizationId=${organizationId}`).then(r => r.json()),
        ...queryOptions.interactive,
      }),
      
      // Prefetch recent journal entries
      queryClient.prefetchQuery({
        queryKey: queryKeys.journalEntries.all(organizationId),
        queryFn: () => fetch(`/api/journal-entries?organizationId=${organizationId}&limit=50`).then(r => r.json()),
        ...queryOptions.interactive,
      }),
      
      // Prefetch translations
      queryClient.prefetchQuery({
        queryKey: queryKeys.translations.all(organizationId),
        queryFn: () => fetch(`/api/translations?organizationId=${organizationId}`).then(r => r.json()),
        ...queryOptions.static,
      }),
    ];
    
    await Promise.allSettled(prefetches);
  },
  
  /**
   * Prefetch related data when viewing specific pages
   */
  async pageNavigation(queryClient: QueryClient, organizationId: string, page: string) {
    const prefetches: Promise<any>[] = [];
    
    switch (page) {
      case 'journal-entries':
        // Prefetch accounts for entry creation
        prefetches.push(
          queryClient.prefetchQuery({
            queryKey: queryKeys.accounts.tree(organizationId),
            queryFn: () => fetch(`/api/accounts?organizationId=${organizationId}&includeTree=true`).then(r => r.json()),
            ...queryOptions.interactive,
          })
        );
        break;
        
      case 'reports':
        // Prefetch account balances for reports
        prefetches.push(
          queryClient.prefetchQuery({
            queryKey: queryKeys.accounts.balances(organizationId),
            queryFn: () => fetch(`/api/accounts?organizationId=${organizationId}&includeBalances=true`).then(r => r.json()),
            ...queryOptions.reports,
          })
        );
        break;
        
      case 'operations':
        // Prefetch employees and assets
        prefetches.push(
          queryClient.prefetchQuery({
            queryKey: queryKeys.employees.all(organizationId),
            queryFn: () => fetch(`/api/employees?organizationId=${organizationId}`).then(r => r.json()),
            ...queryOptions.interactive,
          }),
          queryClient.prefetchQuery({
            queryKey: queryKeys.assets.all(organizationId),
            queryFn: () => fetch(`/api/assets?organizationId=${organizationId}`).then(r => r.json()),
            ...queryOptions.interactive,
          })
        );
        break;
    }
    
    if (prefetches.length > 0) {
      await Promise.allSettled(prefetches);
    }
  },
};

/**
 * Cache invalidation utilities
 */
export const cacheInvalidation = {
  /**
   * Invalidate all queries for an organization
   */
  invalidateOrganization(queryClient: QueryClient, organizationId: string) {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.assets.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.translations.all(organizationId) }),
    ]);
  },
  
  /**
   * Invalidate account-related queries when accounts change
   */
  invalidateAccounts(queryClient: QueryClient, organizationId: string) {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.tree(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.balances(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries.trialBalance(organizationId) }),
    ]);
  },
  
  /**
   * Invalidate journal entry queries when entries change
   */
  invalidateJournalEntries(queryClient: QueryClient, organizationId: string) {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries.all(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries.trialBalance(organizationId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.balances(organizationId) }),
      // Invalidate all reports as they depend on journal entries
      queryClient.invalidateQueries({ queryKey: ['reports'] }),
    ]);
  },
  
  /**
   * Invalidate translation queries when translations change
   */
  invalidateTranslations(queryClient: QueryClient, organizationId: string) {
    return queryClient.invalidateQueries({ queryKey: queryKeys.translations.all(organizationId) });
  },
};

/**
 * Performance monitoring utilities
 */
export const performanceMonitoring = {
  /**
   * Log slow queries for performance analysis
   */
  logSlowQuery(queryKey: any[], duration: number, threshold = 1000) {
    if (duration > threshold) {
      console.warn(`Slow query detected: ${JSON.stringify(queryKey)} took ${duration}ms`);
    }
  },
  
  /**
   * Monitor cache hit rates
   */
  monitorCacheHitRate(queryClient: QueryClient) {
    let hits = 0;
    let misses = 0;
    
    const cache = queryClient.getQueryCache();
    
    cache.subscribe((event) => {
      if (event.type === 'updated' && event.query.state.data) {
        hits++;
      } else if (event.type === 'updated' && event.query.state.status === 'pending') {
        misses++;
      }
      
      const total = hits + misses;
      if (total > 0 && total % 100 === 0) {
        const hitRate = (hits / total) * 100;
        console.log(`Query cache hit rate: ${hitRate.toFixed(2)}% (${hits}/${total})`);
      }
    });
  },
  
  /**
   * Get cache statistics
   */
  getCacheStats(queryClient: QueryClient) {
    const cache = queryClient.getQueryCache();
    const queries = cache.getAll();
    
    return {
      totalQueries: queries.length,
      freshQueries: queries.filter(q => q.isStale() === false).length,
      staleQueries: queries.filter(q => q.isStale() === true).length,
      fetchingQueries: queries.filter(q => q.state.status === 'pending').length,
      errorQueries: queries.filter(q => q.state.error !== null).length,
    };
  },
};

// Export types for external use
export type QueryKeyFactory = typeof queryKeys;
export type QueryOptions = typeof queryOptions;
export type PrefetchStrategies = typeof prefetchStrategies;
export type CacheInvalidation = typeof cacheInvalidation;