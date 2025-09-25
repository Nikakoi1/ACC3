/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Data Reliability, Double-Entry Integrity, Clarity Over Complexity
 * @standards: Integration testing, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T060 - Integration test chart of accounts hierarchy
describe('Chart of Accounts Hierarchy - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  let organizationId: string;
  
  beforeAll(async () => {
    console.log('Setting up chart of accounts hierarchy integration tests...');
    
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
        name: 'Accounts Test Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const orgResult = await orgResponse.json();
    organizationId = orgResult.organization.id;
  });

  afterAll(async () => {
    console.log('Cleaning up chart of accounts hierarchy integration tests...');
  });

  test('should create hierarchical account structure', async () => {
    // Step 1: Create parent account (Assets)
    const assetsAccountData = {
      organization_id: organizationId,
      code: '1000',
      name: 'Assets',
      account_type: 'asset'
    };

    const assetsResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(assetsAccountData),
    });

    // Will FAIL initially - accounts API not implemented
    expect(assetsResponse.status).toBe(201);

    const assetsAccount = await assetsResponse.json();
    expect(assetsAccount.account).toHaveProperty('id');
    expect(assetsAccount.account.code).toBe('1000');
    expect(assetsAccount.account.name).toBe('Assets');
    expect(assetsAccount.account.account_type).toBe('asset');

    // Step 2: Create child account (Current Assets)
    const currentAssetsData = {
      organization_id: organizationId,
      code: '1100',
      name: 'Current Assets',
      account_type: 'asset',
      parent_id: assetsAccount.account.id
    };

    const currentAssetsResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(currentAssetsData),
    });

    expect(currentAssetsResponse.status).toBe(201);

    const currentAssetsAccount = await currentAssetsResponse.json();
    expect(currentAssetsAccount.account.parent_id).toBe(assetsAccount.account.id);

    // Step 3: Create grandchild account (Cash)
    const cashAccountData = {
      organization_id: organizationId,
      code: '1110',
      name: 'Cash',
      account_type: 'asset',
      parent_id: currentAssetsAccount.account.id
    };

    const cashResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cashAccountData),
    });

    expect(cashResponse.status).toBe(201);

    const cashAccount = await cashResponse.json();
    expect(cashAccount.account.parent_id).toBe(currentAssetsAccount.account.id);
  });

  test('should retrieve hierarchical account tree', async () => {
    // Get all accounts for the organization
    const accountsResponse = await fetch(`${BASE_URL}/api/accounts?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(accountsResponse.status).toBe(200);

    const accountsData = await accountsResponse.json();
    expect(accountsData).toHaveProperty('accounts');
    expect(Array.isArray(accountsData.accounts)).toBe(true);

    // Find the Assets account (should be a parent)
    const assetsAccount = accountsData.accounts.find((acc: any) => acc.code === '1000');
    expect(assetsAccount).toBeDefined();
    expect(assetsAccount.children).toBeDefined();
    expect(Array.isArray(assetsAccount.children)).toBe(true);

    // Verify hierarchy structure
    const currentAssetsChild = assetsAccount.children.find((child: any) => child.code === '1100');
    expect(currentAssetsChild).toBeDefined();
    expect(currentAssetsChild.parent_id).toBe(assetsAccount.id);
  });

  test('should validate account hierarchy constraints', async () => {
    // First create a parent account
    const parentAccountData = {
      organization_id: organizationId,
      code: '2000',
      name: 'Liabilities',
      account_type: 'liability'
    };

    const parentResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(parentAccountData),
    });

    expect(parentResponse.status).toBe(201);
    const parentAccount = await parentResponse.json();

    // Try to create circular reference (parent pointing to itself)
    const circularUpdateData = {
      parent_id: parentAccount.account.id
    };

    const circularResponse = await fetch(`${BASE_URL}/api/accounts/${parentAccount.account.id}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(circularUpdateData),
    });

    // Should reject circular reference
    expect(circularResponse.status).toBe(400);

    const errorData = await circularResponse.json();
    expect(errorData.error.code).toBe('BUSINESS_RULE_VIOLATION');
    expect(errorData.error.message).toContain('circular');
  });

  test('should handle account type validation in hierarchy', async () => {
    // Create asset parent
    const assetParentData = {
      organization_id: organizationId,
      code: '1200',
      name: 'Non-Current Assets',
      account_type: 'asset'
    };

    const assetParentResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(assetParentData),
    });

    expect(assetParentResponse.status).toBe(201);
    const assetParent = await assetParentResponse.json();

    // Try to create liability child under asset parent (should be rejected)
    const invalidChildData = {
      organization_id: organizationId,
      code: '2100',
      name: 'Invalid Liability Child',
      account_type: 'liability',
      parent_id: assetParent.account.id
    };

    const invalidChildResponse = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidChildData),
    });

    // Should reject mismatched account types
    expect(invalidChildResponse.status).toBe(400);

    const errorData = await invalidChildResponse.json();
    expect(errorData.error.code).toBe('BUSINESS_RULE_VIOLATION');
    expect(errorData.error.message).toContain('account type');
  });

  test('should filter accounts by hierarchy level', async () => {
    // Get only top-level accounts (no parent)
    const topLevelResponse = await fetch(`${BASE_URL}/api/accounts?organization_id=${organizationId}&parent_id=null`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(topLevelResponse.status).toBe(200);

    const topLevelData = await topLevelResponse.json();
    expect(Array.isArray(topLevelData.accounts)).toBe(true);

    // All returned accounts should have no parent
    topLevelData.accounts.forEach((account: any) => {
      expect(account.parent_id).toBeNull();
    });
  });

  test('should update account hierarchy relationships', async () => {
    // Create accounts first
    const account1Data = {
      organization_id: organizationId,
      code: '3000',
      name: 'Equity',
      account_type: 'equity'
    };

    const account1Response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(account1Data),
    });

    expect(account1Response.status).toBe(201);
    const account1 = await account1Response.json();

    const account2Data = {
      organization_id: organizationId,
      code: '3100',
      name: 'Retained Earnings',
      account_type: 'equity'
    };

    const account2Response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(account2Data),
    });

    expect(account2Response.status).toBe(201);
    const account2 = await account2Response.json();

    // Update account2 to be child of account1
    const updateData = {
      parent_id: account1.account.id
    };

    const updateResponse = await fetch(`${BASE_URL}/api/accounts/${account2.account.id}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updateData),
    });

    expect(updateResponse.status).toBe(200);

    const updatedAccount = await updateResponse.json();
    expect(updatedAccount.account.parent_id).toBe(account1.account.id);
  });
});