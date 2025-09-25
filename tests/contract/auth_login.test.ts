/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: API contract validation, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';

// T038 - Contract test POST /api/auth/login
describe('POST /api/auth/login - Contract Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  beforeAll(async () => {
    // Setup test environment
    console.log('Setting up auth login contract tests...');
  });

  afterAll(async () => {
    // Cleanup
    console.log('Cleaning up auth login contract tests...');
  });

  test('should validate login request contract', async () => {
    const validRequest = {
      email: 'test@example.com',
      password: 'password123'
    };

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // This test MUST FAIL initially since API is not implemented
    expect(response.status).toBe(200);

    const responseData = await response.json();
    
    // Validate response contract structure
    expect(responseData).toHaveProperty('user');
    expect(responseData.user).toHaveProperty('id');
    expect(responseData.user).toHaveProperty('email');
    expect(responseData.user).toHaveProperty('full_name');
    expect(responseData.user).toHaveProperty('role');
    expect(responseData.user).toHaveProperty('language_preference');
    
    expect(responseData).toHaveProperty('access_token');
    expect(responseData).toHaveProperty('refresh_token');
    
    // Validate user role enum
    expect(['admin', 'accountant', 'user']).toContain(responseData.user.role);
    
    // Validate language preference enum
    expect(['en', 'ka']).toContain(responseData.user.language_preference);
  });

  test('should validate login request with missing email', async () => {
    const invalidRequest = {
      password: 'password123'
    };

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return validation error
    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error).toHaveProperty('code');
    expect(errorData.error).toHaveProperty('message');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
  });

  test('should validate login request with missing password', async () => {
    const invalidRequest = {
      email: 'test@example.com'
    };

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return validation error
    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
  });

  test('should validate login with invalid credentials', async () => {
    const invalidRequest = {
      email: 'nonexistent@example.com',
      password: 'wrongpassword'
    };

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    // Should return unauthorized error
    expect(response.status).toBe(401);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('UNAUTHORIZED');
  });

  test('should validate response headers', async () => {
    const validRequest = {
      email: 'test@example.com',
      password: 'password123'
    };

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // Validate standard response headers
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });
});