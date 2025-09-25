/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import React from 'react';
import DashboardLayout from '@/components/layout/dashboard-layout';

interface ReportingLayoutProps {
  children: React.ReactNode;
}

/**
 * Reporting route group layout component
 * Provides navigation for financial reporting and compliance functions
 */
export default function Layout({ children }: ReportingLayoutProps) {
  return (
    <DashboardLayout>
      <div className="flex flex-col space-y-6">
        {/* Reporting-specific navigation bar */}
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
          <nav className="flex space-x-6">
            <a 
              href="/balance-sheet" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Balance Sheet
            </a>
            <a 
              href="/income-statement" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Income Statement
            </a>
            <a 
              href="/policies" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Accounting Policies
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
  title: 'Reporting | Accounting System',
  description: 'Financial reports and accounting policy management',
};