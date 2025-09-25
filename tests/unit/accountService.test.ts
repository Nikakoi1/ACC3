/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|backend]
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [90% test coverage, double-entry validation, audit trails]
 * @last-updated: 2025-09-25
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AccountService } from '@/lib/services/accountService';
import { createClient } from '@/lib/supabase';

vi.mock('@/lib/supabase', () => ({
  createClient: vi.fn(),
}));

describe('AccountService', () => {
  let service: AccountService;
  let supabaseMock: any;

  beforeEach(() => {
    supabaseMock = {
      rpc: vi.fn(),
    };
    (createClient as any).mockReturnValue(supabaseMock);
    service = new AccountService(supabaseMock);
  });

  describe('getTrialBalancePeriod', () => {
    it('returns mapped data on success', async () => {
      supabaseMock.rpc.mockResolvedValue({
        data: [
          {
            id: 'a', code: '1000', name: 'Cash', account_type: 'asset', parent_id: null,
            opening_balance: '0', period_debits: '100', period_credits: '0', closing_balance: '100',
          },
        ],
        error: null,
      });
      const result = await service.getTrialBalancePeriod('org1', '2025-01-01', '2025-01-31');
      expect(result.error).toBeNull();
      expect(result.data[0]).toMatchObject({
        code: '1000', opening_balance: 0, period_debits: 100, closing_balance: 100,
      });
    });
    it('returns error on RPC error', async () => {
      supabaseMock.rpc.mockResolvedValue({ data: null, error: { message: 'fail' } });
      const result = await service.getTrialBalancePeriod('org1', '2025-01-01', '2025-01-31');
      expect(result.error).toBe('fail');
      expect(result.data).toEqual([]);
    });
  });

  describe('getGeneralLedgerDrilldown', () => {
    it('returns mapped data on success', async () => {
      supabaseMock.rpc.mockResolvedValue({
        data: [
          {
            journal_entry_id: 'je1', entry_date: '2025-01-01', description: 'desc',
            debit: '100', credit: '0', balance: '100',
          },
        ],
        error: null,
      });
      const result = await service.getGeneralLedgerDrilldown('org1', 'acc1', '2025-01-01', '2025-01-31');
      expect(result.error).toBeNull();
      expect(result.data[0]).toMatchObject({
        journal_entry_id: 'je1', debit: 100, credit: 0, balance: 100,
      });
    });
    it('returns error on RPC error', async () => {
      supabaseMock.rpc.mockResolvedValue({ data: null, error: { message: 'fail' } });
      const result = await service.getGeneralLedgerDrilldown('org1', 'acc1', '2025-01-01', '2025-01-31');
      expect(result.error).toBe('fail');
      expect(result.data).toEqual([]);
    });
  });
});
