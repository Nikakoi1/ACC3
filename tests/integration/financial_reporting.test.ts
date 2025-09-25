/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Data Reliability, Clarity Over Complexity
 * @standards: Integration testing, Financial reporting standards
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T063 - Integration test financial reporting generation
describe('Financial Reporting Generation - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  let organizationId: string;
  let assetAccountId: string;
  let liabilityAccountId: string;
  let equityAccountId: string;
  let revenueAccountId: string;
  let expenseAccountId: string;
  
  beforeAll(async () => {
    console.log('Setting up financial reporting integration tests...');
    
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
        name: 'Financial Reporting Test Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const orgResult = await orgResponse.json();
    organizationId = orgResult.organization.id;

    // Create sample chart of accounts
    const accounts = [
      { code: '1001', name: 'Cash', type: 'asset' },
      { code: '2001', name: 'Accounts Payable', type: 'liability' },
      { code: '3001', name: 'Owner\'s Equity', type: 'equity' },
      { code: '4001', name: 'Revenue', type: 'revenue' },
      { code: '5001', name: 'Office Expenses', type: 'expense' }
    ];

    const accountIds: Record<string, string> = {};

    for (const account of accounts) {
      const response = await fetch(`${BASE_URL}/api/accounts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organization_id: organizationId,
          code: account.code,
          name: account.name,
          account_type: account.type
        }),
      });
      
      const result = await response.json();
      accountIds[account.type] = result.account.id;
    }

    assetAccountId = accountIds.asset!;
    liabilityAccountId = accountIds.liability!;
    equityAccountId = accountIds.equity!;
    revenueAccountId = accountIds.revenue!;
    expenseAccountId = accountIds.expense!;

    // Create sample transactions
    const transactions = [
      {
        description: 'Initial Investment',
        date: '2025-01-01',
        lines: [
          { account_id: assetAccountId, debit: 10000, credit: 0 },
          { account_id: equityAccountId, debit: 0, credit: 10000 }
        ]
      },
      {
        description: 'Revenue Transaction',
        date: '2025-03-15',
        lines: [
          { account_id: assetAccountId, debit: 5000, credit: 0 },
          { account_id: revenueAccountId, debit: 0, credit: 5000 }
        ]
      },
      {
        description: 'Office Expense',
        date: '2025-03-20',
        lines: [
          { account_id: expenseAccountId, debit: 1000, credit: 0 },
          { account_id: assetAccountId, debit: 0, credit: 1000 }
        ]
      },
      {
        description: 'Accounts Payable',
        date: '2025-06-10',
        lines: [
          { account_id: expenseAccountId, debit: 2000, credit: 0 },
          { account_id: liabilityAccountId, debit: 0, credit: 2000 }
        ]
      }
    ];

    for (const transaction of transactions) {
      const entryData = {
        organization_id: organizationId,
        description: transaction.description,
        entry_date: transaction.date,
        currency: 'USD',
        lines: transaction.lines.map(line => ({
          account_id: line.account_id,
          description: transaction.description,
          debit_amount: line.debit,
          credit_amount: line.credit
        }))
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
      await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}/post`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });
    }
  });

  afterAll(async () => {
    console.log('Cleaning up financial reporting integration tests...');
  });

  test('should generate balance sheet report', async () => {
    const balanceSheetResponse = await fetch(`${BASE_URL}/api/reports/balance-sheet`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        as_of_date: '2025-12-31'
      }),
    });

    // Will FAIL initially - reports API not implemented
    expect(balanceSheetResponse.status).toBe(200);

    const balanceSheet = await balanceSheetResponse.json();
    expect(balanceSheet.report_type).toBe('balance_sheet');
    expect(balanceSheet.as_of_date).toBe('2025-12-31');
    expect(balanceSheet.organization_id).toBe(organizationId);

    // Verify balance sheet structure
    expect(balanceSheet.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'assets' }),
        expect.objectContaining({ type: 'liabilities' }),
        expect.objectContaining({ type: 'equity' })
      ])
    );

    // Verify assets section
    const assetsSection = balanceSheet.sections.find((s: any) => s.type === 'assets');
    expect(assetsSection.total_amount).toBe(14000); // 10000 + 5000 - 1000

    // Verify liabilities section
    const liabilitiesSection = balanceSheet.sections.find((s: any) => s.type === 'liabilities');
    expect(liabilitiesSection.total_amount).toBe(2000);

    // Verify equity section
    const equitySection = balanceSheet.sections.find((s: any) => s.type === 'equity');
    expect(equitySection.total_amount).toBe(12000); // 10000 + 4000 net income

    // Verify balance sheet balances
    const totalAssetsAndLiabilitiesEquity = liabilitiesSection.total_amount + equitySection.total_amount;
    expect(assetsSection.total_amount).toBe(totalAssetsAndLiabilitiesEquity);
  });

  test('should generate income statement report', async () => {
    const incomeStatementResponse = await fetch(`${BASE_URL}/api/reports/income-statement`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        period_start: '2025-01-01',
        period_end: '2025-12-31'
      }),
    });

    expect(incomeStatementResponse.status).toBe(200);

    const incomeStatement = await incomeStatementResponse.json();
    expect(incomeStatement.report_type).toBe('income_statement');
    expect(incomeStatement.period_start).toBe('2025-01-01');
    expect(incomeStatement.period_end).toBe('2025-12-31');
    expect(incomeStatement.organization_id).toBe(organizationId);

    // Verify income statement structure
    expect(incomeStatement.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'revenue' }),
        expect.objectContaining({ type: 'expenses' })
      ])
    );

    // Verify revenue section
    const revenueSection = incomeStatement.sections.find((s: any) => s.type === 'revenue');
    expect(revenueSection.total_amount).toBe(5000);

    // Verify expenses section
    const expensesSection = incomeStatement.sections.find((s: any) => s.type === 'expenses');
    expect(expensesSection.total_amount).toBe(3000); // 1000 + 2000

    // Verify net income calculation
    expect(incomeStatement.net_income).toBe(2000); // 5000 - 3000
    expect(incomeStatement.net_income).toBe(revenueSection.total_amount - expensesSection.total_amount);
  });

  test('should generate trial balance report', async () => {
    const trialBalanceResponse = await fetch(`${BASE_URL}/api/reports/trial-balance`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        as_of_date: '2025-12-31'
      }),
    });

    expect(trialBalanceResponse.status).toBe(200);

    const trialBalance = await trialBalanceResponse.json();
    expect(trialBalance.report_type).toBe('trial_balance');
    expect(trialBalance.as_of_date).toBe('2025-12-31');
    expect(trialBalance.organization_id).toBe(organizationId);

    // Verify trial balance structure
    expect(trialBalance.accounts).toHaveLength(5);

    // Verify total debits equal total credits
    const totalDebits = trialBalance.accounts.reduce(
      (sum: number, account: any) => sum + account.debit_balance, 0
    );
    const totalCredits = trialBalance.accounts.reduce(
      (sum: number, account: any) => sum + account.credit_balance, 0
    );

    expect(totalDebits).toBe(totalCredits);
    expect(trialBalance.total_debits).toBe(totalDebits);
    expect(trialBalance.total_credits).toBe(totalCredits);

    // Verify individual account balances
    const accounts = trialBalance.accounts;
    
    // Cash account (Asset) - 10000 + 5000 - 1000 = 14000 debit
    const cashAccount = accounts.find((acc: any) => acc.account_id === assetAccountId);
    expect(cashAccount.debit_balance).toBe(14000);
    expect(cashAccount.credit_balance).toBe(0);

    // Accounts Payable (Liability) - 2000 credit
    const payableAccount = accounts.find((acc: any) => acc.account_id === liabilityAccountId);
    expect(payableAccount.debit_balance).toBe(0);
    expect(payableAccount.credit_balance).toBe(2000);

    // Owner's Equity - 10000 credit
    const equityAccount = accounts.find((acc: any) => acc.account_id === equityAccountId);
    expect(equityAccount.debit_balance).toBe(0);
    expect(equityAccount.credit_balance).toBe(10000);

    // Revenue - 5000 credit
    const revenueAccount = accounts.find((acc: any) => acc.account_id === revenueAccountId);
    expect(revenueAccount.debit_balance).toBe(0);
    expect(revenueAccount.credit_balance).toBe(5000);

    // Expenses - 3000 debit
    const expenseAccount = accounts.find((acc: any) => acc.account_id === expenseAccountId);
    expect(expenseAccount.debit_balance).toBe(3000);
    expect(expenseAccount.credit_balance).toBe(0);
  });

  test('should filter reports by date range', async () => {
    // Generate income statement for Q1 only
    const q1IncomeResponse = await fetch(`${BASE_URL}/api/reports/income-statement`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        period_start: '2025-01-01',
        period_end: '2025-03-31'
      }),
    });

    expect(q1IncomeResponse.status).toBe(200);

    const q1Income = await q1IncomeResponse.json();

    // Should include March transactions but not June
    const q1RevenueSection = q1Income.sections.find((s: any) => s.type === 'revenue');
    const q1ExpensesSection = q1Income.sections.find((s: any) => s.type === 'expenses');

    expect(q1RevenueSection.total_amount).toBe(5000); // March revenue
    expect(q1ExpensesSection.total_amount).toBe(1000); // March office expense only
    expect(q1Income.net_income).toBe(4000); // 5000 - 1000

    // Generate income statement for Q2 only
    const q2IncomeResponse = await fetch(`${BASE_URL}/api/reports/income-statement`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        period_start: '2025-04-01',
        period_end: '2025-06-30'
      }),
    });

    expect(q2IncomeResponse.status).toBe(200);

    const q2Income = await q2IncomeResponse.json();

    // Should include June transactions only
    const q2RevenueSection = q2Income.sections.find((s: any) => s.type === 'revenue');
    const q2ExpensesSection = q2Income.sections.find((s: any) => s.type === 'expenses');

    expect(q2RevenueSection.total_amount).toBe(0); // No revenue in Q2
    expect(q2ExpensesSection.total_amount).toBe(2000); // June accounts payable expense
    expect(q2Income.net_income).toBe(-2000); // 0 - 2000
  });

  test('should export reports in multiple formats', async () => {
    // Generate balance sheet and export as PDF
    const pdfExportResponse = await fetch(`${BASE_URL}/api/reports/balance-sheet/export`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        as_of_date: '2025-12-31',
        format: 'pdf'
      }),
    });

    expect(pdfExportResponse.status).toBe(200);
    expect(pdfExportResponse.headers.get('Content-Type')).toBe('application/pdf');

    const pdfBuffer = await pdfExportResponse.arrayBuffer();
    expect(pdfBuffer.byteLength).toBeGreaterThan(0);

    // Generate income statement and export as Excel
    const excelExportResponse = await fetch(`${BASE_URL}/api/reports/income-statement/export`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        period_start: '2025-01-01',
        period_end: '2025-12-31',
        format: 'xlsx'
      }),
    });

    expect(excelExportResponse.status).toBe(200);
    expect(excelExportResponse.headers.get('Content-Type')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const excelBuffer = await excelExportResponse.arrayBuffer();
    expect(excelBuffer.byteLength).toBeGreaterThan(0);

    // Generate trial balance and export as CSV
    const csvExportResponse = await fetch(`${BASE_URL}/api/reports/trial-balance/export`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        as_of_date: '2025-12-31',
        format: 'csv'
      }),
    });

    expect(csvExportResponse.status).toBe(200);
    expect(csvExportResponse.headers.get('Content-Type')).toBe('text/csv');

    const csvData = await csvExportResponse.text();
    expect(csvData).toContain('Account Code,Account Name,Debit Balance,Credit Balance');
    expect(csvData.split('\n').length).toBeGreaterThan(5); // Header + 5 accounts
  });

  test('should validate report security and permissions', async () => {
    // Create another organization
    const org2Response = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Unauthorized Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const org2Result = await org2Response.json();
    const unauthorizedOrgId = org2Result.organization.id;

    // Try to generate balance sheet for organization user doesn't have access to
    const unauthorizedResponse = await fetch(`${BASE_URL}/api/reports/balance-sheet`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: unauthorizedOrgId,
        as_of_date: '2025-12-31'
      }),
    });

    // Should be denied
    expect(unauthorizedResponse.status).toBe(403);

    const errorData = await unauthorizedResponse.json();
    expect(errorData.error.code).toBe('PERMISSION_DENIED');
    expect(errorData.error.message).toContain('organization');
  });

  test('should handle comparative period reports', async () => {
    // Generate comparative balance sheet (current year vs previous year)
    const comparativeResponse = await fetch(`${BASE_URL}/api/reports/balance-sheet/comparative`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        current_period_end: '2025-12-31',
        comparison_period_end: '2024-12-31'
      }),
    });

    expect(comparativeResponse.status).toBe(200);

    const comparativeReport = await comparativeResponse.json();
    expect(comparativeReport.report_type).toBe('comparative_balance_sheet');
    expect(comparativeReport.current_period.as_of_date).toBe('2025-12-31');
    expect(comparativeReport.comparison_period.as_of_date).toBe('2024-12-31');

    // Verify variance calculations
    expect(comparativeReport.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'assets',
          current_amount: expect.any(Number),
          comparison_amount: expect.any(Number),
          variance_amount: expect.any(Number),
          variance_percentage: expect.any(Number)
        })
      ])
    );

    // For this test, comparison period should have zero balances (no data)
    const assetsSection = comparativeReport.sections.find((s: any) => s.type === 'assets');
    expect(assetsSection.current_amount).toBe(14000);
    expect(assetsSection.comparison_amount).toBe(0);
    expect(assetsSection.variance_amount).toBe(14000);
    expect(assetsSection.variance_percentage).toBe(100); // 100% increase from 0
  });
});