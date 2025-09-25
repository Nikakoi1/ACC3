/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|backend]
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [90% test coverage, double-entry validation, audit trails, <200ms API response]
 * @last-updated: 2025-09-21
 */

import request from 'supertest';
// Use the API URL directly for Next.js API route testing
const apiUrl = process.env.API_URL || 'http://localhost:3000';

describe('Trial Balance Period Calculation', () => {
  it('calculates correct opening, period, and closing balances for a period', async () => {
    const { org, token } = await (global as any).testHelpers.createOrgWithToken();
    const cash = await (global as any).testHelpers.createAccount(org.id, { code: '1000', name: 'Cash', account_type: 'asset' });
    const revenue = await (global as any).testHelpers.createAccount(org.id, { code: '4000', name: 'Revenue', account_type: 'revenue' });
    await (global as any).testHelpers.postJournalEntry(org.id, {
      entry_date: '2025-01-01',
      lines: [
        { account_id: cash.id, debit_amount: 1000, credit_amount: 0 },
        { account_id: revenue.id, debit_amount: 0, credit_amount: 1000 }
      ]
    });
    await (global as any).testHelpers.postJournalEntry(org.id, {
      entry_date: '2025-01-15',
      lines: [
        { account_id: cash.id, debit_amount: 500, credit_amount: 0 },
        { account_id: revenue.id, debit_amount: 0, credit_amount: 500 }
      ]
    });
    // Query for period 2025-01-01 to 2025-01-31
    const res = await request(apiUrl)
      .post('/api/trial-balance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organization_id: org.id,
        date_from: '2025-01-01',
        date_to: '2025-01-31'
      });
    expect(res.status).toBe(200);
    const cashRow = res.body.accounts.find((a: any) => a.code === '1000');
    expect(cashRow.opening_balance).toBe(0);
    expect(cashRow.period_debits).toBe(1500);
    expect(cashRow.period_credits).toBe(0);
    expect(cashRow.closing_balance).toBe(1500);
    const revenueRow = res.body.accounts.find((a: any) => a.code === '4000');
    expect(revenueRow.opening_balance).toBe(0);
    expect(revenueRow.period_debits).toBe(0);
    expect(revenueRow.period_credits).toBe(1500);
    expect(revenueRow.closing_balance).toBe(-1500);
  });
});
