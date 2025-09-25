/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity, reliability]
 * @standards: [component-documentation, accessibility]
 * @last-updated: 2025-01-24
 */

'use client';

import React from 'react';
import { ExternalLink, Eye, EyeOff, Figma, AlertCircle, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useFigmaTemplateDev } from '@/lib/hooks/useFigmaTemplate';
import { ModuleName } from '@/lib/types/figma-template';
import { cn } from '@/lib/utils';

// ===== Component Props =====

export interface FigmaTemplateLinkProps {
  /** Module name for the template */
  module: ModuleName;
  /** Function name for the template */
  functionName: string;
  /** Custom className for styling */
  className?: string | undefined;
  /** Whether to show the dev badge even in production */
  forceShow?: boolean;
  /** Position of the dev overlay */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Size variant for the dev badge */
  size?: 'sm' | 'md' | 'lg';
  /** Whether to show detailed status information */
  showStatus?: boolean;
}

// ===== Component Variants =====

const positionVariants = {
  'top-left': 'top-2 left-2',
  'top-right': 'top-2 right-2',
  'bottom-left': 'bottom-2 left-2',
  'bottom-right': 'bottom-2 right-2',
};

const sizeVariants = {
  sm: 'h-6 px-2 text-xs',
  md: 'h-8 px-3 text-sm',
  lg: 'h-10 px-4 text-base',
};

// ===== Main Component =====

/**
 * Development component that provides Figma template access and status information.
 * Only renders in development mode unless forceShow is true.
 * 
 * Features:
 * - Shows template status (active, placeholder, error)
 * - Provides direct link to Figma template
 * - Displays template metadata in tooltip
 * - Unobtrusive overlay positioning
 * - Accessibility compliant
 */
export function FigmaTemplateLink({
  module,
  functionName,
  className,
  forceShow = false,
  position = 'top-right',
  size = 'sm',
  showStatus = true,
}: FigmaTemplateLinkProps) {
  const { isEnabled, template, status, isLoading, hasError } = useFigmaTemplateDev(module, functionName);

  // Don't render in production unless forced
  if (!isEnabled && !forceShow) {
    return null;
  }

  // Don't render if loading and no cached data
  if (isLoading && !template) {
    return null;
  }

  const isPlaceholder = template?.figma_url?.includes('placeholder-url') ?? true;
  const isActive = template?.is_active ?? false;
  const hasValidUrl = status?.url_accessible ?? false;

  const getStatusColor = () => {
    if (hasError) return 'destructive';
    if (!isActive) return 'secondary';
    if (isPlaceholder) return 'outline';
    if (hasValidUrl) return 'default';
    return 'secondary';
  };

  const getStatusIcon = () => {
    if (hasError) return <AlertCircle className="h-3 w-3" />;
    if (!isActive) return <EyeOff className="h-3 w-3" />;
    if (isPlaceholder) return <Eye className="h-3 w-3" />;
    if (hasValidUrl) return <CheckCircle className="h-3 w-3" />;
    return <Figma className="h-3 w-3" />;
  };

  const getStatusText = () => {
    if (hasError) return 'Error';
    if (!isActive) return 'Inactive';
    if (isPlaceholder) return 'Placeholder';
    if (hasValidUrl) return 'Active';
    return 'Unknown';
  };

  const handleClick = () => {
    if (template?.figma_url && !isPlaceholder) {
      window.open(template.figma_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div 
      className={cn(
        'fixed z-50 flex items-center gap-1',
        positionVariants[position],
        className
      )}
    >
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClick}
              disabled={isPlaceholder || hasError || !template?.figma_url}
              className={cn(
                'flex items-center gap-1 bg-background/80 backdrop-blur-sm border-border/50',
                sizeVariants[size],
                isPlaceholder && 'cursor-default opacity-60'
              )}
            >
              <Figma className="h-3 w-3" />
              <span className="hidden md:inline">Figma</span>
              {template?.figma_url && !isPlaceholder && (
                <ExternalLink className="h-2 w-2" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-sm">
            <div className="space-y-2">
              <div className="font-medium">
                {template?.template_name || `${module}/${functionName}`}
              </div>
              {template?.description && (
                <div className="text-xs text-muted-foreground">
                  {template.description}
                </div>
              )}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Module:</span>
                <Badge variant="outline" className="text-xs">
                  {module}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Function:</span>
                <code className="px-1 py-0.5 bg-muted rounded text-xs">
                  {functionName}
                </code>
              </div>
              {showStatus && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Status:</span>
                  <Badge variant={getStatusColor()} className="text-xs">
                    {getStatusIcon()}
                    {getStatusText()}
                  </Badge>
                </div>
              )}
              {isPlaceholder && (
                <div className="text-xs text-amber-600 dark:text-amber-400">
                  ⚠ Placeholder URL - Real Figma link needed
                </div>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

// ===== Compact Variant =====

/**
 * Compact variant that only shows an icon with minimal tooltip
 */
function FigmaTemplateLinkCompact({
  module,
  functionName,
  className,
  position = 'top-right',
}: Omit<FigmaTemplateLinkProps, 'size' | 'showStatus'>) {
  return (
    <FigmaTemplateLink
      module={module}
      functionName={functionName}
      className={className}
      position={position}
      size="sm"
      showStatus={false}
    />
  );
}

// ===== Inline Variant =====

/**
 * Inline variant for embedding within content
 */
function FigmaTemplateLinkInline({
  module,
  functionName,
  className,
}: Omit<FigmaTemplateLinkProps, 'position' | 'size'>) {
  const { isEnabled, template, hasError } = useFigmaTemplateDev(module, functionName);

  if (!isEnabled) {
    return null;
  }

  const isPlaceholder = template?.figma_url?.includes('placeholder-url') ?? true;

  const handleClick = () => {
    if (template?.figma_url && !isPlaceholder) {
      window.open(template.figma_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClick}
            disabled={isPlaceholder || hasError || !template?.figma_url}
            className={cn(
              'inline-flex items-center gap-1 h-auto p-1 text-xs text-muted-foreground hover:text-foreground',
              className
            )}
          >
            <Figma className="h-3 w-3" />
            <span>Design</span>
            {template?.figma_url && !isPlaceholder && (
              <ExternalLink className="h-2 w-2" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-xs">
            {isPlaceholder ? 'Design placeholder' : 'View in Figma'}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ===== Status Badge Component =====

/**
 * Standalone status badge for showing template status
 */
function FigmaTemplateStatus({
  module,
  functionName,
  className,
}: {
  module: ModuleName;
  functionName: string;
  className?: string;
}) {
  const { isEnabled, template, status, hasError } = useFigmaTemplateDev(module, functionName);

  if (!isEnabled || (!template && !hasError)) {
    return null;
  }

  const isPlaceholder = template?.figma_url?.includes('placeholder-url') ?? true;
  const isActive = template?.is_active ?? false;
  const hasValidUrl = status?.url_accessible ?? false;

  const getStatusColor = () => {
    if (hasError) return 'destructive';
    if (!isActive) return 'secondary';
    if (isPlaceholder) return 'outline';
    if (hasValidUrl) return 'default';
    return 'secondary';
  };

  const getStatusText = () => {
    if (hasError) return 'Error';
    if (!isActive) return 'Inactive';
    if (isPlaceholder) return 'Placeholder';
    if (hasValidUrl) return 'Active';
    return 'Unknown';
  };

  return (
    <Badge variant={getStatusColor()} className={cn('text-xs', className)}>
      {getStatusText()}
    </Badge>
  );
}

// ===== Export all variants =====

export {
  FigmaTemplateLink as default,
  FigmaTemplateLinkCompact,
  FigmaTemplateLinkInline,
  FigmaTemplateStatus,
};