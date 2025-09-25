/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, security-access-control]
 * @standards: [wcag-aa-accessibility, component-documentation]
 * @last-updated: 2025-09-23
 */

'use client';

import React from 'react';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { useLanguageSettings } from '@/lib/hooks/useLanguageSettings';

export default function LanguageSettingsPage() {
  const { currentLanguage, setLanguage } = useLanguageSettings();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Language</h1>
      <p className="text-sm text-gray-600">Select your preferred application language.</p>
      <div className="rounded-md border bg-white p-4 text-sm text-gray-700 flex items-center gap-3">
        <LanguageSwitcher currentLanguage={currentLanguage} onLanguageChange={setLanguage} />
      </div>
    </div>
  );
}
