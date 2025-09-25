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

describe('POST /api/general-ledger', () => {
  it('should return all transactions for an account in the given period', async () => {
    // Arrange: create org, accounts, posted entries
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

    // Act: request general ledger for cash account
    const res = await request(app)
      .post('/api/general-ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organization_id: org.id,
        account_id: cash.id,
        date_from: '2025-01-01',
        date_to: '2025-01-31'
      });

    // Assert: response structure and transactions
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('transactions');
    expect(Array.isArray(res.body.transactions)).toBe(true);
    for (const tx of res.body.transactions) {
      expect(tx).toHaveProperty('journal_entry_id');
      expect(tx).toHaveProperty('entry_date');
      expect(tx).toHaveProperty('description');
      expect(tx).toHaveProperty('debit');
      expect(tx).toHaveProperty('credit');
      expect(tx).toHaveProperty('balance');
    }
    // Example: first transaction
    expect(res.body.transactions[0].debit).toBe(1000);
    expect(res.body.transactions[0].credit).toBe(0);
    expect(res.body.transactions[0].balance).toBe(1000);
    // Example: second transaction
    expect(res.body.transactions[1].debit).toBe(500);
    expect(res.body.transactions[1].credit).toBe(0);
    expect(res.body.transactions[1].balance).toBe(1500);
  });

  it('should enforce authentication and return 401 if no token', async () => {
    const res = await request(app)
      .post('/api/general-ledger')
      .send({ organization_id: 'fake', account_id: 'fake', date_from: '2025-01-01', date_to: '2025-01-31' });
    expect(res.status).toBe(401);
  });
});
