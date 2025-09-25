/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Security & Access Control, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import React from 'react';
import DashboardLayout from '@/components/layout/dashboard-layout';

interface SettingsLayoutProps {
  children: React.ReactNode;
}

/**
 * Settings route group layout component
 * Provides navigation for system administration and configuration
 */
export default function Layout({ children }: SettingsLayoutProps) {
  return (
    <DashboardLayout>
      <div className="flex flex-col space-y-6">
        {/* Settings-specific navigation bar */}
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
          <nav className="flex space-x-6">
            <a 
              href="/users" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              User Management
            </a>
            <a 
              href="/periods" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Reporting Periods
            </a>
            <a 
              href="/currencies" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Currency Settings
            </a>
          </nav>
        </div>
        
        {/* Page content */}
        <div className="flex-1">
          {children}
        </div>
      </div>
    </DashboardLayout>
  );
}

export const metadata = {
  title: 'Settings | Accounting System',
  description: 'System administration and configuration settings',
};