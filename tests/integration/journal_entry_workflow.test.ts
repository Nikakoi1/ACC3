/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Double-Entry Integrity, Data Reliability, Security & Access Control
 * @standards: Integration testing, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T061 - Integration test journal entry creation and validation
describe('Journal Entry Creation and Validation - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  let organizationId: string;
  let cashAccountId: string;
  let revenueAccountId: string;
  
  beforeAll(async () => {
    console.log('Setting up journal entry workflow integration tests...');
    
    // Authenticate first
    const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'testpassword123'
      }),
    });
    
    const authResult = await loginResponse.json();
    authToken = authResult.access_token;

    // Create test organization
    const orgResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Journal Entry Test Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const orgResult = await orgResponse.json();
    organizationId = orgResult.organization.id;

    // Create test accounts
    const cashAccountResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        code: '1001',
        name: 'Cash',
        account_type: 'asset'
      }),
    });
    
    const cashAccount = await cashAccountResponse.json();
    cashAccountId = cashAccount.account.id;

    const revenueAccountResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        code: '4001',
        name: 'Revenue',
        account_type: 'revenue'
      }),
    });
    
    const revenueAccount = await revenueAccountResponse.json();
    revenueAccountId = revenueAccount.account.id;
  });

  afterAll(async () => {
    console.log('Cleaning up journal entry workflow integration tests...');
  });

  test('should create balanced journal entry', async () => {
    const journalEntryData = {
      organization_id: organizationId,
      description: 'Test Revenue Transaction',
      entry_date: '2025-09-22',
      currency: 'USD',
      lines: [
        {
          account_id: cashAccountId,
          description: 'Cash received',
          debit_amount: 1000,
          credit_amount: 0
        },
        {
          account_id: revenueAccountId,
          description: 'Revenue recognition',
          debit_amount: 0,
          credit_amount: 1000
        }
      ]
    };

    const response = await fetch(`${BASE_URL}/api/journal-entries`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(journalEntryData),
    });

    // Will FAIL initially - journal entries API not implemented
    expect(response.status).toBe(201);

    const journalEntry = await response.json();
    expect(journalEntry.journal_entry).toHaveProperty('id');
    expect(journalEntry.journal_entry.description).toBe(journalEntryData.description);
    expect(journalEntry.journal_entry.total_amount).toBe(1000);
    expect(journalEntry.journal_entry.status).toBe('draft');
    expect(journalEntry.journal_entry.lines).toHaveLength(2);

    // Validate double-entry balance
    const totalDebits = journalEntry.journal_entry.lines.reduce(
      (sum: number, line: any) => sum + line.debit_amount, 0
    );
    const totalCredits = journalEntry.journal_entry.lines.reduce(
      (sum: number, line: any) => sum + line.credit_amount, 0
    );
    expect(totalDebits).toBe(totalCredits);
    expect(totalDebits).toBe(1000);
  });

  test('should reject unbalanced journal entry', async () => {
    const unbalancedEntryData = {
      organization_id: organizationId,
      description: 'Unbalanced Entry Test',
      entry_date: '2025-09-22',
      currency: 'USD',
      lines: [
        {
          account_id: cashAccountId,
          description: 'Cash received',
          debit_amount: 1000,
          credit_amount: 0
        },
        {
          account_id: revenueAccountId,
          description: 'Revenue recognition',
          debit_amount: 0,
          credit_amount: 800 // Unbalanced!
        }
      ]
    };

    const response = await fetch(`${BASE_URL}/api/journal-entries`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(unbalancedEntryData),
    });

    // Should reject unbalanced entry
    expect(response.status).toBe(400);

    const errorData = await response.json();
    expect(errorData.error.code).toBe('BALANCE_MISMATCH');
    expect(errorData.error.message).toContain('balance');
  });

  test('should post draft journal entry', async () => {
    // First create a draft entry
    const draftEntryData = {
      organization_id: organizationId,
      description: 'Entry to be Posted',
      entry_date: '2025-09-22',
      currency: 'USD',
      lines: [
        {
          account_id: cashAccountId,
          description: 'Cash increase',
          debit_amount: 500,
          credit_amount: 0
        },
        {
          account_id: revenueAccountId,
          description: 'Revenue earned',
          debit_amount: 0,
          credit_amount: 500
        }
      ]
    };

    const createResponse = await fetch(`${BASE_URL}/api/journal-entries`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(draftEntryData),
    });

    expect(createResponse.status).toBe(201);
    const draftEntry = await createResponse.json();
    expect(draftEntry.journal_entry.status).toBe('draft');

    // Now post the entry
    const postResponse = await fetch(`${BASE_URL}/api/journal-entries/${draftEntry.journal_entry.id}/post`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(postResponse.status).toBe(200);

    const postedEntry = await postResponse.json();
    expect(postedEntry.journal_entry.status).toBe('posted');
    expect(postedEntry.journal_entry.posted_at).toBeDefined();
    expect(postedEntry.journal_entry.posted_by).toBeDefined();
  });

  test('should prevent posting already posted entry', async () => {
    // Create and post an entry
    const entryData = {
      organization_id: organizationId,
      description: 'Already Posted Entry',
      entry_date: '2025-09-22',
      currency: 'USD',
      lines: [
        {
          account_id: cashAccountId,
          debit_amount: 300,
          credit_amount: 0
        },
        {
          account_id: revenueAccountId,
          debit_amount: 0,
          credit_amount: 300
        }
      ]
    };

    const createResponse = await fetch(`${BASE_URL}/api/journal-entries`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(entryData),
    });

    expect(createResponse.status).toBe(201);
    const entry = await createResponse.json();

    // Post the entry
    const firstPostResponse = await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}/post`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(firstPostResponse.status).toBe(200);

    // Try to post again
    const secondPostResponse = await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}/post`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    // Should reject already posted entry
    expect(secondPostResponse.status).toBe(400);

    const errorData = await secondPostResponse.json();
    expect(errorData.error.code).toBe('BUSINESS_RULE_VIOLATION');
    expect(errorData.error.message).toContain('already posted');
  });

  test('should list journal entries with filters', async () => {
    // Create multiple entries with different dates and statuses
    const entries = [
      {
        description: 'Entry 1',
        entry_date: '2025-09-01',
        status_expected: 'draft'
      },
      {
        description: 'Entry 2',
        entry_date: '2025-09-15',
        status_expected: 'posted'
      }
    ];

    const createdEntries = [];

    for (const entryTemplate of entries) {
      const entryData = {
        organization_id: organizationId,
        description: entryTemplate.description,
        entry_date: entryTemplate.entry_date,
        currency: 'USD',
        lines: [
          {
            account_id: cashAccountId,
            debit_amount: 100,
            credit_amount: 0
          },
          {
            account_id: revenueAccountId,
            debit_amount: 0,
            credit_amount: 100
          }
        ]
      };

      const createResponse = await fetch(`${BASE_URL}/api/journal-entries`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(entryData),
      });

      expect(createResponse.status).toBe(201);
      const entry = await createResponse.json();
      createdEntries.push(entry.journal_entry);

      // Post the second entry
      if (entryTemplate.status_expected === 'posted') {
        await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}/post`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        });
      }
    }

    // Test filtering by status
    const draftEntriesResponse = await fetch(`${BASE_URL}/api/journal-entries?organization_id=${organizationId}&status=draft`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(draftEntriesResponse.status).toBe(200);
    const draftEntries = await draftEntriesResponse.json();
    expect(draftEntries.journal_entries.length).toBeGreaterThan(0);
    
    // All returned entries should be drafts
    draftEntries.journal_entries.forEach((entry: any) => {
      expect(entry.status).toBe('draft');
    });

    // Test filtering by date range
    const dateFilterResponse = await fetch(`${BASE_URL}/api/journal-entries?organization_id=${organizationId}&date_from=2025-09-01&date_to=2025-09-10`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(dateFilterResponse.status).toBe(200);
    const dateFilteredEntries = await dateFilterResponse.json();
    expect(dateFilteredEntries.journal_entries.length).toBeGreaterThan(0);

    // All returned entries should be within date range
    dateFilteredEntries.journal_entries.forEach((entry: any) => {
      expect(new Date(entry.entry_date).getTime()).toBeGreaterThanOrEqual(new Date('2025-09-01').getTime());
      expect(new Date(entry.entry_date).getTime()).toBeLessThanOrEqual(new Date('2025-09-10').getTime());
    });
  });

  test('should validate journal entry line constraints', async () => {
    // Test entry with invalid line (both debit and credit)
    const invalidLineData = {
      organization_id: organizationId,
      description: 'Invalid Line Entry',
      entry_date: '2025-09-22',
      currency: 'USD',
      lines: [
        {
          account_id: cashAccountId,
          description: 'Invalid line',
          debit_amount: 100,
          credit_amount: 50 // Both debit and credit - invalid!
        }
      ]
    };

    const response = await fetch(`${BASE_URL}/api/journal-entries`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidLineData),
    });

    // Should reject invalid line
    expect(response.status).toBe(400);

    const errorData = await response.json();
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
    expect(errorData.error.message).toContain('line');
  });
});