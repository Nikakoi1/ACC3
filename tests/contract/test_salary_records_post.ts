/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: API contract validation, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';

// T049 - Contract test POST /api/salary-records
describe('POST /api/salary-records - Contract Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  beforeAll(async () => {
    console.log('Setting up salary records POST contract tests...');
  });

  afterAll(async () => {
    console.log('Cleaning up salary records POST contract tests...');
  });

  test('should validate create salary record request contract', async () => {
    const validRequest = {
      organization_id: 'test-org-id',
      employee_id: 'test-employee-id',
      pay_period_start: '2025-09-01',
      pay_period_end: '2025-09-30',
      gross_salary: 5000,
      deductions: 500,
      currency: 'USD'
    };

    const response = await fetch(`${BASE_URL}/api/salary-records`, {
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
    expect(responseData).toHaveProperty('salary_record');
    expect(responseData.salary_record).toHaveProperty('id');
    expect(responseData.salary_record).toHaveProperty('employee');
    expect(responseData.salary_record).toHaveProperty('gross_salary');
    expect(responseData.salary_record).toHaveProperty('deductions');
    expect(responseData.salary_record).toHaveProperty('net_salary');
    expect(responseData.salary_record).toHaveProperty('status');
    
    // Validate employee nested object
    expect(responseData.salary_record.employee).toHaveProperty('first_name');
    expect(responseData.salary_record.employee).toHaveProperty('last_name');
    expect(responseData.salary_record.employee).toHaveProperty('employee_code');
    
    // Validate calculations
    expect(responseData.salary_record.gross_salary).toBe(validRequest.gross_salary);
    expect(responseData.salary_record.deductions).toBe(validRequest.deductions);
    expect(responseData.salary_record.net_salary).toBe(4500); // 5000 - 500
    expect(responseData.salary_record.status).toBe('calculated');
  });

  test('should validate missing required fields', async () => {
    const invalidRequest = {
      organization_id: 'test-org-id',
      employee_id: 'test-employee-id',
      // Missing required fields
    };

    const response = await fetch(`${BASE_URL}/api/salary-records`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
  });

  test('should validate invalid date range', async () => {
    const invalidRequest = {
      organization_id: 'test-org-id',
      employee_id: 'test-employee-id',
      pay_period_start: '2025-09-30',
      pay_period_end: '2025-09-01', // End before start
      gross_salary: 5000,
      deductions: 500,
      currency: 'USD'
    };

    const response = await fetch(`${BASE_URL}/api/salary-records`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invalidRequest),
    });

    expect(response.status).toBe(400);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('VALIDATION_ERROR');
    expect(errorData.error.message).toContain('period');
  });
});