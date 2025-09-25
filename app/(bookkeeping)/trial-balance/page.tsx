/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Double-Entry Integrity, Data Reliability]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { accountService } from '@/lib/services/accountService';
import { useCurrentOrganization } from '@/lib/hooks/useCurrentOrganization';
import { Calendar, Download, RefreshCw, AlertTriangle, CheckCircle } from 'lucide-react';

/**
 * Trial Balance page component
 * Displays the trial balance report to verify double-entry accuracy
 */
export default function TrialBalancePage() {
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [includeZeroBalances, setIncludeZeroBalances] = useState(false);

  // Resolve current organization
  const { organizationId, isLoading: isOrgLoading, error: orgError } = useCurrentOrganization();

  // Fetch trial balance
  const { data: trialBalanceResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['trial-balance', organizationId, asOfDate, includeZeroBalances],
    queryFn: async () => {
      const date = asOfDate ? new Date(asOfDate) : new Date();
      console.log('🔥 CALLING getTrialBalance with:', { organizationId, asOfDate, date: date.toISOString() });
      const result = await accountService.getTrialBalance(organizationId as string, date);
      console.log('🔥 getTrialBalance result:', result);
      return result;
    },
    enabled: !!organizationId,
    staleTime: 30000, // 30 seconds
  });

  const balances = trialBalanceResponse?.data || [];

  // Fetch draft entries count for informational purposes
  const { data: draftEntriesResponse } = useQuery({
    queryKey: ['draft-entries-count', organizationId],
    queryFn: async () => {
      if (!organizationId) return { count: 0 };
      
      // This would be better as a proper API endpoint, but for now we can use a simple count
      // In a real implementation, you'd want to add this to journalEntryService
      try {
        const supabase = (await import('@/lib/supabase/client')).supabaseClient;
        const { count, error } = await supabase
          .from('journal_entries')
          .select('*', { count: 'exact', head: true })
          .eq('organization_id', organizationId)
          .eq('status', 'draft');
        
        if (error) {
          console.error('Error fetching draft entries count:', error);
          return { count: 0 };
        }
        
        return { count: count || 0 };
      } catch (error) {
        console.error('Error in draft entries query:', error);
        return { count: 0 };
      }
    },
    enabled: !!organizationId,
    staleTime: 30000,
  });

  const draftEntriesCount = draftEntriesResponse?.count || 0;

  // Debug draft entries count
  console.log('=== TRIAL BALANCE DEBUG ===');
  console.log('Draft entries count:', draftEntriesCount);
  console.log('Organization ID:', organizationId);
  console.log('Organization isLoading:', isOrgLoading);
  console.log('Organization error:', orgError);
  console.log('localStorage currentOrganizationId:', typeof window !== 'undefined' ? localStorage.getItem('currentOrganizationId') : 'N/A');
  console.log('localStorage lastOrgId:', typeof window !== 'undefined' ? localStorage.getItem('lastOrgId') : 'N/A');
  console.log('As of date:', asOfDate);
  console.log('Include zero balances:', includeZeroBalances);
  console.log('Raw balances data:', balances);
  console.log('Balances length:', balances.length);
  console.log('Trial balance response:', trialBalanceResponse);

  // Calculate totals
  const totals = balances.reduce(
    (acc, balance) => ({
      debit: acc.debit + balance.debit_balance,
      credit: acc.credit + balance.credit_balance,
    }),
    { debit: 0, credit: 0 }
  );

  const isBalanced = Math.abs(totals.debit - totals.credit) < 0.01;

  // Filter balances
  const filteredBalances = includeZeroBalances 
    ? balances 
    : balances.filter(balance => 
        Math.abs(balance.debit_balance) > 0.01 || Math.abs(balance.credit_balance) > 0.01
      );

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  // Handle organization loading/error states
  if (isOrgLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  if (orgError) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Organization Error</h3>
          <p className="text-red-700 text-sm mt-1">{orgError}</p>
        </div>
      </div>
    );
  }

  const handleExport = () => {
    // Export functionality
    const csvContent = [
      ['Account Code', 'Account Name', 'Debit Balance', 'Credit Balance'].join(','),
      ...filteredBalances.map(balance => [
        balance.account_code,
        `"${balance.account_name}"`,
        balance.debit_balance.toFixed(2),
        balance.credit_balance.toFixed(2)
      ].join(',')),
      ['', 'TOTALS', totals.debit.toFixed(2), totals.credit.toFixed(2)].join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trial-balance-${asOfDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Trial Balance</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to load trial balance. Please try again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Trial Balance</h1>
          <p className="text-gray-600 mt-1">
            Verify the accuracy of your double-entry bookkeeping
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={handleExport} disabled={isLoading || filteredBalances.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              As of Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="includeZeroBalances"
              checked={includeZeroBalances}
              onChange={(e) => setIncludeZeroBalances(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="includeZeroBalances" className="text-sm text-gray-700">
              Include zero balances
            </label>
          </div>
        </div>
      </div>

      {/* Draft Entries Information */}
      {draftEntriesCount > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center">
            <AlertTriangle className="w-5 h-5 text-yellow-600 mr-2" />
            <div className="flex-1">
              <h3 className="font-medium text-yellow-800">
                Draft Entries Not Included
              </h3>
              <p className="text-sm text-yellow-700 mt-1">
                You have {draftEntriesCount} draft journal {draftEntriesCount === 1 ? 'entry' : 'entries'} that are not included in this trial balance. 
                Only posted entries appear in financial reports. 
                <a href="/journal-entries" className="underline hover:no-underline ml-1">
                  Review and post your draft entries
                </a> to include them in the trial balance.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Balance Status */}
      <div className={`border rounded-lg p-4 ${
        isBalanced 
          ? 'bg-green-50 border-green-200' 
          : 'bg-red-50 border-red-200'
      }`}>
        <div className="flex items-center">
          {isBalanced ? (
            <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
          )}
          <div className="flex-1">
            <h3 className={`font-medium ${
              isBalanced ? 'text-green-800' : 'text-red-800'
            }`}>
              {isBalanced ? 'Trial Balance is Balanced' : 'Trial Balance is Out of Balance'}
            </h3>
            <p className={`text-sm mt-1 ${
              isBalanced ? 'text-green-700' : 'text-red-700'
            }`}>
              {isBalanced 
                ? 'Total debits equal total credits. Your books are in balance.'
                : `Difference: ${formatCurrency(Math.abs(totals.debit - totals.credit))}`
              }
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-600">Total Debits</div>
            <div className="font-mono font-medium">{formatCurrency(totals.debit)}</div>
            <div className="text-sm text-gray-600 mt-2">Total Credits</div>
            <div className="font-mono font-medium">{formatCurrency(totals.credit)}</div>
          </div>
        </div>
      </div>

      {/* Trial Balance Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-600 mt-2">Loading trial balance...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Code</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Type</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Starting Debit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Starting Credit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Debit Turnover</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Credit Turnover</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Ending Debit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Ending Credit</th>
                </tr>
              </thead>
              <tbody>
                {filteredBalances.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                      <div>
                        <p>No account balances found for the selected date.</p>
                        <p className="text-sm mt-2">
                          This usually means all journal entries are in draft status.
                          <br />
                          <a href="/journal-entries" className="text-blue-600 underline hover:no-underline">
                            Check journal entries →
                          </a>
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <>
                    {filteredBalances.map((balance) => {
                      // Calculation logic for debit/credit split
                      const isDebitType = balance.account_type === 'asset' || balance.account_type === 'expense';
                      const startingDebit = isDebitType && balance.opening_balance > 0 ? balance.opening_balance : 0;
                      const startingCredit = !isDebitType && balance.opening_balance < 0 ? -balance.opening_balance : 0;
                      const endingDebit = isDebitType && balance.closing_balance > 0 ? balance.closing_balance : 0;
                      const endingCredit = !isDebitType && balance.closing_balance < 0 ? -balance.closing_balance : 0;
                      return (
                        <tr key={balance.account_id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <span className="text-sm font-mono text-gray-900">{balance.account_code}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium text-gray-900">{balance.account_name}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">{balance.account_type.replace('_', ' ').toUpperCase()}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{startingDebit !== 0 ? formatCurrency(startingDebit) : '—'}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{startingCredit !== 0 ? formatCurrency(startingCredit) : '—'}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{balance.period_debits !== 0 ? formatCurrency(balance.period_debits) : '—'}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{balance.period_credits !== 0 ? formatCurrency(balance.period_credits) : '—'}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{endingDebit !== 0 ? formatCurrency(endingDebit) : '—'}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-sm font-mono text-gray-900">{endingCredit !== 0 ? formatCurrency(endingCredit) : '—'}</span>
                          </td>
                        </tr>
                      );
                    })}
                    {/* Totals Row */}
                    <tr className="bg-gray-50 border-t-2 border-gray-300 font-semibold">
                      <td className="px-4 py-3" colSpan={3}>
                        <span className="text-sm font-medium text-gray-900">TOTALS</span>
                      </td>
                      <td className="px-4 py-3 text-right" colSpan={6}></td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Additional Information */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-800 mb-2">About Trial Balance</h4>
        <p className="text-sm text-blue-700">
          The trial balance is a bookkeeping report that lists the total debits and credits for each account. 
          In double-entry bookkeeping, the total of all debits must equal the total of all credits. 
          If they don't match, there may be errors in your journal entries that need to be corrected.
        </p>
      </div>
    </div>
  );
}