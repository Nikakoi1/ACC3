/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [data-reliability, clarity-over-complexity]
 * @standards: [90%-test-coverage, precise-calculations]
 * @last-updated: 2025-09-23
 */

import {
  formatCurrency,
  parseCurrencyInput,
  validateCurrencyAmount,
  formatExchangeRate,
  calculateRateChange,
  sortCurrencies,
  getCurrencyOptions,
  addMoney,
  subtractMoney,
  multiplyMoney,
  divideMoney,
  getDefaultCurrency,
  calculateMultiCurrencyBalance,
  getBrowserCurrency,
} from '@/lib/utils/currency';

describe('lib/utils/currency', () => {
  test('formatCurrency supports compact and symbols', () => {
    const out = formatCurrency(12500, 'USD', { compact: true, showSymbol: true });
    expect(out).toMatch(/\$\s?12\.5K|\$\s?12K/);
  });

  test('formatCurrency can hide symbol and show code', () => {
    const out = formatCurrency(1000.5, 'USD', { showSymbol: false, showCode: true, locale: 'en-US' });
    expect(out).toMatch(/1,000\.50\sUSD/);
  });

  test('parseCurrencyInput handles mixed separators and symbols', () => {
    expect(parseCurrencyInput('$ 1,234.56', 'USD')).toBe(1234.56);
    expect(parseCurrencyInput('€1.234,50 EUR', 'EUR')).toBe(1234.5);
    expect(parseCurrencyInput('₾ 1 234,00 GEL', 'GEL')).toBe(1234);
    // Comma as thousands separator only
    expect(parseCurrencyInput('1,234', 'USD')).toBe(1234);
  });

  test('parseCurrencyInput returns null for invalid input', () => {
    expect(parseCurrencyInput('', 'USD')).toBeNull();
    expect(parseCurrencyInput('abc', 'USD')).toBeNull();
  });

  test('validateCurrencyAmount checks precision and code', () => {
    expect(validateCurrencyAmount(10.123, 'USD').isValid).toBe(false);
  // Note: validateCurrencyAmount checks precision against exact fractional representation.
  // 10.12 passes for USD (2 decimals)
  expect(validateCurrencyAmount(10.12, 'USD').isValid).toBe(true);
    expect(validateCurrencyAmount(100, 'US')).toEqual({ isValid: false, errors: expect.any(Array) });
    // Large amount bounds
    expect(validateCurrencyAmount(1e13, 'USD').isValid).toBe(false);
    // JPY zero-decimal acceptance
    expect(validateCurrencyAmount(10.0, 'JPY').isValid).toBe(true);
    // Invalid numbers
    expect(validateCurrencyAmount(Number.NaN, 'USD').isValid).toBe(false);
    expect(validateCurrencyAmount(Number.POSITIVE_INFINITY, 'USD').isValid).toBe(false);
  });

  test('formatExchangeRate and rate change helpers', () => {
    expect(formatExchangeRate(2.5, 'USD', 'GEL')).toBe('1 USD = 2.500000 GEL');
    const delta = calculateRateChange(2.6, 2.5);
    expect(delta.direction).toBe('up');
    expect(delta.change).toBeCloseTo(0.1);
  });

  test('formatExchangeRate can hide currencies and set precision', () => {
    expect(
      formatExchangeRate(1.234567, 'USD', 'EUR', { precision: 4, showCurrencies: false })
    ).toBe('1.2346');
  });

  test('calculateRateChange handles previousRate zero', () => {
    const delta = calculateRateChange(1.5, 0);
    expect(delta.percentChange).toBe(0);
    expect(delta.direction).toBe('up');
  });

  test('sortCurrencies prefers GEL, USD, EUR, GBP', () => {
  const sorted = sortCurrencies(['AUD', 'EUR', 'USD', 'GEL', 'CHF']);
  // GEL, USD, EUR should be first three; GBP absent in input, so the 4th should be the next alpha
  expect(sorted[0]).toBe('GEL');
  expect(sorted[1]).toBe('USD');
  expect(sorted[2]).toBe('EUR');
  });

  test('getCurrencyOptions exposes codes and symbols', () => {
    const options = getCurrencyOptions();
    const gel = options.find(o => o.value === 'GEL');
    expect(gel?.symbol).toBe('₾');
    // Ensure at least a few options exist
    expect(options.length).toBeGreaterThan(5);
  });

  test('money arithmetic respects rounding by currency', () => {
    const totals = addMoney([
      { amount: 10.105, currency: 'USD' },
      { amount: 0.105, currency: 'USD' },
    ]);
    // 10.105 -> 10.11, 0.105 -> 0.11, summed then rounded => 10.22
    expect(totals.USD).toBe(10.22);

    const diff = subtractMoney({ amount: 10, currency: 'USD' }, { amount: 3.335, currency: 'USD' });
    expect(diff).toEqual({ amount: 6.67, currency: 'USD' });

    const mul = multiplyMoney(100.125, 'USD', 2);
    expect(mul).toEqual({ amount: 200.25, currency: 'USD' });

    const div = divideMoney(100, 'USD', 4);
    expect(div).toEqual({ amount: 25, currency: 'USD' });
  });

  test('subtractMoney returns null for different currencies', () => {
    const out = subtractMoney({ amount: 10, currency: 'USD' }, { amount: 5, currency: 'EUR' });
    expect(out).toBeNull();
  });

  test('divideMoney throws on zero divisor', () => {
    expect(() => divideMoney(10, 'USD', 0)).toThrow('Cannot divide by zero');
  });

  test('getDefaultCurrency returns GEL', () => {
    expect(getDefaultCurrency()).toBe('GEL');
  });

  test('calculateMultiCurrencyBalance with base currency sets total to zero when no balances', async () => {
    const res = await calculateMultiCurrencyBalance('org-1', 'acct-1', 'GEL', new Date('2024-01-01'));
    expect(res.totalInBaseCurrency).toEqual({ currency: 'GEL', amount: 0, conversionDate: new Date('2024-01-01') });
  });

  test('getBrowserCurrency defaults to GEL when currency not detectable', () => {
    expect(getBrowserCurrency()).toBe('GEL');
  });
});
