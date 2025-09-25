/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [frontend|testing]
 * @principles: [Clarity Over Complexity, Accessibility]
 * @standards: [Playwright smoke test]
 * @last-updated: 2025-09-23
 */

import { test, expect } from '@playwright/test';

test('Journal Entries page smoke test: no "Error fetching journal entries" console errors', async ({ page }, testInfo) => {
  const base = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3001';
  const url = `${base}/(bookkeeping)/journal-entries`;

  const consoleMessages: Array<{ type: string; text: string }> = [];
  page.on('console', (msg) => {
    consoleMessages.push({ type: msg.type(), text: msg.text() });
  });

  // Navigate to the page and wait for network activity to settle.
  await page.goto(url, { waitUntil: 'networkidle' });

  // Allow a short buffer for background fetches triggered by the page.
  await page.waitForTimeout(1000);

  // Save a screenshot to the Playwright output directory for inspection.
  const screenshotPath = testInfo.outputPath('journal-entries-smoke.png');
  await page.screenshot({ path: screenshotPath, fullPage: true });

  // Check collected console messages for the specific error we saw earlier.
  const errors = consoleMessages.filter((m) => m.type === 'error' && m.text.includes('Error fetching journal entries'));

  expect(errors.length, `Found console messages: ${JSON.stringify(consoleMessages, null, 2)}`).toBe(0);
});
