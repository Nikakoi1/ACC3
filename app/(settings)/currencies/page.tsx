/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2025-09-23
 */

'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { supabaseClient } from '@/lib/supabase/client';
import { useCurrentOrganization } from '@/lib/hooks/useCurrentOrganization';
import { CURRENCY_METADATA } from '@/lib/types/currency';
import { 
  DollarSign, 
  Plus, 
  Edit3, 
  Trash2,
  Check,
  X,
  Search,
  Download,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Globe,
  Calculator,
  Star,
  StarOff
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

interface Currency {
  id: string;
  code: string;
  name: string;
  name_ka?: string;
  symbol: string;
  exchange_rate: number;
  is_base_currency: boolean;
  is_active: boolean;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

interface ExchangeRateHistory {
  id: string;
  currency_id: string;
  rate: number;
  rate_date: string;
  created_at: string;
}

/**
 * Currencies page component
 * Manages currencies and exchange rates for multi-currency accounting
 */
export default function CurrenciesPage() {
  const { organizationId, isLoading: orgLoading, error: orgError } = useCurrentOrganization();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isCreating, setIsCreating] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<string | null>(null);
  const [showRateHistory, setShowRateHistory] = useState<string | null>(null);
  const [usingMock, setUsingMock] = useState(false);
  const [currencyForm, setCurrencyForm] = useState<Partial<Currency>>({
    code: '',
    name: '',
    name_ka: '',
    symbol: '',
    exchange_rate: 1,
    is_base_currency: false,
    is_active: true
  });

  const queryClient = useQueryClient();

  // Fetch organization auto_exchange_rates toggle state (minimal)
  const { data: orgSettings } = useQuery({
    queryKey: ['org-auto-exchange-rates', organizationId],
    enabled: !!organizationId,
    queryFn: async () => {
      const { data, error } = await supabaseClient
        .from('organizations')
        .select('id, auto_exchange_rates')
        .eq('id', organizationId)
        .single();
      if (error) throw error;
  return data as unknown as { id: string; auto_exchange_rates: boolean };
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (next: boolean) => {
      if (!organizationId) throw new Error('No organization');
      const res = await fetch(`/api/organizations/${organizationId}/auto-exchange-rates`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || 'Failed to update setting');
      }
      return (await res.json()) as { auto_exchange_rates: boolean };
    },
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: ['org-auto-exchange-rates', organizationId] });
      const prev = queryClient.getQueryData(['org-auto-exchange-rates', organizationId]);
      queryClient.setQueryData(['org-auto-exchange-rates', organizationId], (old: any) => ({ ...(old || {}), auto_exchange_rates: next }));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['org-auto-exchange-rates', organizationId], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['org-auto-exchange-rates', organizationId] });
    },
  });

  // Fetch currencies
  const { data: currenciesResponse, isLoading } = useQuery({
    queryKey: ['currencies', organizationId],
    enabled: !!organizationId,
    queryFn: async () => {
      setUsingMock(false);
      try {
        const { data, error } = await supabaseClient
          .from('currencies')
          .select('*')
          .eq('organization_id', organizationId)
          .order('is_base_currency', { ascending: false })
          .order('code');

        if (error) {
          throw error;
        }

        const list = (data as unknown as Currency[]) || [];
        if (list.length > 0) {
          return { data: list, mockUsed: false };
        }
      } catch (e) {
        // fall through to mock
      }

      // Mock fallback when API fails or returns empty
      const now = new Date().toISOString();
      const mockCodes = ['GEL', 'USD', 'EUR', 'GBP', 'CHF', 'JPY'] as const;
      const base = 'GEL';
      const mockList: Currency[] = mockCodes.map((code, idx) => ({
        id: `${code.toLowerCase()}-mock`,
        code,
        name: CURRENCY_METADATA[code as keyof typeof CURRENCY_METADATA]?.name || code,
        name_ka: '',
        symbol: CURRENCY_METADATA[code as keyof typeof CURRENCY_METADATA]?.symbol || code,
        exchange_rate: code === base ? 1 : [2.65, 1, 0.92, 0.78, 0.95, 150][idx] || 1,
        is_base_currency: code === base,
        is_active: true,
        organization_id: organizationId!,
        created_at: now,
        updated_at: now,
      }));
      setUsingMock(true);
      return { data: mockList, mockUsed: true };
    },
  });

  const currencies: Currency[] = currenciesResponse?.data || [];

  // Fetch exchange rate history for selected currency
  const { data: rateHistoryResponse } = useQuery({
    queryKey: ['exchange-rate-history', showRateHistory],
    queryFn: async () => {
      if (!showRateHistory) return { data: [], error: null };
      
      const { data, error } = await supabaseClient
        .from('exchange_rate_history')
        .select('*')
        .eq('currency_id', showRateHistory)
  .order('rate_date', { ascending: false })
        .limit(10);

      if (error) throw error;
      return { data: (data as unknown as ExchangeRateHistory[]) || [], error: null };
    },
    enabled: !!showRateHistory,
  });

  const rateHistory: ExchangeRateHistory[] = rateHistoryResponse?.data || [];

  // Fetch latest live exchange rates for displayed currencies to show rate_date/source (T182)
  const { data: latestRatesResponse } = useQuery({
    queryKey: ['latest-exchange-rates', organizationId, currencies.map(c => c.id).join('|')],
    enabled: !!organizationId && currencies.length > 0,
    queryFn: async () => {
      // Determine base currency code; if absent, skip
      const base = currencies.find(c => c.is_base_currency)?.code;
      if (!base) return { data: [], error: null } as { data: any[]; error: null };

      const toCodes = currencies
        .filter(c => !c.is_base_currency)
        .map(c => c.code);

      if (toCodes.length === 0) return { data: [], error: null } as { data: any[]; error: null };

      // Query latest rates for pairs base->toCodes, ordered to allow first-per-to selection client-side
      const query = supabaseClient
        .from('exchange_rates')
        .select('from_currency,to_currency,rate,rate_date,source,organization_id')
        .eq('from_currency', base)
        .eq('organization_id', organizationId)
        .in('to_currency', toCodes)
        .order('to_currency', { ascending: true })
        .order('rate_date', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      return { data: (data as unknown as any[]) || [], error: null };
    },
  });

  // Build a map of latest rate info per destination currency
  const latestRateByToCurrency: Record<string, { rate: number; rate_date: string; source?: string }> = React.useMemo(() => {
    const map: Record<string, { rate: number; rate_date: string; source?: string }> = {};
    for (const row of latestRatesResponse?.data || []) {
      const key = row.to_currency as string;
      if (!map[key]) {
        map[key] = { rate: Number(row.rate), rate_date: row.rate_date as string, source: row.source as string };
      }
    }
    return map;
  }, [latestRatesResponse]);

  // Determine organization-level latest rate_date and preferred source
  const orgLatestRatesSummary = React.useMemo(() => {
    const rows = latestRatesResponse?.data || [];
    if (!rows || rows.length === 0) return null;
    // find the most recent rate_date overall
    let latestRow = rows[0];
    for (const r of rows) {
      if (new Date(r.rate_date) > new Date(latestRow.rate_date)) latestRow = r;
    }
    // prefer source 'nbg' when present for the same latest date
    const sameDateRows = rows.filter(r => new Date(r.rate_date).toISOString() === new Date(latestRow.rate_date).toISOString());
    const nbgRow = sameDateRows.find(r => r.source === 'nbg');
    const chosen = nbgRow || latestRow;
    return { rate_date: chosen.rate_date as string, source: chosen.source as string };
  }, [latestRatesResponse]);

  // Create currency mutation
  const createCurrencyMutation = useMutation({
    mutationFn: async (newCurrency: Omit<Currency, 'id' | 'created_at' | 'updated_at'>) => {
      if (!organizationId || usingMock) throw new Error('Unavailable in mock mode');
      const { data, error } = await supabaseClient
        .from('currencies')
        .insert({
          ...newCurrency,
          organization_id: organizationId
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currencies'] });
      setIsCreating(false);
      setCurrencyForm({
        code: '',
        name: '',
        name_ka: '',
        symbol: '',
        exchange_rate: 1,
        is_base_currency: false,
        is_active: true
      });
    },
  });

  // Update currency mutation
  const updateCurrencyMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Currency> }) => {
      if (!organizationId || usingMock) throw new Error('Unavailable in mock mode');
      const { data, error } = await supabaseClient
        .from('currencies')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currencies'] });
      setEditingCurrency(null);
      setCurrencyForm({
        code: '',
        name: '',
        name_ka: '',
        symbol: '',
        exchange_rate: 1,
        is_base_currency: false,
        is_active: true
      });
    },
  });

  // Delete currency mutation
  const deleteCurrencyMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!organizationId || usingMock) throw new Error('Unavailable in mock mode');
      const { error } = await supabaseClient
        .from('currencies')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currencies'] });
    },
  });

  // Set as base currency mutation
  const setBaseCurrencyMutation = useMutation({
    mutationFn: async (currencyId: string) => {
      // First, remove base currency flag from all currencies
      if (!organizationId || usingMock) throw new Error('Unavailable in mock mode');
      await supabaseClient
        .from('currencies')
        .update({ is_base_currency: false })
        .eq('organization_id', organizationId);

      // Then set the selected currency as base
      const { data, error } = await supabaseClient
        .from('currencies')
        .update({ 
          is_base_currency: true,
          exchange_rate: 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', currencyId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currencies'] });
    },
  });

  const filteredCurrencies = currencies.filter(currency => {
    const matchesSearch = currency.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         currency.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (currency.name_ka?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && currency.is_active) ||
                         (statusFilter === 'inactive' && !currency.is_active);
    return matchesSearch && matchesStatus;
  });

  const handleCreateCurrency = () => {
    if (currencyForm.code && currencyForm.name && currencyForm.symbol && currencyForm.exchange_rate !== undefined) {
      createCurrencyMutation.mutate(currencyForm as Omit<Currency, 'id' | 'created_at' | 'updated_at'>);
    }
  };

  const handleEditCurrency = (currency: Currency) => {
    setEditingCurrency(currency.id);
    setCurrencyForm(currency);
  };

  const handleUpdateCurrency = () => {
    if (editingCurrency && currencyForm.code && currencyForm.name && currencyForm.symbol && currencyForm.exchange_rate !== undefined) {
      updateCurrencyMutation.mutate({
        id: editingCurrency,
        updates: currencyForm
      });
    }
  };

  const handleDeleteCurrency = (currency: Currency) => {
    if (currency.is_base_currency) {
      alert('Cannot delete the base currency. Please set another currency as base first.');
      return;
    }
    
    if (confirm(`Are you sure you want to delete ${currency.code}? This action cannot be undone.`)) {
      deleteCurrencyMutation.mutate(currency.id);
    }
  };

  const handleSetBaseCurrency = (currency: Currency) => {
    if (confirm(`Set ${currency.code} as the base currency? All exchange rates will be relative to this currency.`)) {
      setBaseCurrencyMutation.mutate(currency.id);
    }
  };

  const handleCancel = () => {
    setIsCreating(false);
    setEditingCurrency(null);
    setCurrencyForm({
      code: '',
      name: '',
      name_ka: '',
      symbol: '',
      exchange_rate: 1,
      is_base_currency: false,
      is_active: true
    });
  };

  const addCommonCurrencies = () => {
    const commonCurrencies = [
      { code: 'USD', name: 'US Dollar', symbol: '$', rate: 1 },
      { code: 'EUR', name: 'Euro', symbol: '€', rate: 0.85 },
      { code: 'GBP', name: 'British Pound', symbol: '£', rate: 0.73 },
      { code: 'GEL', name: 'Georgian Lari', symbol: '₾', rate: 2.65 },
      { code: 'RUB', name: 'Russian Ruble', symbol: '₽', rate: 92.50 }
    ];

    commonCurrencies.forEach(currency => {
      createCurrencyMutation.mutate({
        code: currency.code,
        name: currency.name,
        name_ka: '',
        symbol: currency.symbol,
        exchange_rate: currency.rate,
        is_base_currency: currency.code === 'USD',
        is_active: true,
        organization_id: 'org-id'
      });
    });
  };

  const handleExport = () => {
    if (currencies.length === 0) return;

    const exportData = currencies.map(currency => ({
      'Currency Code': currency.code,
      'Currency Name': currency.name,
      'Georgian Name': currency.name_ka || '',
      'Symbol': currency.symbol,
      'Exchange Rate': currency.exchange_rate,
      'Base Currency': currency.is_base_currency ? 'Yes' : 'No',
      'Status': currency.is_active ? 'Active' : 'Inactive',
      'Created': new Date(currency.created_at).toLocaleDateString(),
      'Updated': new Date(currency.updated_at).toLocaleDateString()
    }));

    if (exportData.length === 0) return;

    const firstRow = exportData[0];
    if (!firstRow) return;

    const csvContent = [
      Object.keys(firstRow).join(','),
      ...exportData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'currencies.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const getExchangeRateTrend = (currency: Currency) => {
    if (rateHistory.length < 2 || showRateHistory !== currency.id) return null;
    
    const latest = rateHistory[0]?.rate || currency.exchange_rate;
    const previous = rateHistory[1]?.rate || currency.exchange_rate;
    
    if (latest > previous) return 'up';
    if (latest < previous) return 'down';
    return 'stable';
  };

  const formatExchangeRate = (rate: number) => {
    return rate.toFixed(4);
  };

  const baseCurrency = currencies.find(c => c.is_base_currency);

  if (orgLoading || !organizationId) {
    return (
      <div className="p-8 text-center">
        <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
        <p className="text-gray-600">Resolving organization...</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Org-level Auto Exchange Rates toggle */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between" aria-live="polite">
        <div>
          <h3 className="text-sm font-medium text-gray-900">Automatic Exchange Rates (NBG)</h3>
          <p className="text-sm text-gray-600 mt-1">If enabled, daily NBG rates will be ingested for this organization.</p>
        </div>
        <label className="inline-flex items-center space-x-2">
          <Checkbox
            checked={!!orgSettings?.auto_exchange_rates}
            onCheckedChange={(v) => {
              const next = Boolean(v);
              toggleMutation.mutate(next);
            }}
            aria-label="Toggle automatic exchange rates"
            disabled={!organizationId || toggleMutation.isPending}
          />
          <span className="text-sm text-gray-700">{orgSettings?.auto_exchange_rates ? 'Enabled' : 'Disabled'}</span>
        </label>
      </div>
      {usingMock && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <h3 className="text-amber-800 font-medium">Mock Currencies Active</h3>
          <p className="text-amber-700 text-sm mt-1">
            Showing a temporary mock list until the currency API/source is configured. Create/Update/Delete actions are disabled in this mode.
          </p>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Currencies</h1>
          <p className="text-gray-600 mt-1">
            Manage currencies and exchange rates for multi-currency accounting
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['currencies'] })}
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={currencies.length === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" onClick={addCommonCurrencies} disabled={usingMock} title={usingMock ? 'Disabled in mock mode' : undefined}>
            <Globe className="w-4 h-4 mr-2" />
            Add Common
          </Button>
          <Button onClick={() => setIsCreating(true)} disabled={usingMock} title={usingMock ? 'Disabled in mock mode' : undefined}>
            <Plus className="w-4 h-4 mr-2" />
            New Currency
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Currencies
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="text"
                placeholder="Search by code or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Status Filter
            </label>
            <Select
              value={statusFilter}
              onValueChange={(value: 'all' | 'active' | 'inactive') => setStatusFilter(value)}
            >
              <option value="all">All Currencies</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div className="flex items-end">
            <div className="text-sm text-gray-600">
              <span className="font-medium">{filteredCurrencies.length}</span> currencies found
              {baseCurrency && (
                <div className="mt-1">
                  Base: <span className="font-medium">{baseCurrency.code}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <DollarSign className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Total Currencies</p>
              <p className="text-2xl font-bold text-gray-900">{currencies.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Globe className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Active</p>
              <p className="text-2xl font-bold text-gray-900">
                {currencies.filter(c => c.is_active).length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Star className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Base Currency</p>
              <p className="text-2xl font-bold text-gray-900">
                {baseCurrency?.code || 'None'}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Calculator className="w-8 h-8 text-purple-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Rate</p>
              <p className="text-2xl font-bold text-gray-900">
                {currencies.length > 0 
                  ? (currencies.reduce((sum, c) => sum + c.exchange_rate, 0) / currencies.length).toFixed(2)
                  : '0.00'
                }
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <StarOff className="w-8 h-8 text-indigo-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Last Rates Updated</p>
              <p className="text-sm text-gray-900">
                {orgLatestRatesSummary ? (
                  <>
                    {new Date(orgLatestRatesSummary.rate_date).toLocaleDateString()} ·
                    <span className={`ml-2 inline-flex items-center px-1.5 py-0.5 rounded ${
                      orgLatestRatesSummary.source === 'nbg' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                    }`}>
                      {orgLatestRatesSummary.source || 'manual'}
                    </span>
                  </>
                ) : (
                  <span className="text-gray-500">No live rates</span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingCurrency) && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {isCreating ? 'Add New Currency' : 'Edit Currency'}
            </h3>
            <div className="flex space-x-2">
              <Button
                size="sm"
                onClick={isCreating ? handleCreateCurrency : handleUpdateCurrency}
                disabled={usingMock || createCurrencyMutation.isPending || updateCurrencyMutation.isPending}
              >
                <Check className="w-4 h-4 mr-1" />
                {isCreating ? 'Add' : 'Update'}
              </Button>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Currency Code *
              </label>
              <Input
                value={currencyForm.code || ''}
                onChange={(e) => setCurrencyForm({...currencyForm, code: e.target.value.toUpperCase()})}
                placeholder="USD, EUR, GEL"
                maxLength={3}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Currency Name *
              </label>
              <Input
                value={currencyForm.name || ''}
                onChange={(e) => setCurrencyForm({...currencyForm, name: e.target.value})}
                placeholder="US Dollar, Euro"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Georgian Name
              </label>
              <Input
                value={currencyForm.name_ka || ''}
                onChange={(e) => setCurrencyForm({...currencyForm, name_ka: e.target.value})}
                placeholder="ქართული სახელი"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Currency Symbol *
              </label>
              <Input
                value={currencyForm.symbol || ''}
                onChange={(e) => setCurrencyForm({...currencyForm, symbol: e.target.value})}
                placeholder="$, €, ₾"
                maxLength={5}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Exchange Rate *
              </label>
              <Input
                type="number"
                step="0.0001"
                value={currencyForm.exchange_rate || ''}
                onChange={(e) => setCurrencyForm({...currencyForm, exchange_rate: parseFloat(e.target.value) || 0})}
                placeholder="1.0000"
              />
            </div>
            <div className="flex items-center space-x-4 pt-6">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={currencyForm.is_base_currency || false}
                  onChange={(e) => setCurrencyForm({...currencyForm, is_base_currency: e.target.checked})}
                  className="mr-2"
                />
                Base Currency
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={currencyForm.is_active !== false}
                  onChange={(e) => setCurrencyForm({...currencyForm, is_active: e.target.checked})}
                  className="mr-2"
                />
                Active
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Currencies List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Currency List</h2>
        </div>
        
        {isLoading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading currencies...</p>
          </div>
        ) : filteredCurrencies.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Currency
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Exchange Rate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Last Updated
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredCurrencies.map((currency) => {
                  const trend = getExchangeRateTrend(currency);
                  const latest = !currency.is_base_currency ? latestRateByToCurrency[currency.code] : undefined;
                  return (
                    <tr key={currency.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex items-center mr-3">
                            <span className="text-2xl mr-2">{currency.symbol}</span>
                            {currency.is_base_currency && (
                              <Star className="w-4 h-4 text-yellow-500" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900 flex items-center">
                              {currency.code}
                              {!currency.is_active && (
                                <span className="ml-2 px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">
                                  Inactive
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-500">{currency.name}</div>
                            {currency.name_ka && (
                              <div className="text-sm text-gray-400">{currency.name_ka}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <span className="text-sm font-medium text-gray-900">
                            {formatExchangeRate(currency.exchange_rate)}
                          </span>
                          {trend && trend !== 'stable' && (
                            <div className="ml-2">
                              {trend === 'up' ? (
                                <TrendingUp className="w-4 h-4 text-green-500" />
                              ) : (
                                <TrendingDown className="w-4 h-4 text-red-500" />
                              )}
                            </div>
                          )}
                          {trend === 'stable' && (
                            <Minus className="w-4 h-4 text-gray-400 ml-2" />
                          )}
                        </div>
                        {currency.is_base_currency && (
                          <div className="text-xs text-gray-500">Base currency</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col space-y-1">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            currency.is_active 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {currency.is_active ? 'Active' : 'Inactive'}
                          </span>
                          {currency.is_base_currency && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              <Star className="w-3 h-3 mr-1" />
                              Base
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex flex-col">
                          <span>
                            {new Date(currency.updated_at).toLocaleDateString()}
                          </span>
                          {!currency.is_base_currency && latest && (
                            <span className="text-xs text-gray-600 mt-1">
                              Latest rate: {latest.rate.toFixed(4)} · {new Date(latest.rate_date).toLocaleDateString()} ·
                              <span className={`ml-1 inline-flex items-center px-1.5 py-0.5 rounded ${
                                latest.source === 'nbg'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {latest.source || 'manual'}
                              </span>
                            </span>
                          )}
                          {!currency.is_base_currency && !latest && (
                            <span className="text-xs text-gray-400 mt-1">No live rate found</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditCurrency(currency)}
                        >
                          <Edit3 className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                        {!currency.is_base_currency && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSetBaseCurrency(currency)}
                            disabled={usingMock || setBaseCurrencyMutation.isPending}
                          >
                            <Star className="w-4 h-4 mr-1" />
                            Set Base
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCurrency(currency)}
                          disabled={usingMock || currency.is_base_currency || deleteCurrencyMutation.isPending}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center">
            <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No currencies found.</p>
            <Button className="mt-4" onClick={() => setIsCreating(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Currency
            </Button>
          </div>
        )}
      </div>

      {/* Information Panel */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <div className="flex items-start">
          <AlertCircle className="w-5 h-5 text-blue-500 mt-0.5 mr-3" />
          <div>
            <h3 className="text-sm font-medium text-blue-800 mb-2">About Multi-Currency Support</h3>
            <div className="text-sm text-blue-700 space-y-1">
              <p>• Set one currency as the base currency - all exchange rates are relative to this currency</p>
              <p>• Exchange rates should be updated regularly to reflect current market values</p>
              <p>• The base currency always has an exchange rate of 1.0000</p>
              <p>• Use "Add Common" to quickly add frequently used world currencies</p>
              <p>• Inactive currencies are hidden from transaction forms but maintain historical data</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}