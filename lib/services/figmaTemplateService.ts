/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "security-access-control"]
 * @standards: ["comprehensive-error-handling", "query-optimization"]
 * @last-updated: 2025-09-22
 */

import { 
  FigmaTemplate, 
  FigmaTemplateCollection,
  FigmaTemplateQuery,
  FigmaTemplateStatus,
  FigmaTemplateError,
  CreateFigmaTemplate,
  UpdateFigmaTemplate,
  ModuleName,
  isPlaceholderUrl,
  figmaTemplateSchema,
  figmaTemplateCollectionSchema,
} from '@/lib/types/figma-template';
import { createBrowserClient } from '@supabase/ssr';

export class FigmaTemplateService {
  private supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // ===== Template Retrieval =====

  /**
   * Get all Figma templates with optional filtering
   */
  async getTemplates(queryInput: Partial<FigmaTemplateQuery> = {}): Promise<{
    data: FigmaTemplateCollection | null;
    error: FigmaTemplateError | null;
  }> {
    try {
      // Apply defaults to query parameters
      const query: FigmaTemplateQuery = {
        limit: 50,
        offset: 0,
        ...queryInput
      };

      let queryBuilder = this.supabase
        .from('figma_templates')
        .select('*', { count: 'exact' });

      // Apply filters
      if (query.module_name) {
        queryBuilder = queryBuilder.eq('module_name', query.module_name);
      }

      if (query.function_name) {
        // Normalize hyphenated function names to underscores to match DB seed
        const fn = query.function_name.replace(/-/g, '_');
        queryBuilder = queryBuilder.eq('function_name', fn);
      }

      if (query.is_active !== undefined) {
        queryBuilder = queryBuilder.eq('is_active', query.is_active);
      }

      if (query.search) {
        queryBuilder = queryBuilder.or(
          `template_name.ilike.%${query.search}%,description.ilike.%${query.search}%,module_name.ilike.%${query.search}%`
        );
      }

      // Apply pagination
      queryBuilder = queryBuilder
        .range(query.offset, query.offset + query.limit - 1)
        .order('module_name', { ascending: true })
        .order('function_name', { ascending: true });

      const { data, error, count } = await queryBuilder;

      if (error) {
        return {
          data: null,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Failed to fetch templates: ${error.message}`,
          }
        };
      }

      // Validate and transform data
      const validatedTemplates = (data || []).map((template: any) => {
        try {
          return figmaTemplateSchema.parse(template);
        } catch (validationError) {
          console.warn('Invalid template data:', template, validationError);
          return null;
        }
      }).filter((template): template is FigmaTemplate => template !== null);

      const collection: FigmaTemplateCollection = {
        templates: validatedTemplates,
        total_count: count || 0,
        has_more: (query.offset || 0) + validatedTemplates.length < (count || 0),
      };

      return {
        data: figmaTemplateCollectionSchema.parse(collection),
        error: null,
      };

    } catch (error) {
      return {
        data: null,
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }
      };
    }
  }

  /**
   * Get a specific template by module and function
   */
  async getTemplate(module: ModuleName, functionName: string): Promise<{
    data: FigmaTemplate | null;
    error: FigmaTemplateError | null;
  }> {
    try {
      const normalizedFunction = functionName.replace(/-/g, '_');

      const { data, error } = await this.supabase
        .from('figma_templates')
        .select('*')
        .eq('module_name', module)
        .eq('function_name', normalizedFunction)
        .eq('is_active', true)
        .maybeSingle();

      if (error) {
        return {
          data: null,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Template not found for ${module}/${functionName}`,
            module_name: module,
            function_name: functionName,
          }
        };
      }

      if (!data) {
        return {
          data: null,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Template not found for ${module}/${functionName}`,
            module_name: module,
            function_name: functionName,
          }
        };
      }

      const validatedTemplate = figmaTemplateSchema.parse(data);

      return {
        data: validatedTemplate,
        error: null,
      };

    } catch (error) {
      return {
        data: null,
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: `Failed to fetch template: ${error instanceof Error ? error.message : 'Unknown error'}`,
          module_name: module,
          function_name: functionName,
        }
      };
    }
  }

  /**
   * Get templates by module
   */
  async getTemplatesByModule(module: ModuleName): Promise<{
    data: FigmaTemplate[] | null;
    error: FigmaTemplateError | null;
  }> {
    const result = await this.getTemplates({ module_name: module, limit: 100 });
    
    if (result.error) {
      return { data: null, error: result.error };
    }

    return {
      data: result.data?.templates || [],
      error: null,
    };
  }

  // ===== Template Status Checking =====

  /**
   * Check template status and URL accessibility
   */
  async getTemplateStatus(module: ModuleName, functionName: string): Promise<{
    data: FigmaTemplateStatus | null;
    error: FigmaTemplateError | null;
  }> {
    const templateResult = await this.getTemplate(module, functionName);

    if (templateResult.error || !templateResult.data) {
      return {
        data: null,
        error: templateResult.error || {
          code: 'TEMPLATE_NOT_FOUND',
          message: 'Template not found',
          module_name: module,
          function_name: functionName,
        }
      };
    }

    const template = templateResult.data;
    const isPlaceholder = isPlaceholderUrl(template.figma_url);
    
    // For placeholder URLs, don't actually check accessibility
    const urlAccessible = !isPlaceholder ? await this.checkUrlAccessibility(template.figma_url) : false;

    const status: FigmaTemplateStatus = {
      template,
      status: !template.is_active ? 'inactive' : isPlaceholder ? 'placeholder' : 'active',
      is_placeholder: isPlaceholder,
      url_accessible: urlAccessible,
      last_checked: new Date().toISOString(),
    };

    return {
      data: status,
      error: null,
    };
  }

  /**
   * Check if a URL is accessible (basic check)
   */
  private async checkUrlAccessibility(url: string): Promise<boolean> {
    try {
      // In a real implementation, you might use a HEAD request
      // For now, we'll just validate the URL format
      const urlObj = new URL(url);
      return urlObj.protocol === 'https:' && urlObj.hostname.includes('figma.com');
    } catch {
      return false;
    }
  }

  // ===== Template Management (Admin Functions) =====

  /**
   * Create a new template
   */
  async createTemplate(template: CreateFigmaTemplate): Promise<{
    data: FigmaTemplate | null;
    error: FigmaTemplateError | null;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('figma_templates')
        .insert(template)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          return {
            data: null,
            error: {
              code: 'DUPLICATE_TEMPLATE',
              message: `Template already exists for ${template.module_name}/${template.function_name}`,
              module_name: template.module_name,
              function_name: template.function_name,
            }
          };
        }

        return {
          data: null,
          error: {
            code: 'ACCESS_DENIED',
            message: `Failed to create template: ${error.message}`,
          }
        };
      }

      const validatedTemplate = figmaTemplateSchema.parse(data);

      return {
        data: validatedTemplate,
        error: null,
      };

    } catch (error) {
      return {
        data: null,
        error: {
          code: 'ACCESS_DENIED',
          message: `Failed to create template: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }
      };
    }
  }

  /**
   * Update an existing template
   */
  async updateTemplate(
    id: string, 
    updates: UpdateFigmaTemplate
  ): Promise<{
    data: FigmaTemplate | null;
    error: FigmaTemplateError | null;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('figma_templates')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return {
          data: null,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Failed to update template: ${error.message}`,
            template_id: id,
          }
        };
      }

      const validatedTemplate = figmaTemplateSchema.parse(data);

      return {
        data: validatedTemplate,
        error: null,
      };

    } catch (error) {
      return {
        data: null,
        error: {
          code: 'ACCESS_DENIED',
          message: `Failed to update template: ${error instanceof Error ? error.message : 'Unknown error'}`,
          template_id: id,
        }
      };
    }
  }

  /**
   * Delete a template
   */
  async deleteTemplate(id: string): Promise<{
    success: boolean;
    error: FigmaTemplateError | null;
  }> {
    try {
      const { error } = await this.supabase
        .from('figma_templates')
        .delete()
        .eq('id', id);

      if (error) {
        return {
          success: false,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Failed to delete template: ${error.message}`,
            template_id: id,
          }
        };
      }

      return {
        success: true,
        error: null,
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'ACCESS_DENIED',
          message: `Failed to delete template: ${error instanceof Error ? error.message : 'Unknown error'}`,
          template_id: id,
        }
      };
    }
  }

  // ===== Utility Methods =====

  /**
   * Get all unique modules with template counts
   */
  async getModuleSummary(): Promise<{
    data: Array<{
      module: ModuleName;
      template_count: number;
      active_count: number;
      placeholder_count: number;
    }> | null;
    error: FigmaTemplateError | null;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('figma_templates')
        .select('module_name, is_active, figma_url');

      if (error) {
        return {
          data: null,
          error: {
            code: 'TEMPLATE_NOT_FOUND',
            message: `Failed to fetch module summary: ${error.message}`,
          }
        };
      }

      // Group by module and calculate counts
      const moduleMap = new Map<string, {
        template_count: number;
        active_count: number;
        placeholder_count: number;
      }>();

      data.forEach(template => {
        const module = template.module_name;
        const existing = moduleMap.get(module) || {
          template_count: 0,
          active_count: 0,
          placeholder_count: 0,
        };

        existing.template_count++;
        if (template.is_active) existing.active_count++;
        if (isPlaceholderUrl(template.figma_url)) existing.placeholder_count++;

        moduleMap.set(module, existing);
      });

      const summary = Array.from(moduleMap.entries()).map(([module, counts]) => ({
        module: module as ModuleName,
        ...counts,
      }));

      return {
        data: summary,
        error: null,
      };

    } catch (error) {
      return {
        data: null,
        error: {
          code: 'TEMPLATE_NOT_FOUND',
          message: `Failed to generate module summary: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }
      };
    }
  }

  /**
   * Search templates across all fields
   */
  async searchTemplates(searchTerm: string, limit = 20): Promise<{
    data: FigmaTemplate[] | null;
    error: FigmaTemplateError | null;
  }> {
    const result = await this.getTemplates({
      search: searchTerm,
      limit,
      is_active: true,
    });

    if (result.error) {
      return { data: null, error: result.error };
    }

    return {
      data: result.data?.templates || [],
      error: null,
    };
  }
}

// ===== Service Instance =====

export const figmaTemplateService = new FigmaTemplateService();