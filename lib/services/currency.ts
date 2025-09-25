/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [data-reliability, double-entry-integrity]
 * @standards: [comprehensive-validation, secure-operations]
 * @last-updated: 2025-01-26
 */

import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  ExchangeRate,
  CreateExchangeRateInput,
  CurrencyConversion,
  convertCurrency,
  findBestExchangeRate,
  roundCurrencyAmount,
} from '@/lib/types/currency';

export class CurrencyService {
  constructor(
    private readonly clientFactory: () => ReturnType<typeof createServerSupabaseClient> = createServerSupabaseClient
  ) {}

  private async client() {
    return await this.clientFactory();
  }

  /**
   * Get exchange rate between two currencies for a specific date
   */
  async getExchangeRate(
    organizationId: string,
    fromCurrency: string,
    toCurrency: string,
    date: Date = new Date()
  ): Promise<ExchangeRate | null> {
    try {
      // Same currency, rate is 1
      if (fromCurrency === toCurrency) {
        return {
          id: 'same-currency',
          organization_id: organizationId,
          from_currency: fromCurrency,
          to_currency: toCurrency,
              rate: 1,
              rate_date: date,
          created_at: new Date(),
          updated_at: new Date(),
        };
      }

      // Get all exchange rates for the organization
      const supabase = await this.client();
      const { data, error } = await supabase
        .from('exchange_rates')
        .select('*')
        .eq('organization_id', organizationId)
  .lte('rate_date', date.toISOString())
  .order('rate_date', { ascending: false });

      if (error) throw error;

      const exchangeRates = (data as unknown as ExchangeRate[]) || [];

      return findBestExchangeRate(
        exchangeRates,
        fromCurrency,
        toCurrency,
        date
      );
    } catch (error) {
      console.error('Error getting exchange rate:', error);
      return null;
    }
  }

  /**
   * Convert amount between currencies
   */
  async convertAmount(
    organizationId: string,
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    date: Date = new Date()
  ): Promise<CurrencyConversion | null> {
    try {
      const exchangeRate = await this.getExchangeRate(
        organizationId,
        fromCurrency,
        toCurrency,
        date
      );

      if (!exchangeRate) {
        return null;
      }

      const conversion = convertCurrency(
        amount,
        exchangeRate.rate,
        fromCurrency,
        toCurrency
      );

      // Round the converted amount to appropriate decimals
      conversion.converted_amount = roundCurrencyAmount(
        conversion.converted_amount,
        toCurrency
      );

      return conversion;
    } catch (error) {
      console.error('Error converting currency:', error);
      return null;
    }
  }

  /**
   * Create or update exchange rate
   */
  async setExchangeRate(
    organizationId: string,
    input: CreateExchangeRateInput
  ): Promise<{ success: boolean; data?: ExchangeRate; error?: string }> {
    try {
      // Check if rate already exists for this date
      const supabase = await this.client();
      const { data: existing } = await supabase
        .from('exchange_rates')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('from_currency', input.from_currency)
        .eq('to_currency', input.to_currency)
  .eq('rate_date', (input as any).rate_date.toISOString().split('T')[0])
        .single();

      if (existing) {
        // Update existing rate
        const { data, error } = await supabase
          .from('exchange_rates')
          .update({
            rate: input.rate,
            updated_at: new Date().toISOString(),
          })
          .eq('id', (existing as any).id)
          .select()
          .single();

        if (error) throw error;

        return { success: true, data: data as unknown as ExchangeRate };
      } else {
        // Create new rate
        const { data, error } = await supabase
          .from('exchange_rates')
          .insert({
            organization_id: organizationId,
            from_currency: input.from_currency,
            to_currency: input.to_currency,
            rate: input.rate,
            rate_date: (input as any).rate_date.toISOString().split('T')[0],
          })
          .select()
          .single();

        if (error) throw error;

        return { success: true, data: data as unknown as ExchangeRate };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to set exchange rate',
      };
    }
  }

  /**
   * Get all exchange rates for an organization
   */
  async getExchangeRates(
    organizationId: string,
    fromDate?: Date,
    toDate?: Date
  ): Promise<ExchangeRate[]> {
    try {
      const supabase = await this.client();
      let query = supabase
        .from('exchange_rates')
        .select('*')
        .eq('organization_id', organizationId)
  .order('rate_date', { ascending: false });

      if (fromDate) {
  query = query.gte('rate_date', fromDate.toISOString().split('T')[0]);
      }

      if (toDate) {
  query = query.lte('rate_date', toDate.toISOString().split('T')[0]);
      }

  const { data, error } = await query;

      if (error) throw error;

  return (data as unknown as ExchangeRate[]) || [];
    } catch (error) {
      console.error('Error getting exchange rates:', error);
      return [];
    }
  }

  /**
   * Get exchange rate history for a specific currency pair
   */
  async getExchangeRateHistory(
    organizationId: string,
    fromCurrency: string,
    toCurrency: string,
    fromDate?: Date,
    toDate?: Date
  ): Promise<ExchangeRate[]> {
    try {
      const supabase = await this.client();
      let query = supabase
        .from('exchange_rates')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('from_currency', fromCurrency)
        .eq('to_currency', toCurrency)
  .order('rate_date', { ascending: false });

      if (fromDate) {
  query = query.gte('rate_date', fromDate.toISOString().split('T')[0]);
      }

      if (toDate) {
  query = query.lte('rate_date', toDate.toISOString().split('T')[0]);
      }

  const { data, error } = await query;

      if (error) throw error;

  return (data as unknown as ExchangeRate[]) || [];
    } catch (error) {
      console.error('Error getting exchange rate history:', error);
      return [];
    }
  }

  /**
   * Delete exchange rate
   */
  async deleteExchangeRate(
    organizationId: string,
    exchangeRateId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const supabase = await this.client();
      const { error } = await supabase
        .from('exchange_rates')
        .delete()
        .eq('id', exchangeRateId)
        .eq('organization_id', organizationId);

      if (error) throw error;

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete exchange rate',
      };
    }
  }

  /**
   * Get currencies used in an organization
   */
  async getUsedCurrencies(organizationId: string): Promise<string[]> {
    try {
      const supabase = await this.client();
      const { data: accounts, error } = await supabase
        .from('accounts')
        .select('currency')
        .eq('organization_id', organizationId)
        .neq('currency', null);

      if (error) throw error;

      const currencies = ((accounts as unknown as Array<{ currency: string | null }>)
        ?.map(account => account.currency)
        .filter((c): c is string => Boolean(c)) || []) as string[];

      return [...new Set<string>(currencies)];
    } catch (error) {
      console.error('Error getting used currencies:', error);
      return [];
    }
  }

  /**
   * Convert multiple amounts to a base currency
   */
  async convertMultipleAmounts(
    organizationId: string,
    amounts: Array<{ amount: number; currency: string }>,
    baseCurrency: string,
    date: Date = new Date()
  ): Promise<Array<{ originalAmount: number; originalCurrency: string; convertedAmount: number; rate: number | null }>> {
    const results = [];

    for (const { amount, currency } of amounts) {
      if (currency === baseCurrency) {
        results.push({
          originalAmount: amount,
          originalCurrency: currency,
          convertedAmount: amount,
          rate: 1,
        });
      } else {
        const conversion = await this.convertAmount(
          organizationId,
          amount,
          currency,
          baseCurrency,
          date
        );

        results.push({
          originalAmount: amount,
          originalCurrency: currency,
          convertedAmount: conversion?.converted_amount || 0,
          rate: conversion?.exchange_rate || null,
        });
      }
    }

    return results;
  }

  /**
   * Check if conversion is needed between currencies
   */
  async isConversionNeeded(
    organizationId: string,
    fromCurrency: string,
    toCurrency: string
  ): Promise<boolean> {
    if (fromCurrency === toCurrency) {
      return false;
    }

    // Check if we have an exchange rate available
    const rate = await this.getExchangeRate(organizationId, fromCurrency, toCurrency);
    return rate !== null;
  }

  /**
   * Get organization's base currency (most commonly used)
   */
  async getBaseCurrency(organizationId: string): Promise<string> {
    try {
      const supabase = await this.client();
      const { data: accounts, error } = await supabase
        .from('accounts')
        .select('currency')
        .eq('organization_id', organizationId);

      if (error) throw error;

      // Count currency usage
      const currencyCount: Record<string, number> = {};
      (accounts as unknown as Array<{ currency: string | null }> | null | undefined)?.forEach(account => {
        if (account.currency) {
          currencyCount[account.currency] = (currencyCount[account.currency] || 0) + 1;
        }
      });

      // Find most used currency
      const mostUsed = Object.entries(currencyCount)
        .sort(([, a], [, b]) => b - a)[0];

      return mostUsed?.[0] || 'GEL';
    } catch (error) {
      console.error('Error getting base currency:', error);
      return 'GEL';
    }
  }
}

// Export singleton instance
export const currencyService = new CurrencyService();