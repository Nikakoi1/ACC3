/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, security-access-control]
 * @standards: [wcag-aa-accessibility, component-documentation]
 * @last-updated: 2024-12-20
 */

'use client';

import React from 'react';
import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { cn } from '@/utils';

export type Language = 'en' | 'ka';

export interface LanguageSwitcherProps {
  currentLanguage: Language;
  onLanguageChange: (language: Language) => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'ghost' | 'outline';
  showLabel?: boolean;
  className?: string;
}

const languageConfig = {
  en: {
    label: 'English',
    nativeLabel: 'English',
    flag: '🇺🇸',
    code: 'EN'
  },
  ka: {
    label: 'Georgian',
    nativeLabel: 'ქართული',
    flag: '🇬🇪',
    code: 'KA'
  }
} as const;

const sizeVariants = {
  sm: {
    trigger: 'h-8 px-2 text-xs',
    content: 'min-w-[140px]',
    item: 'h-8 px-2 text-xs'
  },
  md: {
    trigger: 'h-10 px-3 text-sm',
    content: 'min-w-[160px]',
    item: 'h-9 px-3 text-sm'
  },
  lg: {
    trigger: 'h-12 px-4 text-base',
    content: 'min-w-[180px]',
    item: 'h-10 px-4 text-base'
  }
} as const;

const variantStyles = {
  default: 'bg-white border border-gray-200 hover:bg-gray-50',
  ghost: 'hover:bg-gray-100 border-transparent',
  outline: 'border border-gray-300 bg-transparent hover:bg-gray-50'
} as const;

/**
 * Language Switcher Component
 * 
 * Provides a dropdown interface for switching between supported languages
 * with proper accessibility, keyboard navigation, and visual feedback.
 * 
 * Features:
 * - Georgian and English language support
 * - Accessible keyboard navigation
 * - Visual language indicators (flags and native names)
 * - Customizable size and styling variants
 * - Disabled state support
 * - Optional label display
 * 
 * @example
 * ```tsx
 * <LanguageSwitcher
 *   currentLanguage="en"
 *   onLanguageChange={(lang) => setLanguage(lang)}
 *   size="md"
 *   variant="outline"
 *   showLabel={true}
 * />
 * ```
 */
export function LanguageSwitcher({
  currentLanguage,
  onLanguageChange,
  disabled = false,
  size = 'md',
  variant = 'default',
  showLabel = false,
  className
}: LanguageSwitcherProps) {
  const sizeConfig = sizeVariants[size];
  const currentLang = languageConfig[currentLanguage];

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {showLabel && (
        <label className="text-sm font-medium text-gray-700 flex items-center gap-1">
          <Globe className="h-4 w-4" />
          Language
        </label>
      )}
      
      <Select.Root
        value={currentLanguage}
        onValueChange={(value: string) => onLanguageChange(value as Language)}
        disabled={disabled}
      >
        <Select.Trigger
          className={cn(
            'inline-flex items-center justify-between rounded-md',
            'font-medium transition-colors focus:outline-none',
            'focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
            'disabled:pointer-events-none disabled:opacity-50',
            sizeConfig.trigger,
            variantStyles[variant],
            className
          )}
          aria-label="Select language"
        >
          <Select.Value asChild>
            <div className="flex items-center gap-2">
              <span className="text-lg" role="img" aria-label={`${currentLang.label} flag`}>
                {currentLang.flag}
              </span>
              <span className="font-medium">
                {currentLang.code}
              </span>
            </div>
          </Select.Value>
          <Select.Icon asChild>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </Select.Icon>
        </Select.Trigger>

        <Select.Portal>
          <Select.Content
            className={cn(
              'relative z-50 overflow-hidden rounded-md border bg-white',
              'text-gray-900 shadow-md animate-in fade-in-0 zoom-in-95',
              'data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
              'data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2',
              'data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2',
              'data-[side=top]:slide-in-from-bottom-2',
              sizeConfig.content
            )}
            position="popper"
            sideOffset={4}
          >
            <Select.ScrollUpButton className="flex cursor-default items-center justify-center py-1">
              <ChevronDown className="h-4 w-4 rotate-180" />
            </Select.ScrollUpButton>
            
            <Select.Viewport className="p-1">
              {Object.entries(languageConfig).map(([code, config]) => (
                <Select.Item
                  key={code}
                  value={code}
                  className={cn(
                    'relative flex cursor-default select-none items-center',
                    'rounded-sm py-1.5 outline-none transition-colors',
                    'focus:bg-gray-100 focus:text-gray-900',
                    'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
                    sizeConfig.item
                  )}
                >
                  <Select.ItemText asChild>
                    <div className="flex items-center gap-3 w-full">
                      <span className="text-lg" role="img" aria-label={`${config.label} flag`}>
                        {config.flag}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {config.label}
                        </span>
                        <span className="text-xs text-gray-500">
                          {config.nativeLabel}
                        </span>
                      </div>
                    </div>
                  </Select.ItemText>
                  
                  <Select.ItemIndicator className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
                    <Check className="h-3 w-3" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            
            <Select.ScrollDownButton className="flex cursor-default items-center justify-center py-1">
              <ChevronDown className="h-4 w-4" />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

/**
 * Compact Language Switcher
 * 
 * A minimal version showing only flags/codes without dropdown labels.
 * Ideal for space-constrained areas like headers or toolbars.
 */
export function CompactLanguageSwitcher({
  currentLanguage,
  onLanguageChange,
  disabled = false,
  className
}: Omit<LanguageSwitcherProps, 'size' | 'variant' | 'showLabel'>) {
  return (
    <LanguageSwitcher
      currentLanguage={currentLanguage}
      onLanguageChange={onLanguageChange}
      disabled={disabled}
      size="sm"
      variant="ghost"
      showLabel={false}
      {...(className ? { className } : {})}
    />
  );
}

/**
 * Language Toggle Button
 * 
 * Simple two-state button for quick language switching.
 * Toggles between English and Georgian directly.
 */
export function LanguageToggle({
  currentLanguage,
  onLanguageChange,
  disabled = false,
  size = 'md',
  className
}: Omit<LanguageSwitcherProps, 'variant' | 'showLabel'>) {
  const toggleLanguage = () => {
    const newLanguage = currentLanguage === 'en' ? 'ka' : 'en';
    onLanguageChange(newLanguage);
  };

  const currentLang = languageConfig[currentLanguage];
  const sizeConfig = sizeVariants[size];

  return (
    <button
      onClick={toggleLanguage}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center rounded-md',
        'font-medium transition-colors focus:outline-none',
        'focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',
        'hover:bg-gray-100 border border-gray-200',
        sizeConfig.trigger,
        className
      )}
      aria-label={`Switch to ${currentLanguage === 'en' ? 'Georgian' : 'English'}`}
      title={`Current: ${currentLang.label}. Click to switch.`}
    >
      <span className="text-lg mr-1" role="img" aria-label={`${currentLang.label} flag`}>
        {currentLang.flag}
      </span>
      <span className="font-medium">
        {currentLang.code}
      </span>
    </button>
  );
}

// Export language configuration for external use
export { languageConfig };