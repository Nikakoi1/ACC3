/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: API contract validation, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';

// T054 - Contract test GET /api/translations
describe('GET /api/translations - Contract Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  test('should validate translations list response contract', async () => {
    const organizationId = 'test-org-id';
    const response = await fetch(`${BASE_URL}/api/translations?organization_id=${organizationId}`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
    });

    // This test MUST FAIL initially since API is not implemented
    expect(response.status).toBe(200);

    const responseData = await response.json();
    
    // Validate response contract structure
    expect(responseData).toHaveProperty('translations');
    expect(Array.isArray(responseData.translations)).toBe(true);
    
    // If translations exist, validate structure
    if (responseData.translations.length > 0) {
      const translation = responseData.translations[0];
      expect(translation).toHaveProperty('id');
      expect(translation).toHaveProperty('term_key');
      expect(translation).toHaveProperty('english_text');
      expect(translation).toHaveProperty('context');
      expect(translation).toHaveProperty('is_system_term');
      
      // Georgian text is optional
      if (translation.georgian_text) {
        expect(typeof translation.georgian_text).toBe('string');
      }
      
      expect(typeof translation.is_system_term).toBe('boolean');
    }
  });

  test('should validate context filter', async () => {
    const organizationId = 'test-org-id';
    const response = await fetch(`${BASE_URL}/api/translations?organization_id=${organizationId}&context=accounts`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
    });

    expect(response.status).toBe(200);
  });

  test('should validate missing Georgian filter', async () => {
    const organizationId = 'test-org-id';
    const response = await fetch(`${BASE_URL}/api/translations?organization_id=${organizationId}&missing_georgian=true`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
    });

    expect(response.status).toBe(200);
  });
});

// T055 - Contract test PUT /api/translations/[id]
describe('PUT /api/translations/[id] - Contract Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  test('should validate update translation request contract', async () => {
    const translationId = 'test-translation-id';
    const validRequest = {
      georgian_text: 'განახლებული ქართული ტექსტი'
    };

    const response = await fetch(`${BASE_URL}/api/translations/${translationId}`, {
      method: 'PUT',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    // This test MUST FAIL initially since API is not implemented
    expect(response.status).toBe(200);

    const responseData = await response.json();
    
    // Validate response contract structure
    expect(responseData).toHaveProperty('translation');
    expect(responseData.translation).toHaveProperty('id');
    expect(responseData.translation).toHaveProperty('term_key');
    expect(responseData.translation).toHaveProperty('english_text');
    expect(responseData.translation).toHaveProperty('georgian_text');
    
    // Validate returned data includes updates
    expect(responseData.translation.georgian_text).toBe(validRequest.georgian_text);
    expect(responseData.translation.id).toBe(translationId);
  });

  test('should validate translation not found', async () => {
    const nonExistentId = 'non-existent-id';
    const validRequest = {
      georgian_text: 'ტექსტი'
    };

    const response = await fetch(`${BASE_URL}/api/translations/${nonExistentId}`, {
      method: 'PUT',
      headers: {
        'Authorization': 'Bearer valid_access_token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validRequest),
    });

    expect(response.status).toBe(404);
    
    const errorData = await response.json();
    expect(errorData).toHaveProperty('error');
    expect(errorData.error.code).toBe('NOT_FOUND');
  });
});