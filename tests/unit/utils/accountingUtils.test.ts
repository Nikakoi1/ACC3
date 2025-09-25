/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|testing
 * @principles: Data Reliability, Clarity Over Complexity
 * @standards: 90% test coverage, precision validation, edge case testing
 * @last-updated: 2025-09-22
 */

import {
  formatCurrency,
  parseCurrency,
  calculateBalance,
  validateJournalEntryBalance,
  calculateDepreciation,
  formatPercentage,
  parsePercentage,
  roundToAccountingPrecision,
  isDebitAccount,
  isCreditAccount,
  getAccountTypeBalance,
  calculateRunningBalance
} from '@/lib/utils/accounting';

describe('Accounting Utilities', () => {
  describe('Currency formatting and parsing', () => {
    it('should format currency with default settings', () => {
      expect(formatCurrency(1234.56)).toBe('$1,234.56');
      expect(formatCurrency(0)).toBe('$0.00');
      expect(formatCurrency(-500.75)).toBe('-$500.75');
    });

    it('should format currency with custom currency code', () => {
      expect(formatCurrency(1000, 'EUR')).toBe('€1,000.00');
      // GEL currency formatting varies by system, so just check it contains the amount
      expect(formatCurrency(1000, 'GEL')).toMatch(/1,000.00/);
      expect(formatCurrency(1000, 'JPY')).toBe('¥1,000.00'); // JPY shows decimals with forced precision
    });

    it('should format currency with custom precision', () => {
      expect(formatCurrency(1234.5678, 'USD', 4)).toBe('$1,234.5678');
      expect(formatCurrency(1234.5, 'USD', 0)).toBe('$1,235');
    });

    it('should handle very large numbers', () => {
      expect(formatCurrency(1234567890.12)).toBe('$1,234,567,890.12');
    });

    it('should handle very small numbers', () => {
      expect(formatCurrency(0.01)).toBe('$0.01');
      expect(formatCurrency(0.001)).toBe('$0.00');
    });

    it('should parse currency strings correctly', () => {
      expect(parseCurrency('$1,234.56')).toBe(1234.56);
      expect(parseCurrency('€1,000.00')).toBe(1000);
      expect(parseCurrency('-$500.75')).toBe(-500.75);
      expect(parseCurrency('1234.56')).toBe(1234.56);
    });

    it('should handle invalid currency strings', () => {
      expect(parseCurrency('')).toBe(0);
      expect(parseCurrency('invalid')).toBe(0);
      expect(parseCurrency('$abc')).toBe(0);
    });
  });

  describe('Balance calculations', () => {
    it('should calculate balance for debit accounts', () => {
      const transactions = [
        { amount: 1000, type: 'debit' as const },
        { amount: 500, type: 'credit' as const },
        { amount: 300, type: 'debit' as const }
      ];
      
      expect(calculateBalance(transactions, 'asset')).toBe(800); // 1000 - 500 + 300
    });

    it('should calculate balance for credit accounts', () => {
      const transactions = [
        { amount: 1000, type: 'credit' as const },
        { amount: 200, type: 'debit' as const },
        { amount: 500, type: 'credit' as const }
      ];
      
      expect(calculateBalance(transactions, 'liability')).toBe(1300); // 1000 - 200 + 500
    });

    it('should handle empty transaction list', () => {
      expect(calculateBalance([], 'asset')).toBe(0);
      expect(calculateBalance([], 'liability')).toBe(0);
    });

    it('should handle zero amounts', () => {
      const transactions = [
        { amount: 0, type: 'debit' as const },
        { amount: 100, type: 'credit' as const }
      ];
      
      expect(calculateBalance(transactions, 'asset')).toBe(-100);
    });
  });

  describe('Journal entry validation', () => {
    it('should validate balanced journal entries', () => {
      const lines = [
        { account_id: '1', debit_amount: 1000, credit_amount: 0 },
        { account_id: '2', debit_amount: 0, credit_amount: 1000 }
      ];
      
      expect(validateJournalEntryBalance(lines)).toBe(true);
    });

    it('should reject unbalanced journal entries', () => {
      const lines = [
        { account_id: '1', debit_amount: 1000, credit_amount: 0 },
        { account_id: '2', debit_amount: 0, credit_amount: 500 }
      ];
      
      expect(validateJournalEntryBalance(lines)).toBe(false);
    });

    it('should handle complex multi-line entries', () => {
      const lines = [
        { account_id: '1', debit_amount: 500, credit_amount: 0 },
        { account_id: '2', debit_amount: 300, credit_amount: 0 },
        { account_id: '3', debit_amount: 0, credit_amount: 400 },
        { account_id: '4', debit_amount: 0, credit_amount: 400 }
      ];
      
      expect(validateJournalEntryBalance(lines)).toBe(true);
    });

    it('should handle floating point precision issues', () => {
      const lines = [
        { account_id: '1', debit_amount: 0.1 + 0.2, credit_amount: 0 },
        { account_id: '2', debit_amount: 0, credit_amount: 0.3 }
      ];
      
      expect(validateJournalEntryBalance(lines)).toBe(true);
    });

    it('should reject empty journal entries', () => {
      expect(validateJournalEntryBalance([])).toBe(false);
    });
  });

  describe('Depreciation calculations', () => {
    it('should calculate straight-line depreciation', () => {
      const result = calculateDepreciation({
        assetCost: 10000,
        salvageValue: 1000,
        usefulLife: 5,
        method: 'straight-line'
      });
      
      expect(result.annualDepreciation).toBe(1800); // (10000 - 1000) / 5
      expect(result.monthlyDepreciation).toBe(150); // 1800 / 12
    });

    it('should calculate declining balance depreciation', () => {
      const result = calculateDepreciation({
        assetCost: 10000,
        salvageValue: 1000,
        usefulLife: 5,
        method: 'declining-balance',
        rate: 0.4
      });
      
      expect(result.annualDepreciation).toBe(4000); // 10000 * 0.4
    });

    it('should handle zero salvage value', () => {
      const result = calculateDepreciation({
        assetCost: 10000,
        salvageValue: 0,
        usefulLife: 5,
        method: 'straight-line'
      });
      
      expect(result.annualDepreciation).toBe(2000); // 10000 / 5
    });

    it('should validate input parameters', () => {
      expect(() => calculateDepreciation({
        assetCost: -1000,
        salvageValue: 500,
        usefulLife: 5,
        method: 'straight-line'
      })).toThrow('Asset cost must be positive');

      expect(() => calculateDepreciation({
        assetCost: 1000,
        salvageValue: 1500,
        usefulLife: 5,
        method: 'straight-line'
      })).toThrow('Salvage value cannot exceed asset cost');

      expect(() => calculateDepreciation({
        assetCost: 1000,
        salvageValue: 500,
        usefulLife: 0,
        method: 'straight-line'
      })).toThrow('Useful life must be greater than zero');
    });
  });

  describe('Percentage formatting and parsing', () => {
    it('should format percentages correctly', () => {
      expect(formatPercentage(0.1234)).toBe('12.34%');
      expect(formatPercentage(1)).toBe('100.00%');
      expect(formatPercentage(0)).toBe('0.00%');
      expect(formatPercentage(-0.05)).toBe('-5.00%');
    });

    it('should format percentages with custom precision', () => {
      expect(formatPercentage(0.123456, 4)).toBe('12.3456%');
      expect(formatPercentage(0.123456, 0)).toBe('12%');
    });

    it('should parse percentage strings', () => {
      expect(parsePercentage('12.34%')).toBe(0.1234);
      expect(parsePercentage('100%')).toBe(1);
      expect(parsePercentage('-5%')).toBe(-0.05);
      expect(parsePercentage('12.34')).toBe(0.1234); // Without % symbol
    });

    it('should handle invalid percentage strings', () => {
      expect(parsePercentage('')).toBe(0);
      expect(parsePercentage('invalid')).toBe(0);
      expect(parsePercentage('abc%')).toBe(0);
    });
  });

  describe('Accounting precision', () => {
    it('should round to 2 decimal places by default', () => {
      expect(roundToAccountingPrecision(1.2345)).toBe(1.23);
      expect(roundToAccountingPrecision(1.236)).toBe(1.24);
      expect(roundToAccountingPrecision(1.235)).toBe(1.24); // Banker's rounding
    });

    it('should handle custom precision', () => {
      expect(roundToAccountingPrecision(1.23456, 4)).toBe(1.2346);
      expect(roundToAccountingPrecision(1.23456, 0)).toBe(1);
    });

    it('should handle edge cases', () => {
      expect(roundToAccountingPrecision(0)).toBe(0);
      expect(roundToAccountingPrecision(-1.235)).toBe(-1.23); // Standard rounding
      expect(roundToAccountingPrecision(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  describe('Account type utilities', () => {
    it('should identify debit accounts correctly', () => {
      expect(isDebitAccount('asset')).toBe(true);
      expect(isDebitAccount('expense')).toBe(true);
      expect(isDebitAccount('liability')).toBe(false);
      expect(isDebitAccount('equity')).toBe(false);
      expect(isDebitAccount('revenue')).toBe(false);
    });

    it('should identify credit accounts correctly', () => {
      expect(isCreditAccount('liability')).toBe(true);
      expect(isCreditAccount('equity')).toBe(true);
      expect(isCreditAccount('revenue')).toBe(true);
      expect(isCreditAccount('asset')).toBe(false);
      expect(isCreditAccount('expense')).toBe(false);
    });

    it('should get account type normal balance', () => {
      expect(getAccountTypeBalance('asset')).toBe('debit');
      expect(getAccountTypeBalance('expense')).toBe('debit');
      expect(getAccountTypeBalance('liability')).toBe('credit');
      expect(getAccountTypeBalance('equity')).toBe('credit');
      expect(getAccountTypeBalance('revenue')).toBe('credit');
    });
  });

  describe('Running balance calculations', () => {
    it('should calculate running balances correctly', () => {
      const transactions = [
        { date: '2025-01-01', amount: 1000, type: 'debit' as const },
        { date: '2025-01-02', amount: 500, type: 'credit' as const },
        { date: '2025-01-03', amount: 300, type: 'debit' as const }
      ];
      
      const result = calculateRunningBalance(transactions, 'asset', 500);
      
      expect(result).toEqual([
        { date: '2025-01-01', amount: 1000, type: 'debit', runningBalance: 1500 },
        { date: '2025-01-02', amount: 500, type: 'credit', runningBalance: 1000 },
        { date: '2025-01-03', amount: 300, type: 'debit', runningBalance: 1300 }
      ]);
    });

    it('should handle credit accounts', () => {
      const transactions = [
        { date: '2025-01-01', amount: 1000, type: 'credit' as const },
        { date: '2025-01-02', amount: 200, type: 'debit' as const }
      ];
      
      const result = calculateRunningBalance(transactions, 'liability', 500);
      
  expect(result[0]!.runningBalance).toBe(1500); // 500 + 1000
  expect(result[1]!.runningBalance).toBe(1300); // 1500 - 200
    });

    it('should handle zero opening balance', () => {
      const transactions = [
        { date: '2025-01-01', amount: 100, type: 'debit' as const }
      ];
      
      const result = calculateRunningBalance(transactions, 'asset', 0);
      
  expect(result[0]!.runningBalance).toBe(100);
    });
  });
});