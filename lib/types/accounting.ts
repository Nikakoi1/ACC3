/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|backend]
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [type safety, comprehensive error handling, migration version control]
 * @last-updated: 2025-09-24
 */

export interface TrialBalanceAccount {
  id: string;
  code: string;
  name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_id?: string | null;
  opening_balance: number;
  period_debits: number;
  period_credits: number;
  closing_balance: number;
}

export interface TrialBalanceResponse {
  accounts: TrialBalanceAccount[];
}

export interface GeneralLedgerTransaction {
  journal_entry_id: string;
  entry_date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface GeneralLedgerResponse {
  transactions: GeneralLedgerTransaction[];
}
