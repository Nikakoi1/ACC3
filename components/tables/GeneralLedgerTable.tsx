/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability, Security & Access Control]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2025-09-25
 */

import * as React from 'react';
import { GeneralLedgerTransaction } from '@/lib/types/accounting';

interface GeneralLedgerTableProps {
  transactions: GeneralLedgerTransaction[];
  loading?: boolean;
  error?: string | null;
}

export const GeneralLedgerTable: React.FC<GeneralLedgerTableProps> = ({ transactions, loading, error }) => {
  if (loading) return <div role="status" aria-busy="true">Loading general ledger...</div>;
  if (error) return <div role="alert" className="text-red-600">{error}</div>;
  if (!transactions.length) return <div>No transactions found for this account/period.</div>;

  return (
    <table className="min-w-full border text-sm" aria-label="General Ledger">
      <thead>
        <tr>
          <th className="px-2 py-1 border">Date</th>
          <th className="px-2 py-1 border">Description</th>
          <th className="px-2 py-1 border">Debit</th>
          <th className="px-2 py-1 border">Credit</th>
          <th className="px-2 py-1 border">Balance</th>
        </tr>
      </thead>
      <tbody>
        {transactions.map((tx) => (
          <tr key={tx.journal_entry_id + tx.entry_date}>
            <td className="px-2 py-1 border font-mono">{tx.entry_date}</td>
            <td className="px-2 py-1 border">{tx.description}</td>
            <td className="px-2 py-1 border text-right">{tx.debit.toFixed(2)}</td>
            <td className="px-2 py-1 border text-right">{tx.credit.toFixed(2)}</td>
            <td className="px-2 py-1 border text-right">{tx.balance.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
