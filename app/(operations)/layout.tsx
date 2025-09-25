/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import React from 'react';
import DashboardLayout from '@/components/layout/dashboard-layout';

interface OperationsLayoutProps {
  children: React.ReactNode;
}

/**
 * Operations route group layout component
 * Provides navigation for payroll and asset management functions
 */
export default function Layout({ children }: OperationsLayoutProps) {
  return (
    <DashboardLayout>
      <div className="flex flex-col space-y-6">
        {/* Operations-specific navigation bar */}
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
          <nav className="flex space-x-6">
            <a 
              href="/salaries" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Salary Management
            </a>
            <a 
              href="/depreciation" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Asset Depreciation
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
  title: 'Operations | Accounting System',
  description: 'Payroll management and asset depreciation operations',
};