/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|utilities
 * @principles: Data Reliability, Precision, Double-Entry Integrity
 * @standards: 2 decimal place precision, proper rounding, validation
 * @last-updated: 2025-09-22
 */

import { AccountType } from '../types/account';

/**
 * Format a number as currency with proper locale formatting
 */
export function formatCurrency(
  amount: number, 
  currency: string = 'USD', 
  precision: number = 2
): string {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  });
  
  return formatter.format(amount);
}

/**
 * Parse a currency string to a number
 */
export function parseCurrency(currencyString: string): number {
  if (!currencyString || typeof currencyString !== 'string') {
    return 0;
  }
  
  // Remove currency symbols, commas, and spaces
  const cleanString = currencyString
    .replace(/[^\d.-]/g, '')
    .trim();
  
  const parsed = parseFloat(cleanString);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Calculate account balance based on transaction type and account type
 */
export function calculateBalance(
  transactions: Array<{ amount: number; type: 'debit' | 'credit' }>,
  accountType: AccountType
): number {
  const isDebit = isDebitAccount(accountType);
  
  return transactions.reduce((balance, transaction) => {
    if (transaction.type === 'debit') {
      return isDebit ? balance + transaction.amount : balance - transaction.amount;
    } else {
      return isDebit ? balance - transaction.amount : balance + transaction.amount;
    }
  }, 0);
}

/**
 * Validate that a journal entry is balanced (debits = credits)
 */
export function validateJournalEntryBalance(
  lines: Array<{ debit_amount: number; credit_amount: number }>
): boolean {
  if (lines.length === 0) {
    return false;
  }
  
  const totalDebits = lines.reduce((sum, line) => sum + (line.debit_amount || 0), 0);
  const totalCredits = lines.reduce((sum, line) => sum + (line.credit_amount || 0), 0);
  
  // Use accounting precision for comparison
  return Math.abs(totalDebits - totalCredits) < 0.01;
}

/**
 * Calculate depreciation using various methods
 */
export function calculateDepreciation(params: {
  assetCost: number;
  salvageValue: number;
  usefulLife: number;
  method: 'straight-line' | 'declining-balance';
  rate?: number;
}): {
  annualDepreciation: number;
  monthlyDepreciation: number;
} {
  const { assetCost, salvageValue, usefulLife, method, rate } = params;
  
  // Validation
  if (assetCost <= 0) {
    throw new Error('Asset cost must be positive');
  }
  if (salvageValue > assetCost) {
    throw new Error('Salvage value cannot exceed asset cost');
  }
  if (usefulLife <= 0) {
    throw new Error('Useful life must be greater than zero');
  }
  
  let annualDepreciation: number;
  
  switch (method) {
    case 'straight-line':
      annualDepreciation = (assetCost - salvageValue) / usefulLife;
      break;
    case 'declining-balance':
      if (!rate || rate <= 0 || rate > 1) {
        throw new Error('Declining balance method requires a valid rate between 0 and 1');
      }
      annualDepreciation = assetCost * rate;
      break;
    default:
      throw new Error('Unsupported depreciation method');
  }
  
  return {
    annualDepreciation: roundToAccountingPrecision(annualDepreciation),
    monthlyDepreciation: roundToAccountingPrecision(annualDepreciation / 12)
  };
}

/**
 * Format a decimal as a percentage
 */
export function formatPercentage(value: number, precision: number = 2): string {
  return `${(value * 100).toFixed(precision)}%`;
}

/**
 * Parse a percentage string to a decimal
 */
export function parsePercentage(percentageString: string): number {
  if (!percentageString || typeof percentageString !== 'string') {
    return 0;
  }
  
  const cleanString = percentageString.replace('%', '').trim();
  const parsed = parseFloat(cleanString);
  
  if (isNaN(parsed)) {
    return 0;
  }
  
  return parsed / 100;
}

/**
 * Round a number to accounting precision (default 2 decimal places)
 */
export function roundToAccountingPrecision(value: number, precision: number = 2): number {
  const factor = Math.pow(10, precision);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Check if an account type normally has a debit balance
 */
export function isDebitAccount(accountType: AccountType): boolean {
  return accountType === 'asset' || accountType === 'expense';
}

/**
 * Check if an account type normally has a credit balance
 */
export function isCreditAccount(accountType: AccountType): boolean {
  return accountType === 'liability' || accountType === 'equity' || accountType === 'revenue';
}

/**
 * Get the normal balance type for an account type
 */
export function getAccountTypeBalance(accountType: AccountType): 'debit' | 'credit' {
  return isDebitAccount(accountType) ? 'debit' : 'credit';
}

/**
 * Calculate running balance for a series of transactions
 */
export function calculateRunningBalance<T extends { amount: number; type: 'debit' | 'credit' }>(
  transactions: T[],
  accountType: AccountType,
  openingBalance: number = 0
): Array<T & { runningBalance: number }> {
  const isDebit = isDebitAccount(accountType);
  let currentBalance = openingBalance;
  
  return transactions.map(transaction => {
    if (transaction.type === 'debit') {
      currentBalance = isDebit 
        ? currentBalance + transaction.amount 
        : currentBalance - transaction.amount;
    } else {
      currentBalance = isDebit 
        ? currentBalance - transaction.amount 
        : currentBalance + transaction.amount;
    }
    
    return {
      ...transaction,
      runningBalance: roundToAccountingPrecision(currentBalance)
    };
  });
}