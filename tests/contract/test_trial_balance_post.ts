/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|backend]
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [90% test coverage, double-entry validation, audit trails, <200ms API response]
 * @last-updated: 2025-09-21
 */

import request from 'supertest';
import app from '../../app';

describe('POST /api/trial-balance', () => {
  it('should return opening, period, and closing balances for all accounts in the period', async () => {
    // Arrange: create org, accounts, posted entries (use test helpers or seed data)
    // (Assume helper functions exist: createOrg, createAccount, postJournalEntry)
    const { org, token } = await global.testHelpers.createOrgWithToken();
    const cash = await global.testHelpers.createAccount(org.id, { code: '1000', name: 'Cash', account_type: 'asset' });
    const revenue = await global.testHelpers.createAccount(org.id, { code: '4000', name: 'Revenue', account_type: 'revenue' });
    await global.testHelpers.postJournalEntry(org.id, {
      entry_date: '2025-01-01',
      lines: [
        { account_id: cash.id, debit_amount: 1000, credit_amount: 0 },
        { account_id: revenue.id, debit_amount: 0, credit_amount: 1000 }
      ]
    });
    await global.testHelpers.postJournalEntry(org.id, {
      entry_date: '2025-01-15',
      lines: [
        { account_id: cash.id, debit_amount: 500, credit_amount: 0 },
        { account_id: revenue.id, debit_amount: 0, credit_amount: 500 }
      ]
    });

    // Act: request trial balance for period 2025-01-01 to 2025-01-31
    const res = await request(app)
      .post('/api/trial-balance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organization_id: org.id,
        date_from: '2025-01-01',
        date_to: '2025-01-31'
      });

    // Assert: response structure and balances
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accounts');
    expect(Array.isArray(res.body.accounts)).toBe(true);
    for (const account of res.body.accounts) {
      expect(account).toHaveProperty('id');
      expect(account).toHaveProperty('code');
      expect(account).toHaveProperty('name');
      expect(account).toHaveProperty('opening_balance');
      expect(account).toHaveProperty('period_debits');
      expect(account).toHaveProperty('period_credits');
      expect(account).toHaveProperty('closing_balance');
    }
    // Example: cash account
    const cashRow = res.body.accounts.find(a => a.code === '1000');
    expect(cashRow.opening_balance).toBe(0);
    expect(cashRow.period_debits).toBe(1500);
    expect(cashRow.period_credits).toBe(0);
    expect(cashRow.closing_balance).toBe(1500);
    // Example: revenue account
    const revenueRow = res.body.accounts.find(a => a.code === '4000');
    expect(revenueRow.opening_balance).toBe(0);
    expect(revenueRow.period_debits).toBe(0);
    expect(revenueRow.period_credits).toBe(1500);
    expect(revenueRow.closing_balance).toBe(-1500);
  });

  it('should enforce authentication and return 401 if no token', async () => {
    const res = await request(app)
      .post('/api/trial-balance')
      .send({ organization_id: 'fake', date_from: '2025-01-01', date_to: '2025-01-31' });
    expect(res.status).toBe(401);
  });
});
