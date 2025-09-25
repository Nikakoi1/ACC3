/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Clarity Over Complexity, Security & Access Control
 * @standards: Integration testing, WCAG AA accessibility
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T062 - Integration test language switching functionality
describe('Language Switching and Localization - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  let organizationId: string;
  
  beforeAll(async () => {
    console.log('Setting up language switching integration tests...');
    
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
        name: 'Language Test Org',
        functional_currency: 'GEL',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const orgResult = await orgResponse.json();
    organizationId = orgResult.organization.id;
  });

  afterAll(async () => {
    console.log('Cleaning up language switching integration tests...');
  });

  test('should switch from English to Georgian', async () => {
    // Navigate to dashboard in English
    const dashboardResponse = await fetch(`${BASE_URL}/dashboard`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'en-US',
        'Content-Type': 'application/json',
      },
    });

    // Will FAIL initially - dashboard page not implemented
    expect(dashboardResponse.status).toBe(200);
    const englishContent = await dashboardResponse.text();
    
    // Should contain English text
    expect(englishContent).toContain('Dashboard');
    expect(englishContent).toContain('Chart of Accounts');
    expect(englishContent).toContain('Journal Entries');

    // Switch to Georgian language
    const languageResponse = await fetch(`${BASE_URL}/api/language/switch`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        language: 'ka',
        organization_id: organizationId
      }),
    });

    expect(languageResponse.status).toBe(200);

    // Fetch dashboard in Georgian
    const georgianDashboardResponse = await fetch(`${BASE_URL}/dashboard`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianDashboardResponse.status).toBe(200);
    const georgianContent = await georgianDashboardResponse.text();
    
    // Should contain Georgian text
    expect(georgianContent).toContain('მთავარი გვერდი'); // Dashboard
    expect(georgianContent).toContain('ანგარიშების გეგმა'); // Chart of Accounts
    expect(georgianContent).toContain('ჟურნალის ჩანაწერები'); // Journal Entries
  });

  test('should translate account names based on language preference', async () => {
    // Create account with both English and Georgian names
    const accountData = {
      organization_id: organizationId,
      code: '1001',
      name: 'Cash',
      name_ka: 'ღესკელე',
      account_type: 'asset'
    };

    const createResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(accountData),
    });

    expect(createResponse.status).toBe(201);
    const account = await createResponse.json();

    // Fetch accounts in English
    const englishAccountsResponse = await fetch(`${BASE_URL}/api/accounts?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'en-US',
        'Content-Type': 'application/json',
      },
    });

    expect(englishAccountsResponse.status).toBe(200);
    const englishAccounts = await englishAccountsResponse.json();
    
    const englishAccount = englishAccounts.accounts.find((acc: any) => acc.id === account.account.id);
    expect(englishAccount.display_name).toBe('Cash');

    // Fetch accounts in Georgian
    const georgianAccountsResponse = await fetch(`${BASE_URL}/api/accounts?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianAccountsResponse.status).toBe(200);
    const georgianAccounts = await georgianAccountsResponse.json();
    
    const georgianAccount = georgianAccounts.accounts.find((acc: any) => acc.id === account.account.id);
    expect(georgianAccount.display_name).toBe('ღესკელე');
  });

  test('should fallback to English when Georgian translation missing', async () => {
    // Create account with only English name
    const accountData = {
      organization_id: organizationId,
      code: '2001',
      name: 'Accounts Payable',
      account_type: 'liability'
      // No name_ka provided
    };

    const createResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(accountData),
    });

    expect(createResponse.status).toBe(201);
    const account = await createResponse.json();

    // Fetch accounts in Georgian (should fallback to English)
    const georgianAccountsResponse = await fetch(`${BASE_URL}/api/accounts?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianAccountsResponse.status).toBe(200);
    const georgianAccounts = await georgianAccountsResponse.json();
    
    const georgianAccount = georgianAccounts.accounts.find((acc: any) => acc.id === account.account.id);
    expect(georgianAccount.display_name).toBe('Accounts Payable'); // Fallback to English
  });

  test('should save language preference per organization', async () => {
    // Create second organization
    const org2Response = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Second Language Test Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const org2Result = await org2Response.json();
    const organization2Id = org2Result.organization.id;

    // Set language to Georgian for first organization
    const lang1Response = await fetch(`${BASE_URL}/api/language/switch`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        language: 'ka',
        organization_id: organizationId
      }),
    });

    expect(lang1Response.status).toBe(200);

    // Set language to English for second organization
    const lang2Response = await fetch(`${BASE_URL}/api/language/switch`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        language: 'en',
        organization_id: organization2Id
      }),
    });

    expect(lang2Response.status).toBe(200);

    // Verify first organization still uses Georgian
    const pref1Response = await fetch(`${BASE_URL}/api/language/preference?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(pref1Response.status).toBe(200);
    const pref1 = await pref1Response.json();
    expect(pref1.language).toBe('ka');

    // Verify second organization uses English
    const pref2Response = await fetch(`${BASE_URL}/api/language/preference?organization_id=${organization2Id}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(pref2Response.status).toBe(200);
    const pref2 = await pref2Response.json();
    expect(pref2.language).toBe('en');
  });

  test('should translate navigation menu items', async () => {
    // Fetch main navigation in English
    const englishNavResponse = await fetch(`${BASE_URL}/api/navigation`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'en-US',
        'Content-Type': 'application/json',
      },
    });

    expect(englishNavResponse.status).toBe(200);
    const englishNav = await englishNavResponse.json();
    
    // Verify English navigation items
    const englishMenuItems = englishNav.menu_items;
    expect(englishMenuItems.some((item: any) => item.label === 'Dashboard')).toBe(true);
    expect(englishMenuItems.some((item: any) => item.label === 'Bookkeeping')).toBe(true);
    expect(englishMenuItems.some((item: any) => item.label === 'Operations')).toBe(true);
    expect(englishMenuItems.some((item: any) => item.label === 'Reporting')).toBe(true);

    // Fetch main navigation in Georgian
    const georgianNavResponse = await fetch(`${BASE_URL}/api/navigation`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianNavResponse.status).toBe(200);
    const georgianNav = await georgianNavResponse.json();
    
    // Verify Georgian navigation items
    const georgianMenuItems = georgianNav.menu_items;
    expect(georgianMenuItems.some((item: any) => item.label === 'მთავარი გვერდი')).toBe(true); // Dashboard
    expect(georgianMenuItems.some((item: any) => item.label === 'ბუღალტერია')).toBe(true); // Bookkeeping
    expect(georgianMenuItems.some((item: any) => item.label === 'ოპერაციები')).toBe(true); // Operations
    expect(georgianMenuItems.some((item: any) => item.label === 'რეპორტინგი')).toBe(true); // Reporting
  });

  test('should format numbers and dates according to locale', async () => {
    // Create a journal entry with specific amounts and dates
    const entryData = {
      organization_id: organizationId,
      description: 'Locale Test Entry',
      entry_date: '2025-09-22',
      currency: 'GEL',
      amount: 1234.56,
      lines: [
        {
          account_id: 'test-account-1',
          debit_amount: 1234.56,
          credit_amount: 0
        },
        {
          account_id: 'test-account-2',
          debit_amount: 0,
          credit_amount: 1234.56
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

    // Fetch entry with US locale (English)
    const usFormatResponse = await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'en-US',
        'Content-Type': 'application/json',
      },
    });

    expect(usFormatResponse.status).toBe(200);
    const usFormatEntry = await usFormatResponse.json();
    
    // US format: 1,234.56 and 9/22/2025
    expect(usFormatEntry.journal_entry.formatted_amount).toBe('1,234.56');
    expect(usFormatEntry.journal_entry.formatted_date).toBe('9/22/2025');

    // Fetch entry with Georgian locale
    const georgianFormatResponse = await fetch(`${BASE_URL}/api/journal-entries/${entry.journal_entry.id}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianFormatResponse.status).toBe(200);
    const georgianFormatEntry = await georgianFormatResponse.json();
    
    // Georgian format: 1 234,56 and 22.09.2025
    expect(georgianFormatEntry.journal_entry.formatted_amount).toBe('1 234,56');
    expect(georgianFormatEntry.journal_entry.formatted_date).toBe('22.09.2025');
  });

  test('should handle mixed content pages with proper language switching', async () => {
    // Fetch accounts page which contains both static UI text and dynamic account data
    const englishPageResponse = await fetch(`${BASE_URL}/bookkeeping/accounts`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'en-US',
        'Content-Type': 'application/json',
      },
    });

    expect(englishPageResponse.status).toBe(200);
    const englishPageContent = await englishPageResponse.text();
    
    // Verify English static content
    expect(englishPageContent).toContain('Chart of Accounts');
    expect(englishPageContent).toContain('Add Account');
    expect(englishPageContent).toContain('Account Code');
    expect(englishPageContent).toContain('Account Name');

    // Switch language and fetch again
    await fetch(`${BASE_URL}/api/language/switch`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        language: 'ka',
        organization_id: organizationId
      }),
    });

    const georgianPageResponse = await fetch(`${BASE_URL}/bookkeeping/accounts`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept-Language': 'ka-GE',
        'Content-Type': 'application/json',
      },
    });

    expect(georgianPageResponse.status).toBe(200);
    const georgianPageContent = await georgianPageResponse.text();
    
    // Verify Georgian static content
    expect(georgianPageContent).toContain('ანგარიშების გეგმა'); // Chart of Accounts
    expect(georgianPageContent).toContain('ანგარიშის დამატება'); // Add Account
    expect(georgianPageContent).toContain('ანგარიშის კოდი'); // Account Code
    expect(georgianPageContent).toContain('ანგარიშის სახელი'); // Account Name
  });
});