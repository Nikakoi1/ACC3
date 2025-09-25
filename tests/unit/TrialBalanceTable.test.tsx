/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [90% test coverage, component documentation]
 * @last-updated: 2025-09-25
 */

import { render, screen } from '@testing-library/react';
import { TrialBalanceTable } from '@/components/tables/TrialBalanceTable';
import { TrialBalanceAccount } from '@/lib/types/accounting';

const accounts: TrialBalanceAccount[] = [
  {
    id: '1',
    code: '1000',
    name: 'Cash',
    opening_balance: 1000,
    period_debits: 500,
    period_credits: 200,
    closing_balance: 1300,
  },
];

describe('TrialBalanceTable', () => {
  it('renders loading state', () => {
    render(<TrialBalanceTable accounts={[]} loading />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('renders error state', () => {
    render(<TrialBalanceTable accounts={[]} error="Failed" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/failed/i);
  });

  it('renders empty state', () => {
    render(<TrialBalanceTable accounts={[]} />);
    expect(screen.getByText(/no accounts/i)).toBeInTheDocument();
  });

  it('renders account rows', () => {
    render(<TrialBalanceTable accounts={accounts} />);
    expect(screen.getByText('Cash')).toBeInTheDocument();
    expect(screen.getByText('1000')).toBeInTheDocument();
    expect(screen.getByText('1300.00')).toBeInTheDocument();
  });
});
