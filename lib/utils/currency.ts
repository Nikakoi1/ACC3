/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: [data-reliability, double-entry-integrity]
 * @standards: [precise-calculations, currency-conversion]
 * @last-updated: 2025-01-26
 */

import {
  formatCurrencyAmount,
  getCurrencySymbol,
  getCurrencyDecimals,
  roundCurrencyAmount,
  CURRENCY_METADATA,
  CurrencyCode,
} from '@/lib/types/currency';
import { currencyService } from '@/lib/services/currency';

// Enhanced currency formatting with locale support
export const formatCurrency = (
  amount: number,
  currencyCode: string,
  options: {
    locale?: string;
    showSymbol?: boolean;
    showCode?: boolean;
    compact?: boolean;
  } = {}
): string => {
  const {
    locale = 'en-US',
    showSymbol = true,
    showCode = false,
    compact = false,
  } = options;

  const decimals = getCurrencyDecimals(currencyCode);
  const symbol = getCurrencySymbol(currencyCode);

  // Format for compact notation (K, M, B)
  if (compact && Math.abs(amount) >= 1000) {
    const formatter = new Intl.NumberFormat(locale, {
      notation: 'compact',
      compactDisplay: 'short',
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    
    const compactAmount = formatter.format(amount);
    return showSymbol ? `${symbol} ${compactAmount}` : compactAmount;
  }

  // Standard formatting
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const formattedAmount = formatter.format(amount);
  
  let result = '';
  if (showSymbol) {
    result = `${symbol} ${formattedAmount}`;
  } else {
    result = formattedAmount;
  }
  
  if (showCode) {
    result += ` ${currencyCode}`;
  }
  
  return result;
};

// Currency input parsing (handles various formats)
export const parseCurrencyInput = (
  input: string,
  currencyCode: string
): number | null => {
  if (!input || typeof input !== 'string') return null;

  // Remove currency symbols and codes
  const symbol = getCurrencySymbol(currencyCode);
  let cleaned = input
    .replace(new RegExp(`\\${symbol}`, 'g'), '')
    .replace(new RegExp(currencyCode, 'gi'), '')
    .replace(/[^\d.,\-]/g, '')
    .trim();

  // Handle different decimal separators
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // Assume last separator is decimal
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    
    if (lastDot > lastComma) {
      // Dot is decimal separator
      cleaned = cleaned.replace(/,/g, '');
    } else {
      // Comma is decimal separator
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
  } else if (cleaned.includes(',')) {
    // Check if comma is thousands separator or decimal
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1] && parts[1].length <= 2) {
      // Likely decimal separator
      cleaned = cleaned.replace(',', '.');
    } else {
      // Likely thousands separator
      cleaned = cleaned.replace(/,/g, '');
    }
  }

  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : roundCurrencyAmount(parsed, currencyCode);
};

// Multi-currency balance calculations
export interface MultiCurrencyBalance {
  accountId: string;
  balances: Array<{
    currency: string;
    debitBalance: number;
    creditBalance: number;
    netBalance: number;
  }>;
  totalInBaseCurrency?: {
    currency: string;
    amount: number;
    conversionDate: Date;
  };
}

export const calculateMultiCurrencyBalance = async (
  organizationId: string,
  accountId: string,
  baseCurrency?: string,
  asOfDate: Date = new Date()
): Promise<MultiCurrencyBalance> => {
  // This would typically fetch from journal entry lines
  // For now, return a structure that can be implemented
  
  const balances: MultiCurrencyBalance = {
    accountId,
    balances: [],
  };

  if (baseCurrency) {
    // Convert all balances to base currency
    let totalConverted = 0;
    
    for (const balance of balances.balances) {
      if (balance.currency === baseCurrency) {
        totalConverted += balance.netBalance;
      } else {
        const conversion = await currencyService.convertAmount(
          organizationId,
          balance.netBalance,
          balance.currency,
          baseCurrency,
          asOfDate
        );
        
        if (conversion) {
          totalConverted += conversion.converted_amount;
        }
      }
    }
    
    balances.totalInBaseCurrency = {
      currency: baseCurrency,
      amount: roundCurrencyAmount(totalConverted, baseCurrency),
      conversionDate: asOfDate,
    };
  }

  return balances;
};

// Currency validation
export const validateCurrencyAmount = (
  amount: number,
  currencyCode: string
): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // Check if amount is a valid number
  if (isNaN(amount) || !isFinite(amount)) {
    errors.push('Amount must be a valid number');
  }

  // Check currency code format
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    errors.push('Currency code must be 3 uppercase letters');
  }

  // Check for reasonable limits
  if (Math.abs(amount) > 999999999999.99) {
    errors.push('Amount exceeds maximum allowed value');
  }

  // Check precision
  const decimals = getCurrencyDecimals(currencyCode);
  // Compare against rounded value to avoid floating point artifacts
  const rounded = roundCurrencyAmount(amount, currencyCode);
  if (Math.abs(rounded - amount) > 1e-9) {
    errors.push(`Amount precision exceeds ${decimals} decimal places for ${currencyCode}`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

// Exchange rate utilities
export const formatExchangeRate = (
  rate: number,
  fromCurrency: string,
  toCurrency: string,
  options: { precision?: number; showCurrencies?: boolean } = {}
): string => {
  const { precision = 6, showCurrencies = true } = options;
  
  const formattedRate = rate.toFixed(precision);
  
  if (showCurrencies) {
    return `1 ${fromCurrency} = ${formattedRate} ${toCurrency}`;
  }
  
  return formattedRate;
};

export const calculateRateChange = (
  currentRate: number,
  previousRate: number
): { change: number; percentChange: number; direction: 'up' | 'down' | 'unchanged' } => {
  const change = currentRate - previousRate;
  const percentChange = previousRate !== 0 ? (change / previousRate) * 100 : 0;
  
  let direction: 'up' | 'down' | 'unchanged' = 'unchanged';
  if (change > 0) direction = 'up';
  else if (change < 0) direction = 'down';
  
  return { change, percentChange, direction };
};

// Currency comparison utilities
export const sortCurrencies = (currencies: string[]): string[] => {
  return currencies.sort((a, b) => {
    // Put common currencies first, with GEL as primary
    const commonOrder = ['GEL', 'USD', 'EUR', 'GBP'];
    const aIndex = commonOrder.indexOf(a);
    const bIndex = commonOrder.indexOf(b);
    
    if (aIndex !== -1 && bIndex !== -1) {
      return aIndex - bIndex;
    }
    
    if (aIndex !== -1) return -1;
    if (bIndex !== -1) return 1;
    
    return a.localeCompare(b);
  });
};

export const getCurrencyOptions = (): Array<{ value: string; label: string; symbol: string }> => {
  return Object.entries(CURRENCY_METADATA).map(([code, metadata]) => ({
    value: code,
    label: `${metadata.name} (${code})`,
    symbol: metadata.symbol,
  }));
};

// Money arithmetic operations (prevents floating point errors)
export const addMoney = (amounts: Array<{ amount: number; currency: string }>): Record<string, number> => {
  const totals: Record<string, number> = {};
  
  for (const { amount, currency } of amounts) {
    if (!totals[currency]) {
      totals[currency] = 0;
    }
    totals[currency] = roundCurrencyAmount(totals[currency] + amount, currency);
  }
  
  return totals;
};

export const subtractMoney = (
  amount1: { amount: number; currency: string },
  amount2: { amount: number; currency: string }
): { amount: number; currency: string } | null => {
  if (amount1.currency !== amount2.currency) {
    return null; // Cannot subtract different currencies directly
  }
  
  return {
    amount: roundCurrencyAmount(amount1.amount - amount2.amount, amount1.currency),
    currency: amount1.currency,
  };
};

export const multiplyMoney = (
  amount: number,
  currency: string,
  multiplier: number
): { amount: number; currency: string } => {
  return {
    amount: roundCurrencyAmount(amount * multiplier, currency),
    currency,
  };
};

export const divideMoney = (
  amount: number,
  currency: string,
  divisor: number
): { amount: number; currency: string } => {
  if (divisor === 0) {
    throw new Error('Cannot divide by zero');
  }
  
  return {
    amount: roundCurrencyAmount(amount / divisor, currency),
    currency,
  };
};

// Default currency preferences
export const getDefaultCurrency = (): string => {
  // Default to Georgian Lari for this application
  return 'GEL';
};

export const getBrowserCurrency = (): string => {
  try {
    const formatter = new Intl.NumberFormat();
    const parts = formatter.formatToParts(1000);
    const currencyPart = parts.find(part => part.type === 'currency');
    return currencyPart?.value || 'GEL';
  } catch {
    return 'GEL';
  }
};