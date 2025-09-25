/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity, reliability]
 * @standards: [component-documentation, type-safety]
 * @last-updated: 2025-01-24
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FigmaTemplateService } from '@/lib/services/figmaTemplateService';
import { 
  FigmaTemplate, 
  FigmaTemplateCollection, 
  FigmaTemplateQuery, 
  FigmaTemplateStatus,
  ModuleName 
} from '@/lib/types/figma-template';

// ===== Query Keys =====

export const figmaTemplateQueryKeys = {
  all: ['figma-templates'] as const,
  lists: () => [...figmaTemplateQueryKeys.all, 'list'] as const,
  list: (filters: Partial<FigmaTemplateQuery>) => [...figmaTemplateQueryKeys.lists(), filters] as const,
  details: () => [...figmaTemplateQueryKeys.all, 'detail'] as const,
  detail: (module: ModuleName, functionName: string) => [...figmaTemplateQueryKeys.details(), module, functionName] as const,
  status: (module: ModuleName, functionName: string) => [...figmaTemplateQueryKeys.detail(module, functionName), 'status'] as const,
  modules: () => [...figmaTemplateQueryKeys.all, 'modules'] as const,
  module: (module: ModuleName) => [...figmaTemplateQueryKeys.modules(), module] as const,
} as const;

// ===== Hook Options =====

interface UseFigmaTemplateOptions {
  enabled?: boolean;
  staleTime?: number;
  refetchOnWindowFocus?: boolean;
}

interface UseFigmaTemplatesOptions extends UseFigmaTemplateOptions {
  filters?: Partial<FigmaTemplateQuery>;
}

// ===== Template List Hook =====

/**
 * Hook for fetching a list of Figma templates with optional filtering
 */
export function useFigmaTemplates(options: UseFigmaTemplatesOptions = {}) {
  const { enabled = true, staleTime = 5 * 60 * 1000, refetchOnWindowFocus = false, filters = {} } = options;
  
  const service = new FigmaTemplateService();

  return useQuery({
    queryKey: figmaTemplateQueryKeys.list(filters),
    queryFn: async (): Promise<FigmaTemplateCollection> => {
      const result = await service.getTemplates(filters);
      
      if (result.error) {
        throw new Error(result.error.message);
      }
      
      return result.data!;
    },
    enabled,
    staleTime,
    refetchOnWindowFocus,
  });
}

// ===== Single Template Hook =====

/**
 * Hook for fetching a specific Figma template by module and function
 */
export function useFigmaTemplate(
  module: ModuleName,
  functionName: string,
  options: UseFigmaTemplateOptions = {}
) {
  const { enabled = true, staleTime = 5 * 60 * 1000, refetchOnWindowFocus = false } = options;
  
  const service = new FigmaTemplateService();

  return useQuery({
    queryKey: figmaTemplateQueryKeys.detail(module, functionName),
    queryFn: async (): Promise<FigmaTemplate> => {
      const result = await service.getTemplate(module, functionName);
      
      if (result.error) {
        throw new Error(result.error.message);
      }
      
      return result.data!;
    },
    enabled: enabled && !!module && !!functionName,
    staleTime,
    refetchOnWindowFocus,
  });
}

// ===== Template Status Hook =====

/**
 * Hook for checking Figma template status and URL accessibility
 */
export function useFigmaTemplateStatus(
  module: ModuleName,
  functionName: string,
  options: UseFigmaTemplateOptions = {}
) {
  const { enabled = true, staleTime = 10 * 60 * 1000, refetchOnWindowFocus = false } = options;
  
  const service = new FigmaTemplateService();

  return useQuery({
    queryKey: figmaTemplateQueryKeys.status(module, functionName),
    queryFn: async (): Promise<FigmaTemplateStatus> => {
      const result = await service.getTemplateStatus(module, functionName);
      
      if (result.error) {
        throw new Error(result.error.message);
      }
      
      return result.data!;
    },
    enabled: enabled && !!module && !!functionName,
    staleTime,
    refetchOnWindowFocus,
  });
}

// ===== Module Templates Hook =====

/**
 * Hook for fetching all templates for a specific module
 */
export function useFigmaTemplatesByModule(
  module: ModuleName,
  options: UseFigmaTemplateOptions = {}
) {
  const { enabled = true, staleTime = 5 * 60 * 1000, refetchOnWindowFocus = false } = options;
  
  const service = new FigmaTemplateService();

  return useQuery({
    queryKey: figmaTemplateQueryKeys.module(module),
    queryFn: async (): Promise<FigmaTemplate[]> => {
      const result = await service.getTemplatesByModule(module);
      
      if (result.error) {
        throw new Error(result.error.message);
      }
      
      return result.data || [];
    },
    enabled: enabled && !!module,
    staleTime,
    refetchOnWindowFocus,
  });
}

// ===== Search Hook =====

/**
 * Hook for searching Figma templates with debounced input
 */
export function useFigmaTemplateSearch(
  searchQuery: string,
  options: UseFigmaTemplateOptions = {}
) {
  const { enabled = true, staleTime = 2 * 60 * 1000, refetchOnWindowFocus = false } = options;
  
  const filters: Partial<FigmaTemplateQuery> = {
    search: searchQuery,
    limit: 20,
  };

  return useFigmaTemplates({
    filters,
    enabled: enabled && searchQuery.length >= 2,
    staleTime,
    refetchOnWindowFocus,
  });
}

// ===== Active Templates Hook =====

/**
 * Hook for fetching only active (non-placeholder) templates
 */
export function useActiveFigmaTemplates(options: UseFigmaTemplateOptions = {}) {
  const filters: Partial<FigmaTemplateQuery> = {
    is_active: true,
  };

  return useFigmaTemplates({
    filters,
    ...options,
  });
}

// ===== Utility Hook for Cache Management =====

/**
 * Hook providing utilities for managing Figma template cache
 */
export function useFigmaTemplateCache() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: figmaTemplateQueryKeys.all });
  };

  const invalidateTemplate = (module: ModuleName, functionName: string) => {
    queryClient.invalidateQueries({ 
      queryKey: figmaTemplateQueryKeys.detail(module, functionName) 
    });
  };

  const invalidateModule = (module: ModuleName) => {
    queryClient.invalidateQueries({ 
      queryKey: figmaTemplateQueryKeys.module(module) 
    });
  };

  const prefetchTemplate = async (module: ModuleName, functionName: string) => {
    const service = new FigmaTemplateService();
    
    await queryClient.prefetchQuery({
      queryKey: figmaTemplateQueryKeys.detail(module, functionName),
      queryFn: async () => {
        const result = await service.getTemplate(module, functionName);
        if (result.error) throw new Error(result.error.message);
        return result.data!;
      },
      staleTime: 5 * 60 * 1000,
    });
  };

  return {
    invalidateAll,
    invalidateTemplate,
    invalidateModule,
    prefetchTemplate,
  };
}

// ===== Development Helper Hook =====

/**
 * Hook for development mode that provides template information
 * Only active in development environment
 */
export function useFigmaTemplateDev(module: ModuleName, functionName: string) {
  const isDev = process.env.NODE_ENV === 'development';
  
  const templateQuery = useFigmaTemplate(module, functionName, { 
    enabled: isDev 
  });
  
  const statusQuery = useFigmaTemplateStatus(module, functionName, { 
    enabled: isDev 
  });

  return {
    isEnabled: isDev,
    template: templateQuery.data,
    status: statusQuery.data,
    isLoading: templateQuery.isLoading || statusQuery.isLoading,
    hasError: templateQuery.isError || statusQuery.isError,
    error: templateQuery.error || statusQuery.error,
  };
}