/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling, <500ms response time]
 * @last-updated: 2024-12-20
 */

'use client';

import { QueryClient, UseQueryResult, UseInfiniteQueryResult } from '@tanstack/react-query';

/**
 * Advanced caching strategies for the accounting application
 */

export interface CacheConfig {
  staleTime: number;
  gcTime: number; // formerly cacheTime
  retryDelay: number;
  maxRetries: number;
  refetchOnWindowFocus: boolean;
  refetchOnMount: boolean;
  refetchOnReconnect: boolean;
}

/**
 * Cache configurations for different data types
 */
export const cacheConfigs = {
  // Static/rarely changing data
  static: {
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
    gcTime: 48 * 60 * 60 * 1000, // 48 hours
    retryDelay: 5000,
    maxRetries: 1,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  } as CacheConfig,

  // Master data (accounts, employees, etc.)
  masterData: {
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
    retryDelay: 3000,
    maxRetries: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always' as const,
    refetchOnReconnect: true,
  },

  // Transactional data (journal entries, transactions)
  transactional: {
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retryDelay: 1000,
    maxRetries: 3,
    refetchOnWindowFocus: true,
    refetchOnMount: 'always' as const,
    refetchOnReconnect: true,
  },

  // Reports and aggregated data
  reports: {
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retryDelay: 2000,
    maxRetries: 2,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: true,
  },

  // Real-time data
  realTime: {
    staleTime: 0, // Always stale
    gcTime: 5 * 60 * 1000, // 5 minutes
    retryDelay: 500,
    maxRetries: 5,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchOnReconnect: true,
  },
} as const;

/**
 * Cache invalidation utilities
 */
export class CacheInvalidator {
  constructor(private queryClient: QueryClient) {}

  /**
   * Invalidate all queries for a specific organization
   */
  invalidateOrganization(organizationId: string) {
    return this.queryClient.invalidateQueries({
      predicate: (query) => {
        const queryKey = query.queryKey;
        return Array.isArray(queryKey) && queryKey.includes(organizationId);
      },
    });
  }

  /**
   * Invalidate account-related queries
   */
  invalidateAccounts(organizationId: string, accountId?: string) {
    const baseKey = ['accounts', organizationId];
    const keys = accountId ? [baseKey, [...baseKey, accountId]] : [baseKey];
    
    return Promise.all(
      keys.map(key => this.queryClient.invalidateQueries({ queryKey: key }))
    );
  }

  /**
   * Invalidate journal entry related queries
   */
  invalidateJournalEntries(organizationId: string, entryId?: string) {
    const baseKey = ['journal-entries', organizationId];
    const keys = [
      baseKey,
      ['trial-balance', organizationId],
      ['reports', organizationId], // Invalidate all reports
    ];
    
    if (entryId) {
      keys.push([...baseKey, entryId]);
    }
    
    return Promise.all(
      keys.map(key => this.queryClient.invalidateQueries({ queryKey: key }))
    );
  }

  /**
   * Invalidate employee-related queries
   */
  invalidateEmployees(organizationId: string, employeeId?: string) {
    const baseKey = ['employees', organizationId];
    const keys = [
      baseKey,
      ['salaries', organizationId],
    ];
    
    if (employeeId) {
      keys.push([...baseKey, employeeId]);
    }
    
    return Promise.all(
      keys.map(key => this.queryClient.invalidateQueries({ queryKey: key }))
    );
  }

  /**
   * Invalidate all report queries
   */
  invalidateReports(organizationId: string) {
    return this.queryClient.invalidateQueries({
      queryKey: ['reports', organizationId]
    });
  }

  /**
   * Smart invalidation based on mutation type
   */
  smartInvalidate(mutationType: string, organizationId: string, entityId?: string) {
    switch (mutationType) {
      case 'account':
        return this.invalidateAccounts(organizationId, entityId);
      case 'journal-entry':
        return this.invalidateJournalEntries(organizationId, entityId);
      case 'employee':
        return this.invalidateEmployees(organizationId, entityId);
      default:
        return this.invalidateOrganization(organizationId);
    }
  }
}

/**
 * Optimistic update utilities
 */
export class OptimisticUpdater {
  constructor(private queryClient: QueryClient) {}

  /**
   * Optimistically update a single entity
   */
  updateEntity<T>(queryKey: unknown[], updater: (old: T | undefined) => T) {
    this.queryClient.setQueryData(queryKey, updater);
  }

  /**
   * Optimistically add an entity to a list
   */
  addToList<T>(queryKey: unknown[], newItem: T, prepend = false) {
    this.queryClient.setQueryData(queryKey, (old: T[] | undefined) => {
      if (!old) return [newItem];
      return prepend ? [newItem, ...old] : [...old, newItem];
    });
  }

  /**
   * Optimistically update an entity in a list
   */
  updateInList<T extends { id: string }>(
    queryKey: unknown[], 
    entityId: string, 
    updater: (old: T) => T
  ) {
    this.queryClient.setQueryData(queryKey, (old: T[] | undefined) => {
      if (!old) return [];
      return old.map(item => item.id === entityId ? updater(item) : item);
    });
  }

  /**
   * Optimistically remove an entity from a list
   */
  removeFromList<T extends { id: string }>(queryKey: unknown[], entityId: string) {
    this.queryClient.setQueryData(queryKey, (old: T[] | undefined) => {
      if (!old) return [];
      return old.filter(item => item.id !== entityId);
    });
  }

  /**
   * Rollback optimistic update
   */
  rollback(queryKey: unknown[]) {
    this.queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Background sync utilities
 */
export class BackgroundSync {
  private syncInterval: NodeJS.Timeout | null = null;
  
  constructor(private queryClient: QueryClient) {}

  /**
   * Start background sync for critical data
   */
  startSync(organizationId: string, interval = 30000) { // 30 seconds
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(() => {
      this.syncCriticalData(organizationId);
    }, interval);
  }

  /**
   * Stop background sync
   */
  stopSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Sync critical data in background
   */
  private async syncCriticalData(organizationId: string) {
    const criticalQueries = [
      ['accounts', organizationId],
      ['journal-entries', organizationId, 'recent'],
      ['trial-balance', organizationId],
    ];

    // Refetch in background without updating UI if data hasn't changed
    await Promise.allSettled(
      criticalQueries.map(queryKey =>
        this.queryClient.refetchQueries({
          queryKey,
          type: 'active',
        })
      )
    );
  }
}

/**
 * Cache warming utilities
 */
export class CacheWarmer {
  constructor(private queryClient: QueryClient) {}

  /**
   * Warm up cache for a new user session
   */
  async warmUserSession(organizationId: string, userId: string) {
    const warmupQueries = [
      // Critical accounting data
      ['accounts', organizationId],
      ['currencies', organizationId],
      ['account-types', organizationId],
      
      // User-specific data
      ['user-preferences', userId],
      ['user-organizations', userId],
      
      // Recent activity
      ['journal-entries', organizationId, 'recent'],
      ['audit-logs', organizationId, 'recent'],
    ];

    await Promise.allSettled(
      warmupQueries.map(queryKey =>
        this.queryClient.prefetchQuery({
          queryKey,
          staleTime: cacheConfigs.masterData.staleTime,
        })
      )
    );
  }

  /**
   * Warm up cache for specific module
   */
  async warmModule(organizationId: string, module: string) {
    const moduleQueries: Record<string, unknown[][]> = {
      bookkeeping: [
        ['accounts', organizationId],
        ['journal-entries', organizationId],
        ['trial-balance', organizationId],
      ],
      operations: [
        ['employees', organizationId],
        ['assets', organizationId],
        ['depreciation-schedules', organizationId],
      ],
      reporting: [
        ['balance-sheet', organizationId],
        ['income-statement', organizationId],
        ['cash-flow', organizationId],
      ],
      settings: [
        ['currencies', organizationId],
        ['account-types', organizationId],
        ['reporting-periods', organizationId],
      ],
    };

    const queries = moduleQueries[module] || [];
    
    await Promise.allSettled(
      queries.map(queryKey =>
        this.queryClient.prefetchQuery({
          queryKey,
          staleTime: cacheConfigs.masterData.staleTime,
        })
      )
    );
  }
}

/**
 * Cache monitoring and metrics
 */
export class CacheMonitor {
  private metrics = {
    hits: 0,
    misses: 0,
    errors: 0,
    invalidations: 0,
  };

  constructor(private queryClient: QueryClient) {
    this.setupMonitoring();
  }

  /**
   * Setup cache monitoring
   */
  private setupMonitoring() {
    // Note: React Query v5 doesn't have global cache events
    // We'll monitor through query observers
    
    const cache = this.queryClient.getQueryCache();
    
    cache.subscribe((event) => {
      switch (event.type) {
        case 'added':
          this.metrics.misses++;
          break;
        case 'updated':
          if (event.query.state.status === 'success') {
            this.metrics.hits++;
          } else if (event.query.state.status === 'error') {
            this.metrics.errors++;
          }
          break;
        case 'removed':
          // Query was garbage collected
          break;
      }
    });
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const total = this.metrics.hits + this.metrics.misses;
    const hitRate = total > 0 ? (this.metrics.hits / total) * 100 : 0;
    
    return {
      ...this.metrics,
      hitRate: hitRate.toFixed(2) + '%',
      totalQueries: total,
      cacheSize: this.queryClient.getQueryCache().getAll().length,
    };
  }

  /**
   * Reset metrics
   */
  resetStats() {
    this.metrics = {
      hits: 0,
      misses: 0,
      errors: 0,
      invalidations: 0,
    };
  }

  /**
   * Record invalidation
   */
  recordInvalidation() {
    this.metrics.invalidations++;
  }
}

/**
 * Cache utilities for specific query types
 */
export const cacheUtils = {
  /**
   * Check if query result is stale
   */
  isStale<T>(queryResult: UseQueryResult<T> | UseInfiniteQueryResult<T>) {
    return queryResult.isStale || queryResult.status === 'error';
  },

  /**
   * Get cache entry age
   */
  getCacheAge(queryClient: QueryClient, queryKey: unknown[]): number {
    const query = queryClient.getQueryCache().find({ queryKey });
    if (!query || !query.state.dataUpdatedAt) return Infinity;
    
    return Date.now() - query.state.dataUpdatedAt;
  },

  /**
   * Check if cache entry exists
   */
  hasCache(queryClient: QueryClient, queryKey: unknown[]): boolean {
    const query = queryClient.getQueryCache().find({ queryKey });
    return query !== undefined && query.state.data !== undefined;
  },

  /**
   * Force refresh a query
   */
  forceRefresh(queryClient: QueryClient, queryKey: unknown[]) {
    return queryClient.refetchQueries({ 
      queryKey,
      type: 'active',
    });
  },
};

// Export singleton instances that can be reused
export function createCacheManagers(queryClient: QueryClient) {
  return {
    invalidator: new CacheInvalidator(queryClient),
    optimizer: new OptimisticUpdater(queryClient),
    backgroundSync: new BackgroundSync(queryClient),
    warmer: new CacheWarmer(queryClient),
    monitor: new CacheMonitor(queryClient),
  };
}

// Export types
export type CacheManagers = ReturnType<typeof createCacheManagers>;