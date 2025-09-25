/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: [data-reliability, double-entry-integrity]
 * @standards: [iso-4217-currency-codes, precise-calculations]
 * @last-updated: 2025-01-26
 */

import { z } from 'zod';

// Common currency codes
export const COMMON_CURRENCIES = {
  USD: 'USD', // US Dollar
  EUR: 'EUR', // Euro
  GBP: 'GBP', // British Pound
  GEL: 'GEL', // Georgian Lari
  RUB: 'RUB', // Russian Ruble
  TRY: 'TRY', // Turkish Lira
  CAD: 'CAD', // Canadian Dollar
  AUD: 'AUD', // Australian Dollar
  JPY: 'JPY', // Japanese Yen
  CHF: 'CHF', // Swiss Franc
} as const;

// Currency metadata for formatting and display
export const CURRENCY_METADATA = {
  USD: { symbol: '$', name: 'US Dollar', decimals: 2 },
  EUR: { symbol: '€', name: 'Euro', decimals: 2 },
  GBP: { symbol: '£', name: 'British Pound', decimals: 2 },
  GEL: { symbol: '₾', name: 'Georgian Lari', decimals: 2 },
  RUB: { symbol: '₽', name: 'Russian Ruble', decimals: 2 },
  TRY: { symbol: '₺', name: 'Turkish Lira', decimals: 2 },
  CAD: { symbol: 'C$', name: 'Canadian Dollar', decimals: 2 },
  AUD: { symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
  JPY: { symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  CHF: { symbol: 'CHF', name: 'Swiss Franc', decimals: 2 },
} as const;

// Exchange rate schema
export const exchangeRateSchema = z.object({
  id: z.string().uuid(),
  organization_id: z.string().uuid(),
  from_currency: z.string()
    .length(3)
    .regex(/^[A-Z]{3}$/),
  to_currency: z.string()
    .length(3)
    .regex(/^[A-Z]{3}$/),
  rate: z.number()
    .positive('Exchange rate must be positive')
    .multipleOf(0.00000001, 'Exchange rate precision limited to 8 decimal places'),
  rate_date: z.date(),
  created_at: z.date(),
  updated_at: z.date(),
  created_by: z.string().uuid().optional(),
});

// Create exchange rate input schema
export const createExchangeRateSchema = exchangeRateSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
}).refine(
  (data) => data.from_currency !== data.to_currency,
  {
    message: 'From and to currencies must be different',
    path: ['to_currency']
  }
);

// Currency conversion schema
export const currencyConversionSchema = z.object({
  amount: z.number(),
  from_currency: z.string().length(3).regex(/^[A-Z]{3}$/),
  to_currency: z.string().length(3).regex(/^[A-Z]{3}$/),
  exchange_rate: z.number().positive(),
  converted_amount: z.number(),
  conversion_date: z.date(),
});

// Multi-currency balance schema
export const multiCurrencyBalanceSchema = z.object({
  account_id: z.string().uuid(),
  balances: z.array(z.object({
    currency: z.string().length(3).regex(/^[A-Z]{3}$/),
    debit_balance: z.number().default(0),
    credit_balance: z.number().default(0),
    net_balance: z.number().default(0),
  })),
  base_currency: z.string().length(3).regex(/^[A-Z]{3}$/),
  converted_balance: z.number(),
  conversion_date: z.date(),
});

// Type definitions
export type ExchangeRate = z.infer<typeof exchangeRateSchema>;
export type CreateExchangeRateInput = z.infer<typeof createExchangeRateSchema>;
export type CurrencyConversion = z.infer<typeof currencyConversionSchema>;
export type MultiCurrencyBalance = z.infer<typeof multiCurrencyBalanceSchema>;

export type CurrencyCode = keyof typeof CURRENCY_METADATA;
export type CurrencyInfo = typeof CURRENCY_METADATA[CurrencyCode];

// Helper functions
export const getCurrencySymbol = (currencyCode: string): string => {
  return CURRENCY_METADATA[currencyCode as CurrencyCode]?.symbol || currencyCode;
};

export const getCurrencyName = (currencyCode: string): string => {
  return CURRENCY_METADATA[currencyCode as CurrencyCode]?.name || currencyCode;
};

export const getCurrencyDecimals = (currencyCode: string): number => {
  // Use nullish coalescing so currencies with 0 decimals (e.g., JPY) are respected
  return CURRENCY_METADATA[currencyCode as CurrencyCode]?.decimals ?? 2;
};

export const formatCurrencyAmount = (
  amount: number, 
  currencyCode: string, 
  locale: string = 'en-US'
): string => {
  const decimals = getCurrencyDecimals(currencyCode);
  const symbol = getCurrencySymbol(currencyCode);
  
  const formattedAmount = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
  
  return `${symbol} ${formattedAmount}`;
};

export const convertCurrency = (
  amount: number,
  exchangeRate: number,
  fromCurrency: string,
  toCurrency: string
): CurrencyConversion => {
  const convertedAmount = amount * exchangeRate;
  
  return {
    amount,
    from_currency: fromCurrency,
    to_currency: toCurrency,
    exchange_rate: exchangeRate,
    converted_amount: convertedAmount,
    conversion_date: new Date(),
  };
};

export const roundCurrencyAmount = (amount: number, currencyCode: string): number => {
  const decimals = getCurrencyDecimals(currencyCode);
  return Math.round(amount * Math.pow(10, decimals)) / Math.pow(10, decimals);
};

export const isSameCurrency = (currency1: string, currency2: string): boolean => {
  return currency1.toUpperCase() === currency2.toUpperCase();
};

export const isValidCurrencyCode = (code: string): boolean => {
  return /^[A-Z]{3}$/.test(code);
};

export const getCommonCurrencies = (): Array<{ code: string; name: string; symbol: string }> => {
  return Object.entries(CURRENCY_METADATA).map(([code, metadata]) => ({
    code,
    name: metadata.name,
    symbol: metadata.symbol,
  }));
};

// Exchange rate utilities
export const getInverseRate = (rate: number): number => {
  return 1 / rate;
};

export const calculateCrossRate = (
  baseToIntermediate: number,
  intermediateToTarget: number
): number => {
  return baseToIntermediate * intermediateToTarget;
};

export const findBestExchangeRate = (
  exchangeRates: ExchangeRate[],
  fromCurrency: string,
  toCurrency: string,
  date: Date
): ExchangeRate | null => {
  // Find direct rate first
  const directRate = exchangeRates.find(
    rate => 
      rate.from_currency === fromCurrency &&
      rate.to_currency === toCurrency &&
      rate.rate_date <= date
  );
  
  if (directRate) return directRate;
  
  // Try inverse rate
  const inverseRate = exchangeRates.find(
    rate => 
      rate.from_currency === toCurrency &&
      rate.to_currency === fromCurrency &&
      rate.rate_date <= date
  );
  
  if (inverseRate) {
    return {
      ...inverseRate,
      from_currency: fromCurrency,
      to_currency: toCurrency,
      rate: getInverseRate(inverseRate.rate),
    };
  }
  
  return null;
};

// Validation functions
export const validateExchangeRate = (data: unknown): ExchangeRate => {
  return exchangeRateSchema.parse(data);
};

export const validateCreateExchangeRate = (data: unknown): CreateExchangeRateInput => {
  return createExchangeRateSchema.parse(data);
};

export const validateCurrencyConversion = (data: unknown): CurrencyConversion => {
  return currencyConversionSchema.parse(data);
};