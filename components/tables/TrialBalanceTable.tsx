/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability, Security & Access Control]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2025-09-25
 */

import * as React from 'react';
import { TrialBalanceAccount } from '@/lib/types/accounting';

interface TrialBalanceTableProps {
  accounts: TrialBalanceAccount[];
  loading?: boolean;
  error?: string | null;
}

export const TrialBalanceTable: React.FC<TrialBalanceTableProps> = ({ accounts, loading, error }) => {
  if (loading) return <div role="status" aria-busy="true">Loading trial balance...</div>;
  if (error) return <div role="alert" className="text-red-600">{error}</div>;
  if (!accounts.length) return <div>No accounts found for this period.</div>;

  return (
    <table className="min-w-full border text-sm" aria-label="Trial Balance">
      <thead>
        <tr>
          <th className="px-2 py-1 border">Code</th>
          <th className="px-2 py-1 border">Name</th>
          <th className="px-2 py-1 border">Opening</th>
          <th className="px-2 py-1 border">Debits</th>
          <th className="px-2 py-1 border">Credits</th>
          <th className="px-2 py-1 border">Closing</th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((acc) => (
          <tr key={acc.id}>
            <td className="px-2 py-1 border font-mono">{acc.code}</td>
            <td className="px-2 py-1 border">{acc.name}</td>
            <td className="px-2 py-1 border text-right">{acc.opening_balance.toFixed(2)}</td>
            <td className="px-2 py-1 border text-right">{acc.period_debits.toFixed(2)}</td>
            <td className="px-2 py-1 border text-right">{acc.period_credits.toFixed(2)}</td>
            <td className="px-2 py-1 border text-right">{acc.closing_balance.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
