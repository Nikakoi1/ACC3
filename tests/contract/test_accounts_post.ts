/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability, Double-Entry Integrity
 * @standards: API contract validation, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';

// T043 - Contract test POST /api/accounts
describe('POST /api/accounts - Contract Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  beforeAll(async () => {
    // Setup test environment
    console.log('Setting up accounts POST contract tests...');
  });

  afterAll(async () => {
    // Cleanup
    console.log('Cleaning up accounts POST contract tests...');
  });

  test('should validate create account request contract', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      code: '1000',
      name: 'Cash',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // This test MUST FAIL initially since API is not implemented
    expect(response.status).toBe(201);

    const responseData = await response.json();
    
    // Validate response contract structure
    expect(responseData).toHaveProperty('account');
    expect(responseData.account).toHaveProperty('id');
    expect(responseData.account).toHaveProperty('code');
    expect(responseData.account).toHaveProperty('name');
    expect(responseData.account).toHaveProperty('account_type');
    expect(responseData.account).toHaveProperty('is_active');
    
    // Validate returned data matches request
    expect(responseData.account.code).toBe(validRequest.code);
    expect(responseData.account.name).toBe(validRequest.name);
    expect(responseData.account.account_type).toBe(validRequest.account_type);
    expect(responseData.account.is_active).toBe(true);
    
    // Validate ID is UUID format
    expect(responseData.account.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  test('should validate create account with Georgian translation', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      code: '1001',
      name: 'Bank Account',
      name_ka: 'საბანკო ანგარიში',
      account_type: 'asset',
      description: 'Main bank account',
      description_ka: 'მთავარი საბანკო ანგარიში'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    expect(response.status).toBe(201);

    const responseData = await response.json();
    expect(responseData.account.name_ka).toBe(validRequest.name_ka);
  });

  test('should validate create account with parent hierarchy', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      code: '1100',
      name: 'Current Assets',
      account_type: 'asset',
      parent_id: 'parent-account-id'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    expect(response.status).toBe(201);

    const responseData = await response.json();
    expect(responseData.account.parent_id).toBe(validRequest.parent_id);
  });

  test('should validate create account with missing organization_id', async () => {
    const invalidRequest = {
      code: '1000',
      name: 'Cash',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return validation error
    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
    expect(errorData.error.message).toContain('organization_id');
  });

  test('should validate create account with missing code', async () => {
    const invalidRequest = {
      organization_id: 'test-org-id',
      name: 'Cash',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return validation error
    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
    expect(errorData.error.message).toContain('code');
  });

  test('should validate create account with invalid account_type', async () => {
    const invalidRequest = {
      organization_id: 'test-org-id',
      code: '1000',
      name: 'Cash',
      account_type: 'invalid_type'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return validation error
    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
    expect(errorData.error.message).toContain('account_type');
  });

  test('should validate duplicate account code', async () => {
    const duplicateRequest = {
      organization_id: 'test-org-id',
      code: 'DUPLICATE',
      name: 'Duplicate Account',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(duplicateRequest),
    });

    // Should return duplicate resource error
    expect(response.status).toBe(409);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('DUPLICATE_RESOURCE');
  });

  test('should validate unauthorized access', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      code: '1000',
      name: 'Cash',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // Should return unauthorized error
    expect(response.status).toBe(401);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('UNAUTHORIZED');
  });

  test('should validate response headers', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      code: '1000',
      name: 'Cash',
      account_type: 'asset'
    };

    const response = await fetch(`${BASE_URL}/api/accounts`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // Validate standard response headers
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });
});