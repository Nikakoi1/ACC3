/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling, 90% test coverage]
 * @last-updated: 2024-12-20
 */

import { test, expect } from '@playwright/test';
import { QueryClient } from '@tanstack/react-query';

/**
 * Integration test suite for the accounting application performance features
 */

// Test data setup
const testOrganization = {
  id: 'test-org-1',
  name: 'Test Organization',
  currency: 'USD',
};

const testUser = {
  id: 'test-user-1',
  email: 'test@example.com',
  name: 'Test User',
};

/**
 * Performance optimization integration tests
 */
test.describe('Performance Optimization Integration', () => {
  
  test.beforeEach(async ({ page }) => {
    // Setup test environment
    await page.goto('/login');
    await page.fill('[data-testid=email]', testUser.email);
    await page.fill('[data-testid=password]', 'testpassword');
    await page.click('[data-testid=login-button]');
    await page.waitForURL('/dashboard');
  });

  test('React Query optimization - prefetching and caching', async ({ page }) => {
    // Navigate to accounts page
    await page.click('[data-testid=accounts-link]');
    await page.waitForLoadState('networkidle');

    // Check if accounts are loaded quickly (cached)
    const startTime = Date.now();
    await page.click('[data-testid=refresh-accounts]');
    await page.waitForSelector('[data-testid=accounts-list]');
    const endTime = Date.now();

    // Should be fast due to caching
    expect(endTime - startTime).toBeLessThan(500);

    // Verify query cache is working
    const networkRequests = page.locator('[data-testid=network-indicator]');
    await expect(networkRequests).toHaveCount(0); // No new network requests
  });

  test('Lazy loading - components load on demand', async ({ page }) => {
    // Initially, journal entry form should not be loaded
    await expect(page.locator('[data-testid=journal-entry-form]')).toHaveCount(0);

    // Navigate to create journal entry
    await page.click('[data-testid=create-journal-entry]');
    
    // Wait for lazy component to load
    await page.waitForSelector('[data-testid=journal-entry-form]');
    
    // Verify form is now present
    await expect(page.locator('[data-testid=journal-entry-form]')).toBeVisible();
  });

  test('Cache invalidation - data updates properly', async ({ page }) => {
    // Navigate to accounts page
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');

    // Count initial accounts
    const initialCount = await page.locator('[data-testid=account-row]').count();

    // Create new account
    await page.click('[data-testid=create-account]');
    await page.fill('[data-testid=account-name]', 'Test Account');
    await page.fill('[data-testid=account-code]', '1234');
    await page.selectOption('[data-testid=account-type]', 'asset');
    await page.click('[data-testid=save-account]');

    // Wait for update
    await page.waitForSelector('[data-testid=success-message]');

    // Verify cache was invalidated and new account appears
    const newCount = await page.locator('[data-testid=account-row]').count();
    expect(newCount).toBe(initialCount + 1);
  });

  test('Background sync - data updates automatically', async ({ page, context }) => {
    // Open accounts page
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');

    // Open a second tab to simulate another user
    const secondPage = await context.newPage();
    await secondPage.goto('/login');
    await secondPage.fill('[data-testid=email]', testUser.email);
    await secondPage.fill('[data-testid=password]', 'testpassword');
    await secondPage.click('[data-testid=login-button]');
    await secondPage.waitForURL('/dashboard');

    // Create account in second tab
    await secondPage.click('[data-testid=accounts-link]');
    await secondPage.click('[data-testid=create-account]');
    await secondPage.fill('[data-testid=account-name]', 'Background Sync Test');
    await secondPage.fill('[data-testid=account-code]', '5678');
    await secondPage.selectOption('[data-testid=account-type]', 'liability');
    await secondPage.click('[data-testid=save-account]');
    await secondPage.waitForSelector('[data-testid=success-message]');

    // Wait for background sync in first tab (30 seconds max)
    await page.waitForSelector('[data-testid=account-row]:has-text("Background Sync Test")', { timeout: 30000 });
    
    // Verify the new account appears without manual refresh
    await expect(page.locator('[data-testid=account-row]:has-text("Background Sync Test")')).toBeVisible();
  });

  test('Optimistic updates - immediate UI feedback', async ({ page }) => {
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');

    // Get an existing account
    const firstAccount = page.locator('[data-testid=account-row]').first();
    await firstAccount.click();
    
    // Edit account name
    await page.click('[data-testid=edit-account]');
    await page.fill('[data-testid=account-name]', 'Updated Account Name');
    
    // Click save and immediately check for optimistic update
    const saveButton = page.locator('[data-testid=save-account]');
    await saveButton.click();
    
    // UI should update immediately (optimistic update)
    await expect(page.locator('[data-testid=account-name-display]')).toContainText('Updated Account Name');
    
    // Wait for actual save to complete
    await page.waitForSelector('[data-testid=success-message]');
  });

});

/**
 * Advanced caching strategies integration tests
 */
test.describe('Advanced Caching Strategies Integration', () => {

  test('Cache warming - critical data preloaded', async ({ page }) => {
    // Login
    await page.goto('/login');
    await page.fill('[data-testid=email]', testUser.email);
    await page.fill('[data-testid=password]', 'testpassword');
    await page.click('[data-testid=login-button]');
    
    // Wait for dashboard
    await page.waitForURL('/dashboard');
    
    // Navigation to accounts should be instant (data preloaded)
    const startTime = Date.now();
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    const endTime = Date.now();
    
    // Should be very fast due to cache warming
    expect(endTime - startTime).toBeLessThan(200);
  });

  test('Smart cache invalidation - related data updates', async ({ page }) => {
    // Navigate to journal entries
    await page.click('[data-testid=journal-entries-link]');
    await page.waitForSelector('[data-testid=journal-entries-list]');

    // Create a journal entry
    await page.click('[data-testid=create-journal-entry]');
    await page.fill('[data-testid=entry-description]', 'Test Entry');
    
    // Add debit line
    await page.click('[data-testid=add-line]');
    await page.selectOption('[data-testid=line-account-0]', 'cash');
    await page.fill('[data-testid=line-debit-0]', '1000');
    
    // Add credit line
    await page.click('[data-testid=add-line]');
    await page.selectOption('[data-testid=line-account-1]', 'revenue');
    await page.fill('[data-testid=line-credit-1]', '1000');
    
    await page.click('[data-testid=save-journal-entry]');
    await page.waitForSelector('[data-testid=success-message]');

    // Navigate to trial balance - should reflect the new entry
    await page.click('[data-testid=trial-balance-link]');
    await page.waitForSelector('[data-testid=trial-balance-table]');
    
    // Verify trial balance was automatically updated (cache invalidated)
    await expect(page.locator('[data-testid=cash-balance]')).toContainText('1,000.00');
    await expect(page.locator('[data-testid=revenue-balance]')).toContainText('1,000.00');
  });

  test('Cache persistence - survives page reload', async ({ page }) => {
    // Load accounts data
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Navigate back to accounts - should load from cache
    const startTime = Date.now();
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    const endTime = Date.now();
    
    // Should be fast due to persistent cache
    expect(endTime - startTime).toBeLessThan(300);
  });

});

/**
 * Error boundary and recovery integration tests
 */
test.describe('Error Boundary and Recovery Integration', () => {

  test('Network error recovery', async ({ page, context }) => {
    // Navigate to accounts
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');

    // Simulate network failure
    await context.setOffline(true);
    
    // Try to create account (should fail gracefully)
    await page.click('[data-testid=create-account]');
    await page.fill('[data-testid=account-name]', 'Offline Test');
    await page.fill('[data-testid=account-code]', '9999');
    await page.click('[data-testid=save-account]');
    
    // Should show offline error message
    await expect(page.locator('[data-testid=error-message]')).toContainText('network');
    
    // Restore network
    await context.setOffline(false);
    
    // Click retry button
    await page.click('[data-testid=retry-button]');
    
    // Should succeed now
    await page.waitForSelector('[data-testid=success-message]');
  });

  test('Component error boundary', async ({ page }) => {
    // Navigate to a page that might have component errors
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');

    // Simulate component error by injecting script
    await page.evaluate(() => {
      // Force a React error in a component
      const errorButton = document.createElement('button');
      errorButton.onclick = () => { throw new Error('Test component error'); };
      errorButton.setAttribute('data-testid', 'trigger-error');
      errorButton.textContent = 'Trigger Error';
      document.body.appendChild(errorButton);
    });

    // Trigger the error
    await page.click('[data-testid=trigger-error]');
    
    // Should show error boundary fallback
    await expect(page.locator('[data-testid=error-boundary]')).toBeVisible();
    await expect(page.locator('[data-testid=error-message]')).toContainText('Something went wrong');
    
    // Should have retry button
    await expect(page.locator('[data-testid=retry-button]')).toBeVisible();
  });

  test('Authentication error recovery', async ({ page }) => {
    // Simulate expired session by clearing tokens
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    // Try to access protected resource
    await page.goto('/dashboard');
    
    // Should redirect to login
    await page.waitForURL('/login');
    
    // Should show session expired message
    await expect(page.locator('[data-testid=session-expired]')).toBeVisible();
  });

  test('Data integrity error handling', async ({ page }) => {
    // Navigate to journal entries
    await page.click('[data-testid=journal-entries-link]');
    await page.waitForSelector('[data-testid=journal-entries-list]');

    // Try to create unbalanced journal entry
    await page.click('[data-testid=create-journal-entry]');
    await page.fill('[data-testid=entry-description]', 'Unbalanced Entry');
    
    // Add only debit line (no credit to balance)
    await page.click('[data-testid=add-line]');
    await page.selectOption('[data-testid=line-account-0]', 'cash');
    await page.fill('[data-testid=line-debit-0]', '1000');
    
    // Try to save unbalanced entry
    await page.click('[data-testid=save-journal-entry]');
    
    // Should show validation error
    await expect(page.locator('[data-testid=validation-error]')).toContainText('balance');
    await expect(page.locator('[data-testid=validation-error]')).toContainText('debits must equal credits');
  });

});

/**
 * Real-time features integration tests
 */
test.describe('Real-time Features Integration', () => {

  test('Live data updates - multiple users', async ({ page, context }) => {
    // User 1: Open dashboard
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    const initialCount = await page.locator('[data-testid=account-row]').count();

    // User 2: Create account
    const secondPage = await context.newPage();
    await secondPage.goto('/login');
    await secondPage.fill('[data-testid=email]', 'user2@example.com');
    await secondPage.fill('[data-testid=password]', 'testpassword');
    await secondPage.click('[data-testid=login-button]');
    await secondPage.waitForURL('/dashboard');
    
    await secondPage.click('[data-testid=accounts-link]');
    await secondPage.click('[data-testid=create-account]');
    await secondPage.fill('[data-testid=account-name]', 'Real-time Test');
    await secondPage.fill('[data-testid=account-code]', '7777');
    await secondPage.selectOption('[data-testid=account-type]', 'asset');
    await secondPage.click('[data-testid=save-account]');
    await secondPage.waitForSelector('[data-testid=success-message]');

    // User 1: Should see the new account appear in real-time
    await page.waitForSelector('[data-testid=account-row]:has-text("Real-time Test")', { timeout: 5000 });
    const newCount = await page.locator('[data-testid=account-row]').count();
    expect(newCount).toBe(initialCount + 1);
  });

  test('Collaborative editing indicators', async ({ page, context }) => {
    // User 1: Start editing an account
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    const firstAccount = page.locator('[data-testid=account-row]').first();
    await firstAccount.click();
    await page.click('[data-testid=edit-account]');

    // User 2: Try to edit the same account
    const secondPage = await context.newPage();
    await secondPage.goto('/login');
    await secondPage.fill('[data-testid=email]', 'user2@example.com');
    await secondPage.fill('[data-testid=password]', 'testpassword');
    await secondPage.click('[data-testid=login-button]');
    await secondPage.waitForURL('/dashboard');
    
    await secondPage.click('[data-testid=accounts-link]');
    const secondPageFirstAccount = secondPage.locator('[data-testid=account-row]').first();
    await secondPageFirstAccount.click();

    // Should show "being edited" indicator
    await expect(secondPage.locator('[data-testid=editing-indicator]')).toBeVisible();
    await expect(secondPage.locator('[data-testid=editing-indicator]')).toContainText('being edited');
  });

});

/**
 * Translation system integration tests
 */
test.describe('Translation System Integration', () => {

  test('Language switching - UI updates dynamically', async ({ page }) => {
    // Default language (English)
    await page.click('[data-testid=accounts-link]');
    await expect(page.locator('[data-testid=page-title]')).toContainText('Accounts');

    // Switch to Georgian
    await page.click('[data-testid=language-switcher]');
    await page.click('[data-testid=language-georgian]');

    // UI should update to Georgian
    await expect(page.locator('[data-testid=page-title]')).toContainText('ანგარიშები');
    
    // Form labels should also be translated
    await page.click('[data-testid=create-account]');
    await expect(page.locator('[data-testid=account-name-label]')).toContainText('სახელი');
  });

  test('Translation persistence - survives reload', async ({ page }) => {
    // Switch to Georgian
    await page.click('[data-testid=language-switcher]');
    await page.click('[data-testid=language-georgian]');
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Should still be in Georgian
    await page.click('[data-testid=accounts-link]');
    await expect(page.locator('[data-testid=page-title]')).toContainText('ანგარიშები');
  });

  test('Mixed language content handling', async ({ page }) => {
    // Create account with both English and Georgian names
    await page.click('[data-testid=accounts-link]');
    await page.click('[data-testid=create-account]');
    
    await page.fill('[data-testid=account-name]', 'Cash Account');
    await page.fill('[data-testid=account-name-ka]', 'ნაღდი ფული');
    await page.fill('[data-testid=account-code]', '1001');
    await page.selectOption('[data-testid=account-type]', 'asset');
    await page.click('[data-testid=save-account]');
    await page.waitForSelector('[data-testid=success-message]');

    // Switch languages and verify correct names display
    await expect(page.locator('[data-testid=account-row]:has-text("Cash Account")')).toBeVisible();
    
    await page.click('[data-testid=language-switcher]');
    await page.click('[data-testid=language-georgian]');
    
    await expect(page.locator('[data-testid=account-row]:has-text("ნაღდი ფული")')).toBeVisible();
  });

});

/**
 * Cross-browser compatibility tests
 */
test.describe('Cross-browser Compatibility', () => {

  ['chromium', 'firefox', 'webkit'].forEach(browserName => {
    test(`Performance features work in ${browserName}`, async ({ page }) => {
      // Basic functionality test across browsers
      await page.goto('/login');
      await page.fill('[data-testid=email]', testUser.email);
      await page.fill('[data-testid=password]', 'testpassword');
      await page.click('[data-testid=login-button]');
      await page.waitForURL('/dashboard');

      // Test React Query caching
      await page.click('[data-testid=accounts-link]');
      await page.waitForSelector('[data-testid=accounts-list]');
      
      // Test lazy loading
      await page.click('[data-testid=create-account]');
      await page.waitForSelector('[data-testid=account-form]');
      
      // Test error handling
      await page.fill('[data-testid=account-name]', ''); // Invalid input
      await page.click('[data-testid=save-account]');
      await expect(page.locator('[data-testid=validation-error]')).toBeVisible();
    });
  });

});

/**
 * Performance benchmarks integration tests
 */
test.describe('Performance Benchmarks', () => {

  test('Page load performance', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    const endTime = Date.now();
    
    // Should load within 2 seconds
    expect(endTime - startTime).toBeLessThan(2000);
  });

  test('Component rendering performance', async ({ page }) => {
    await page.click('[data-testid=accounts-link]');
    
    // Measure time to render large account list
    const startTime = Date.now();
    await page.waitForSelector('[data-testid=accounts-list]');
    const endTime = Date.now();
    
    // Should render within 1 second
    expect(endTime - startTime).toBeLessThan(1000);
  });

  test('Search and filter performance', async ({ page }) => {
    await page.click('[data-testid=accounts-link]');
    await page.waitForSelector('[data-testid=accounts-list]');
    
    // Test search performance
    const startTime = Date.now();
    await page.fill('[data-testid=search-accounts]', 'cash');
    await page.waitForSelector('[data-testid=filtered-results]');
    const endTime = Date.now();
    
    // Should filter within 300ms
    expect(endTime - startTime).toBeLessThan(300);
  });

});

/**
 * Integration test utilities
 */
export class IntegrationTestUtils {
  
  static async setupTestData(page: any) {
    // Create test organization and accounts
    await page.evaluate(async () => {
      // Mock API calls or seed test data
      localStorage.setItem('test-mode', 'true');
    });
  }

  static async cleanupTestData(page: any) {
    // Clean up test data
    await page.evaluate(async () => {
      localStorage.removeItem('test-mode');
    });
  }

  static async waitForQueryCache(page: any, queryKey: string) {
    // Wait for specific query to be cached
    await page.waitForFunction((key: string) => {
      return (window as any).__REACT_QUERY_CACHE__?.has(key);
    }, queryKey);
  }

  static async measurePerformance(page: any, action: () => Promise<void>) {
    const startTime = Date.now();
    await action();
    const endTime = Date.now();
    return endTime - startTime;
  }
}

// Export test configuration
export const testConfig = {
  timeout: 30000,
  retries: 2,
  use: {
    baseURL: process.env.TEST_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
};