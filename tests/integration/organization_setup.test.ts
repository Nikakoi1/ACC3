/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Security & Access Control, Data Reliability, Clarity Over Complexity
 * @standards: Integration testing, 90% test coverage
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T059 - Integration test organization setup and navigation
describe('Organization Setup and Navigation - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  
  beforeAll(async () => {
    console.log('Setting up organization setup integration tests...');
    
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
  });

  afterAll(async () => {
    console.log('Cleaning up organization setup integration tests...');
  });

  beforeEach(async () => {
    // Clear any organization state
    sessionStorage.clear();
  });

  test('should complete organization creation workflow', async () => {
    const organizationData = {
      name: 'Test Company Ltd',
      functional_currency: 'USD',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    // Step 1: Create organization
    const createResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(organizationData),
    });

    // Will FAIL initially - organization API not implemented
    expect(createResponse.status).toBe(201);

    const createdOrg = await createResponse.json();
    expect(createdOrg.organization).toHaveProperty('id');
    expect(createdOrg.organization.name).toBe(organizationData.name);
    expect(createdOrg.organization.functional_currency).toBe(organizationData.functional_currency);

    // Step 2: Verify organization appears in list
    const listResponse = await fetch(`${BASE_URL}/api/organizations`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(listResponse.status).toBe(200);
    const orgList = await listResponse.json();
    expect(orgList.organizations).toContainEqual(
      expect.objectContaining({
        id: createdOrg.organization.id,
        name: organizationData.name
      })
    );
  });

  test('should navigate to onboarding flow for new organization', async () => {
    // Access onboarding page
    const onboardingResponse = await fetch(`${BASE_URL}/onboarding`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });

    expect(onboardingResponse.status).toBe(200);

    // The onboarding page should be accessible and contain organization setup form
    const pageContent = await onboardingResponse.text();
    expect(pageContent).toContain('organization');
    expect(pageContent).toContain('functional_currency');
  });

  test('should validate organization dashboard access', async () => {
    // Create organization first
    const organizationData = {
      name: 'Dashboard Test Org',
      functional_currency: 'GEL',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    const createResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(organizationData),
    });

    expect(createResponse.status).toBe(201);
    const createdOrg = await createResponse.json();

    // Access dashboard for the organization
    const dashboardResponse = await fetch(`${BASE_URL}/dashboard?org=${createdOrg.organization.id}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });

    expect(dashboardResponse.status).toBe(200);
  });

  test('should handle organization switching', async () => {
    // Create first organization
    const org1Data = {
      name: 'First Organization',
      functional_currency: 'USD',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    const createOrg1Response = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(org1Data),
    });

    expect(createOrg1Response.status).toBe(201);
    const org1 = await createOrg1Response.json();

    // Create second organization
    const org2Data = {
      name: 'Second Organization',
      functional_currency: 'EUR',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    const createOrg2Response = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(org2Data),
    });

    expect(createOrg2Response.status).toBe(201);
    const org2 = await createOrg2Response.json();

    // Test switching between organizations
    const switchResponse = await fetch(`${BASE_URL}/api/user/switch-organization`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ organization_id: org2.organization.id }),
    });

    // Will FAIL initially - organization switching API not implemented
    expect(switchResponse.status).toBe(200);

    const switchResult = await switchResponse.json();
    expect(switchResult.current_organization_id).toBe(org2.organization.id);
  });

  test('should validate organization permissions', async () => {
    // Create organization as admin
    const orgData = {
      name: 'Permission Test Org',
      functional_currency: 'USD',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    const createResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orgData),
    });

    expect(createResponse.status).toBe(201);
    const createdOrg = await createResponse.json();

    // Verify user has admin role for the organization
    const permissionsResponse = await fetch(`${BASE_URL}/api/organizations/${createdOrg.organization.id}/permissions`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });

    // Will FAIL initially - permissions API not implemented
    expect(permissionsResponse.status).toBe(200);

    const permissions = await permissionsResponse.json();
    expect(permissions.role).toBe('admin');
    expect(permissions.permissions).toContain('create_accounts');
    expect(permissions.permissions).toContain('create_journal_entries');
  });

  test('should handle navigation between modules', async () => {
    // Create organization first
    const orgData = {
      name: 'Navigation Test Org',
      functional_currency: 'USD',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    };

    const createResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orgData),
    });

    expect(createResponse.status).toBe(201);
    const createdOrg = await createResponse.json();

    // Test navigation to different modules
    const modules = ['dashboard', 'bookkeeping', 'operations', 'reporting', 'settings'];

    for (const module of modules) {
      const moduleResponse = await fetch(`${BASE_URL}/${module}?org=${createdOrg.organization.id}`, {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });

      // Each module should be accessible
      expect(moduleResponse.status).toBe(200);
    }
  });
});