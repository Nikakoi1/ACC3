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

describe('General Ledger Drill-Down', () => {
  it('returns all transactions for an account in the period with running balance', async () => {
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
    // Query for cash account
    const res = await request(apiUrl)
      .post('/api/general-ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organization_id: org.id,
        account_id: cash.id,
        date_from: '2025-01-01',
        date_to: '2025-01-31'
      });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.transactions)).toBe(true);
    expect(res.body.transactions.length).toBe(2);
    expect(res.body.transactions[0].debit).toBe(1000);
    expect(res.body.transactions[0].credit).toBe(0);
    expect(res.body.transactions[0].balance).toBe(1000);
    expect(res.body.transactions[1].debit).toBe(500);
    expect(res.body.transactions[1].credit).toBe(0);
    expect(res.body.transactions[1].balance).toBe(1500);
  });
});
