/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Security & Access Control]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

import React from 'react';
import DashboardLayout from '@/components/layout/dashboard-layout';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/**
 * Dashboard route group layout component
 * Wraps dashboard pages with the three-panel layout structure
 */
export default function Layout({ children }: DashboardLayoutProps) {
  return (
    <DashboardLayout>
      {children}
    </DashboardLayout>
  );
}

export const metadata = {
  title: 'Dashboard | Accounting System',
  description: 'Financial dashboard with KPIs and real-time insights',
};