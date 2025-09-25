/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Double-Entry Integrity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import React from 'react';
import DashboardLayout from '@/components/layout/dashboard-layout';

interface BookkeepingLayoutProps {
  children: React.ReactNode;
}

/**
 * Bookkeeping route group layout component
 * Provides specialized navigation for accounting functions
 */
export default function Layout({ children }: BookkeepingLayoutProps) {
  return (
    <DashboardLayout>
      <div className="flex flex-col space-y-6">
        {/* Bookkeeping-specific navigation bar */}
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
          <nav className="flex space-x-6">
            <a 
              href="/bookkeeping/accounts" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Chart of Accounts
            </a>
            <a 
              href="/bookkeeping/journal-entries" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Journal Entries
            </a>
            <a 
              href="/bookkeeping/trial-balance" 
              className="text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors"
            >
              Trial Balance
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
  title: 'Bookkeeping | Accounting System',
  description: 'Double-entry bookkeeping with chart of accounts and journal entries',
};