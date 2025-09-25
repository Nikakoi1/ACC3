/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [90% test coverage, component documentation]
 * @last-updated: 2025-09-25
 */

import { render, screen } from '@testing-library/react';
import { GeneralLedgerTable } from '@/components/tables/GeneralLedgerTable';
import { GeneralLedgerTransaction } from '@/lib/types/accounting';

const transactions: GeneralLedgerTransaction[] = [
  {
    journal_entry_id: 'je1',
    entry_date: '2025-09-25',
    description: 'Invoice Payment',
    debit: 1000,
    credit: 0,
    balance: 1000,
  },
];

describe('GeneralLedgerTable', () => {
  it('renders loading state', () => {
    render(<GeneralLedgerTable transactions={[]} loading />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('renders error state', () => {
    render(<GeneralLedgerTable transactions={[]} error="Failed" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/failed/i);
  });

  it('renders empty state', () => {
    render(<GeneralLedgerTable transactions={[]} />);
    expect(screen.getByText(/no transactions/i)).toBeInTheDocument();
  });

  it('renders transaction rows', () => {
    render(<GeneralLedgerTable transactions={transactions} />);
    expect(screen.getByText('Invoice Payment')).toBeInTheDocument();
    // 1000.00 appears in both debit and balance columns, so use getAllByText
    expect(screen.getAllByText('1000.00').length).toBeGreaterThanOrEqual(1);
  });
});
