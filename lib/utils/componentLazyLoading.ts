/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling, <500ms response time]
 * @last-updated: 2024-12-20
 */

'use client';

import { lazy, Suspense, ComponentType, ReactNode, createElement } from 'react';
import { Loader2 } from 'lucide-react';

// Loading component for lazy-loaded modules
function ModuleLoader() {
  return createElement('div', 
    { className: "flex items-center justify-center min-h-[200px]" },
    createElement('div',
      { className: "flex items-center space-x-2" },
      createElement(Loader2, { className: "h-6 w-6 animate-spin" }),
      createElement('span', 
        { className: "text-sm text-muted-foreground" },
        'Loading module...'
      )
    )
  );
}

// Error boundary for lazy-loaded components
function LazyErrorBoundary({ 
  children, 
  fallback 
}: { 
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return createElement(
    Suspense,
    { fallback: fallback || createElement(ModuleLoader) },
    children
  );
}

/**
 * Higher-order component for lazy loading with error boundaries
 */
export function withLazyLoading<P extends object>(
  importFn: () => Promise<{ default: ComponentType<P> }>,
  fallback?: ReactNode
) {
  const LazyComponent = lazy(importFn);
  
  return function LazyLoadedComponent(props: P) {
    return createElement(
      LazyErrorBoundary,
      { 
        fallback,
        children: createElement(LazyComponent, props)
      }
    );
  };
}

/**
 * Lazy-loaded components for different modules
 */

// Form Components
export const AccountForm = withLazyLoading(
  () => import('@/components/forms/account-form')
);

export const JournalEntryForm = withLazyLoading(
  () => import('@/components/forms/journal-entry-form')
);

export const EmployeeForm = withLazyLoading(
  () => import('@/components/forms/employee-form')
);

export const AssetForm = withLazyLoading(
  () => import('@/components/forms/asset-form')
);

// Import Components
export const AccountImport = withLazyLoading(
  () => import('@/components/import/account-import')
);

/**
 * Route-based code splitting utilities
 */
export const routeModules = {
  // Form components
  'forms/account': () => import('@/components/forms/account-form'),
  'forms/journal-entry': () => import('@/components/forms/journal-entry-form'),
  'forms/employee': () => import('@/components/forms/employee-form'),
  'forms/asset': () => import('@/components/forms/asset-form'),
  
  // Import components
  'import/account': () => import('@/components/import/account-import'),
} as const;

/**
 * Preload utilities for performance optimization
 */
export const preloadUtils = {
  /**
   * Preload a route module
   */
  preloadRoute(route: keyof typeof routeModules) {
    if (typeof window !== 'undefined') {
      routeModules[route]().catch(error => {
        console.warn(`Failed to preload route ${route}:`, error);
      });
    }
  },
  
  /**
   * Preload multiple routes
   */
  preloadRoutes(routes: Array<keyof typeof routeModules>) {
    routes.forEach(route => this.preloadRoute(route));
  },
  
  /**
   * Preload based on user navigation patterns
   */
  preloadBasedOnContext(currentRoute: string) {
    const preloadMap: Record<string, Array<keyof typeof routeModules>> = {
      'accounts': ['forms/account', 'forms/journal-entry'],
      'journal-entries': ['forms/account', 'forms/journal-entry'],
      'employees': ['forms/employee'],
      'assets': ['forms/asset'],
      'onboarding': ['import/account'],
    };
    
    const routesToPreload = preloadMap[currentRoute];
    if (routesToPreload) {
      this.preloadRoutes(routesToPreload);
    }
  },
  
  /**
   * Preload forms based on page context
   */
  preloadForms(pageContext: string) {
    if (typeof window !== 'undefined') {
      switch (pageContext) {
        case 'accounts':
          import('@/components/forms/account-form').catch(console.warn);
          break;
        case 'journal-entries':
          import('@/components/forms/journal-entry-form').catch(console.warn);
          import('@/components/forms/account-form').catch(console.warn);
          break;
        case 'employees':
          import('@/components/forms/employee-form').catch(console.warn);
          break;
        case 'assets':
          import('@/components/forms/asset-form').catch(console.warn);
          break;
        case 'onboarding':
          import('@/components/import/account-import').catch(console.warn);
          break;
      }
    }
  },
};

/**
 * Bundle splitting configuration
 */
export const bundleConfig = {
  // Critical modules that should be in the main bundle
  critical: [
    'react',
    'react-dom',
    'next',
    '@tanstack/react-query',
  ],
  
  // Vendor modules that can be split
  vendor: [
    'lucide-react',
    '@radix-ui/react-dialog',
    '@radix-ui/react-select',
    '@radix-ui/react-form',
  ],
  
  // Feature-based chunks
  chunks: {
    forms: [
      'components/forms/account-form',
      'components/forms/journal-entry-form',
      'components/forms/employee-form',
      'components/forms/asset-form',
    ],
    import: [
      'components/import',
    ],
    ai: [
      'components/layout/ai-panel',
    ],
    translations: [
      'lib/hooks/useTranslation',
      'lib/utils/translationUtils',
    ],
  },
};

/**
 * Performance monitoring for lazy loading
 */
export const lazyLoadingMetrics = {
  loadTimes: new Map<string, number>(),
  
  /**
   * Record component load time
   */
  recordLoadTime(componentName: string, startTime: number) {
    const endTime = performance.now();
    const loadTime = endTime - startTime;
    this.loadTimes.set(componentName, loadTime);
    
    if (loadTime > 1000) {
      console.warn(`Slow component load: ${componentName} took ${loadTime.toFixed(2)}ms`);
    }
  },
  
  /**
   * Get load time statistics
   */
  getStats() {
    const times = Array.from(this.loadTimes.values());
    if (times.length === 0) return null;
    
    const sorted = times.sort((a, b) => a - b);
    const avg = times.reduce((sum, time) => sum + time, 0) / times.length;
    const median = sorted[Math.floor(sorted.length / 2)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    
    return {
      count: times.length,
      average: avg,
      median,
      p95,
      min: sorted[0],
      max: sorted[sorted.length - 1],
    };
  },
  
  /**
   * Clear metrics
   */
  clear() {
    this.loadTimes.clear();
  },
};

/**
 * Dynamic import helper with error handling
 */
export async function dynamicImport<T>(
  importFn: () => Promise<T>,
  componentName: string,
  timeout = 10000
): Promise<T> {
  const startTime = performance.now();
  
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`Import timeout: ${componentName}`)), timeout);
    });
    
    const module = await Promise.race([importFn(), timeoutPromise]);
    
    lazyLoadingMetrics.recordLoadTime(componentName, startTime);
    
    return module;
  } catch (error) {
    console.error(`Failed to import ${componentName}:`, error);
    throw error;
  }
}

// Export types for external use
export type RouteModules = typeof routeModules;
export type PreloadUtils = typeof preloadUtils;
export type BundleConfig = typeof bundleConfig;