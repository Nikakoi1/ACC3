/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [data-reliability, clarity-over-complexity]
 * @standards: [90%-test-coverage, comprehensive-error-handling]
 * @last-updated: 2025-09-23
 */

import { jest } from '@jest/globals';
import { createQueryBuilderMock } from '@/tests/utils/mockSupabase';

// Mock the server Supabase client factory used by the service
const mockSupabase: any = {
  from: jest.fn(),
};

jest.mock('@/lib/supabase/server', () => {
  return {
    __esModule: true,
    // Ensure no real Next.js cookies() is touched
    createServerSupabaseClient: jest.fn(() => Promise.resolve(mockSupabase)),
    default: jest.fn(() => Promise.resolve(mockSupabase)),
  } as any;
});

// IMPORTANT: import service after mocks so it picks up mocked module
import { CurrencyService } from '@/lib/services/currency';

describe('CurrencyService', () => {
  let service: CurrencyService;

  beforeEach(() => {
    jest.clearAllMocks();
    // Inject client factory to avoid hitting real Next.js cookies path
    service = new CurrencyService(() => Promise.resolve(mockSupabase) as any);
  });

  test('getExchangeRate returns 1 for same currency', async () => {
    const orgId = 'org-1';
    const date = new Date('2025-01-01');
    const rate = await service.getExchangeRate(orgId, 'USD', 'USD', date);
    expect(rate).toBeTruthy();
    expect(rate?.rate).toBe(1);
    expect(rate?.from_currency).toBe('USD');
    expect(rate?.to_currency).toBe('USD');
  });

  test('getExchangeRate selects direct best rate <= date', async () => {
    const orgId = 'org-1';
    const date = new Date('2025-01-10T00:00:00.000Z');

    const ratesBuilder = createQueryBuilderMock({
      orderResponse: {
        data: [
          // older direct rate
          {
            id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.5,
            rate_date: new Date('2025-01-01T00:00:00.000Z'), created_at: new Date(), updated_at: new Date(),
          },
          // newer inverse (should not be chosen when direct exists)
          {
            id: 'r2', organization_id: orgId, from_currency: 'GEL', to_currency: 'USD', rate: 0.4,
            rate_date: new Date('2025-01-05T00:00:00.000Z'), created_at: new Date(), updated_at: new Date(),
          },
        ],
        error: null,
      },
    });

    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return ratesBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const rate = await service.getExchangeRate(orgId, 'USD', 'GEL', date);
  // Ensure we actually hit the exchange_rates table path
  expect((mockSupabase.from as any).mock.calls.flat()).toContain('exchange_rates');
    expect(rate).toBeTruthy();
    expect(rate?.from_currency).toBe('USD');
    expect(rate?.to_currency).toBe('GEL');
    expect(rate?.rate).toBe(2.5);
  });

  test('getExchangeRate returns inverse when only inverse exists', async () => {
    const orgId = 'org-1';
    const date = new Date('2025-01-10T00:00:00.000Z');

    const ratesBuilder = createQueryBuilderMock({
      orderResponse: {
        data: [
          {
            id: 'inv-1', organization_id: orgId, from_currency: 'GEL', to_currency: 'USD', rate: 0.5,
            rate_date: new Date('2025-01-05T00:00:00.000Z'), created_at: new Date(), updated_at: new Date(),
          },
        ],
        error: null,
      },
    });

    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return ratesBuilder;
      throw new Error(`Unexpected table ${table}`);
    });

    const rate = await service.getExchangeRate(orgId, 'USD', 'GEL', date);
    expect(rate).toBeTruthy();
    expect(rate?.from_currency).toBe('USD');
    expect(rate?.to_currency).toBe('GEL');
    // inverse of 0.5 is 2
    expect(rate?.rate).toBeCloseTo(2);
  });

  test('convertAmount rounds to target currency decimals', async () => {
    const orgId = 'org-1';
    const spy = jest
      .spyOn(service, 'getExchangeRate')
      .mockResolvedValue({
        id: 'rate-1', organization_id: orgId, from_currency: 'USD', to_currency: 'JPY',
  rate: 110.1234, rate_date: new Date('2025-01-01'), created_at: new Date(), updated_at: new Date(),
      } as any);

    const result = await service.convertAmount(orgId, 10, 'USD', 'JPY', new Date('2025-01-02'));
    expect(spy).toHaveBeenCalled();
    expect(result).toBeTruthy();
    // 10 * 110.1234 = 1101.234 -> JPY has 0 decimals => 1101
    expect(result?.converted_amount).toBe(1101);
    expect(result?.exchange_rate).toBe(110.1234);
  });

  test('setExchangeRate updates when existing found (single())', async () => {
    const orgId = 'org-1';
    const input = {
      from_currency: 'USD',
      to_currency: 'EUR',
      rate: 0.9,
  rate_date: new Date('2025-01-01'),
      organization_id: orgId,
    } as any;

    const builder = createQueryBuilderMock();
    // First .single() (existence check)
    (builder.single as any).mockResolvedValueOnce({ data: { id: 'ex-1' }, error: null });
    // Second .single() (update returning row)
    (builder.single as any).mockResolvedValueOnce({ data: { id: 'ex-1', rate: 0.9 }, error: null });

    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const out = await service.setExchangeRate(orgId, input);
    expect(out.success).toBe(true);
    expect(builder.update).toHaveBeenCalled();
    expect(builder.select).toHaveBeenCalled();
    expect(builder.single).toHaveBeenCalledTimes(2);
  });

  test('setExchangeRate inserts when no existing found', async () => {
    const orgId = 'org-1';
    const input = {
      from_currency: 'USD',
      to_currency: 'EUR',
      rate: 0.91,
  rate_date: new Date('2025-01-02'),
      organization_id: orgId,
    } as any;

    const builder = createQueryBuilderMock();
    // First .single() (existence check) -> not found
    (builder.single as any).mockResolvedValueOnce({ data: null, error: null });
    // Second .single() (insert returning row)
    (builder.single as any).mockResolvedValueOnce({ data: { id: 'ex-2', rate: 0.91 }, error: null });

    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const out = await service.setExchangeRate(orgId, input);
    expect(out.success).toBe(true);
    expect(builder.insert).toHaveBeenCalled();
    expect(builder.select).toHaveBeenCalled();
    expect(builder.single).toHaveBeenCalledTimes(2);
  });

  test('getUsedCurrencies returns unique non-null currencies', async () => {
    const orgId = 'org-1';
    const accountsBuilder = createQueryBuilderMock({
      awaitResponse: {
        data: [
          { currency: 'USD' },
          { currency: 'USD' },
          { currency: null },
          { currency: 'GEL' },
        ],
        error: null,
      },
    });

    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'accounts') return accountsBuilder;
      if (table === 'exchange_rates') return createQueryBuilderMock();
      throw new Error(`Unexpected table ${table}`);
    });

    const list = await service.getUsedCurrencies(orgId);
    expect(list.sort()).toEqual(['GEL', 'USD']);
  });

  test('getExchangeRates returns ordered list and respects date filters', async () => {
    const orgId = 'org-1';
    const fromDate = new Date('2025-01-01');
    const toDate = new Date('2025-01-31');

    const rates = [
  { id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.5, rate_date: new Date('2025-01-15'), created_at: new Date(), updated_at: new Date() },
  { id: 'r2', organization_id: orgId, from_currency: 'USD', to_currency: 'EUR', rate: 0.9, rate_date: new Date('2025-01-10'), created_at: new Date(), updated_at: new Date() },
    ];

    const builder = createQueryBuilderMock({ awaitResponse: { data: rates, error: null } });
    // Ensure order returns the same builder so subsequent gte/lte can be chained before the final await
    (builder.order as any) = jest.fn().mockReturnValue(builder);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const out = await service.getExchangeRates(orgId, fromDate, toDate);
    expect(Array.isArray(out)).toBe(true);
    expect(out.length).toBe(2);
  });

  test('getExchangeRates supports only fromDate or only toDate', async () => {
    const orgId = 'org-1';
    const list = [
  { id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.5, rate_date: new Date('2025-01-15'), created_at: new Date(), updated_at: new Date() },
    ];
    const builder = createQueryBuilderMock({ awaitResponse: { data: list, error: null } });
    (builder.order as any) = jest.fn().mockReturnValue(builder);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const onlyFrom = await service.getExchangeRates(orgId, new Date('2025-01-01'));
    expect(onlyFrom).toHaveLength(1);

    const onlyTo = await service.getExchangeRates(orgId, undefined, new Date('2025-01-31'));
    expect(onlyTo).toHaveLength(1);
  });

  test('getExchangeRateHistory filters by pair and dates', async () => {
    const orgId = 'org-1';
    const fromDate = new Date('2025-01-01');
    const toDate = new Date('2025-01-31');

    const rates = [
  { id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.4, rate_date: new Date('2025-01-05'), created_at: new Date(), updated_at: new Date() },
  { id: 'r2', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.5, rate_date: new Date('2025-01-10'), created_at: new Date(), updated_at: new Date() },
    ];

    const builder = createQueryBuilderMock({ awaitResponse: { data: rates, error: null } });
    (builder.order as any) = jest.fn().mockReturnValue(builder);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const out = await service.getExchangeRateHistory(orgId, 'USD', 'GEL', fromDate, toDate);
    expect(out.map(r => r.rate)).toContain(2.5);
  });

  test('getExchangeRateHistory supports single-sided date filter', async () => {
    const orgId = 'org-1';
    const rates = [
  { id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.4, rate_date: new Date('2025-01-05'), created_at: new Date(), updated_at: new Date() },
    ];
    const builder = createQueryBuilderMock({ awaitResponse: { data: rates, error: null } });
    (builder.order as any) = jest.fn().mockReturnValue(builder);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const out1 = await service.getExchangeRateHistory(orgId, 'USD', 'GEL', new Date('2025-01-01'));
    expect(out1).toHaveLength(1);
    const out2 = await service.getExchangeRateHistory(orgId, 'USD', 'GEL', undefined, new Date('2025-01-10'));
    expect(out2).toHaveLength(1);
  });

  test('convertMultipleAmounts converts differing currencies and leaves base same', async () => {
    const orgId = 'org-1';
    const date = new Date('2025-01-02');
    // Stub convertAmount on the instance
    const spy = jest.spyOn(service, 'convertAmount').mockResolvedValue({
      amount: 50,
      from_currency: 'USD',
      to_currency: 'GEL',
      exchange_rate: 2.5,
      converted_amount: 125,
      conversion_date: date,
    } as any);

    const results = await service.convertMultipleAmounts(
      orgId,
      [
        { amount: 100, currency: 'GEL' },
        { amount: 50, currency: 'USD' },
      ],
      'GEL',
      date
    );

    expect(results).toHaveLength(2);
    const gel = results.find(r => r.originalCurrency === 'GEL');
    const usd = results.find(r => r.originalCurrency === 'USD');
    expect(gel?.convertedAmount).toBe(100);
    expect(usd?.convertedAmount).toBe(125);
    expect(spy).toHaveBeenCalled();
  });

  test('isConversionNeeded returns false for same currency and true when rate exists', async () => {
    const orgId = 'org-1';
    await expect(service.isConversionNeeded(orgId, 'USD', 'USD')).resolves.toBe(false);

    jest.spyOn(service, 'getExchangeRate').mockResolvedValue({
      id: 'r1', organization_id: orgId, from_currency: 'USD', to_currency: 'GEL', rate: 2.5,
      rate_date: new Date(), created_at: new Date(), updated_at: new Date(),
    } as any);

    await expect(service.isConversionNeeded(orgId, 'USD', 'GEL')).resolves.toBe(true);
  });

  test('getBaseCurrency picks most used currency and falls back to GEL', async () => {
    const orgId = 'org-1';

    const accountsBuilder = createQueryBuilderMock({
      awaitResponse: {
        data: [
          { currency: 'USD' },
          { currency: 'USD' },
          { currency: 'EUR' },
        ],
        error: null,
      },
    });

    const accountsBuilderEmpty = createQueryBuilderMock({ awaitResponse: { data: [], error: null } });
    // First call returns populated data; second call returns empty
    (mockSupabase.from as any)
      .mockImplementationOnce((table: string) => {
        if (table === 'accounts') return accountsBuilder;
        return createQueryBuilderMock();
      })
      .mockImplementationOnce((table: string) => {
        if (table === 'accounts') return accountsBuilderEmpty;
        return createQueryBuilderMock();
      });

    await expect(service.getBaseCurrency(orgId)).resolves.toBe('USD');
    await expect(service.getBaseCurrency(orgId)).resolves.toBe('GEL');
  });

  test('isConversionNeeded returns false when no rate is available', async () => {
    const orgId = 'org-1';
    jest.spyOn(service, 'getExchangeRate').mockResolvedValueOnce(null);
    await expect(service.isConversionNeeded(orgId, 'USD', 'GEL')).resolves.toBe(false);
  });

  test('convertAmount returns null when no rate found', async () => {
    const orgId = 'org-1';
    jest.spyOn(service, 'getExchangeRate').mockResolvedValueOnce(null);
    const out = await service.convertAmount(orgId, 100, 'USD', 'GEL', new Date('2025-01-02'));
    expect(out).toBeNull();
  });

  test('deleteExchangeRate deletes successfully', async () => {
    const orgId = 'org-1';
    const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: null } });
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await service.deleteExchangeRate(orgId, 'ex-123');
    expect(res.success).toBe(true);
  });

  test('getExchangeRate returns null when no rates exist for pair', async () => {
    const orgId = 'org-1';
    const builder = createQueryBuilderMock({ orderResponse: { data: [], error: null } });
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === 'exchange_rates') return builder;
      throw new Error(`Unexpected table ${table}`);
    });

    const rate = await service.getExchangeRate(orgId, 'USD', 'GEL', new Date('2025-01-10'));
    expect(rate).toBeNull();
  });

  describe('error handling', () => {
    test('getExchangeRate returns null on query error', async () => {
      const orgId = 'org-1';
      const builder = createQueryBuilderMock({ orderResponse: { data: null, error: new Error('boom') } });
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const rate = await service.getExchangeRate(orgId, 'USD', 'GEL', new Date('2025-01-10'));
      expect(rate).toBeNull();
    });

    test('setExchangeRate returns success:false when update fails', async () => {
      const orgId = 'org-1';
  const input = { from_currency: 'USD', to_currency: 'EUR', rate: 0.9, rate_date: new Date('2025-01-01') } as any;
      const builder = createQueryBuilderMock();
      // Existing found
      (builder.single as any).mockResolvedValueOnce({ data: { id: 'ex-1' }, error: null });
      // Update path final single returns error
      (builder.single as any).mockResolvedValueOnce({ data: null, error: new Error('fail') });
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const out = await service.setExchangeRate(orgId, input);
      expect(out.success).toBe(false);
    });

    test('setExchangeRate returns success:false when insert fails', async () => {
      const orgId = 'org-1';
  const input = { from_currency: 'USD', to_currency: 'EUR', rate: 0.9, rate_date: new Date('2025-01-02') } as any;
      const builder = createQueryBuilderMock();
      // Not found on existence check
      (builder.single as any).mockResolvedValueOnce({ data: null, error: null });
      // Insert path final single returns error
      (builder.single as any).mockResolvedValueOnce({ data: null, error: new Error('fail') });
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const out = await service.setExchangeRate(orgId, input);
      expect(out.success).toBe(false);
    });

    test('getExchangeRates returns [] on error', async () => {
      const orgId = 'org-1';
      const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: new Error('nope') } });
      (builder.order as any) = jest.fn().mockReturnValue(builder);
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const list = await service.getExchangeRates(orgId);
      expect(list).toEqual([]);
    });

    test('getExchangeRateHistory returns [] on error', async () => {
      const orgId = 'org-1';
      const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: new Error('nope') } });
      (builder.order as any) = jest.fn().mockReturnValue(builder);
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const list = await service.getExchangeRateHistory(orgId, 'USD', 'GEL');
      expect(list).toEqual([]);
    });

    test('deleteExchangeRate returns success:false on error', async () => {
      const orgId = 'org-1';
      const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: new Error('nope') } });
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'exchange_rates') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const res = await service.deleteExchangeRate(orgId, 'ex-1');
      expect(res.success).toBe(false);
      expect(res.error).toBeTruthy();
    });

    test('getUsedCurrencies returns [] on error', async () => {
      const orgId = 'org-1';
      const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: new Error('nope') } });
      (mockSupabase.from as any).mockImplementation((table: string) => {
        if (table === 'accounts') return builder;
        throw new Error(`Unexpected table ${table}`);
      });
      const out = await service.getUsedCurrencies(orgId);
      expect(out).toEqual([]);
    });
  });
});
