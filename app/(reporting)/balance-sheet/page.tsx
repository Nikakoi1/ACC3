/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { reportService } from '@/lib/services/reportService';
import { Calendar, Download, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';

/**
 * Balance Sheet page component
 * Displays the financial position at a specific date
 */
export default function BalanceSheetPage() {
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportFormat, setReportFormat] = useState<'detailed' | 'summary'>('detailed');
  const [comparisonPeriod, setComparisonPeriod] = useState<'none' | 'previous_month' | 'previous_year'>('none');

  // Fetch balance sheet data
  const { data: balanceSheetResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['balance-sheet', asOfDate, reportFormat, comparisonPeriod],
    queryFn: async () => {
      const date = asOfDate ? new Date(asOfDate) : new Date();
      return await reportService.generateBalanceSheet('org-id', date);
    },
    staleTime: 30000, // 30 seconds
  });

  const balanceSheet = balanceSheetResponse?.data;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const getChangeIndicator = (current: number, previous: number) => {
    if (!previous || previous === 0) return null;
    
    const change = ((current - previous) / Math.abs(previous)) * 100;
    const isPositive = change > 0;
    
    return (
      <div className={`flex items-center text-xs ${
        isPositive ? 'text-green-600' : 'text-red-600'
      }`}>
        {isPositive ? (
          <TrendingUp className="w-3 h-3 mr-1" />
        ) : (
          <TrendingDown className="w-3 h-3 mr-1" />
        )}
        {Math.abs(change).toFixed(1)}%
      </div>
    );
  };

  const handleExport = () => {
    if (!balanceSheet) return;
    
    // Create CSV content
    const csvContent = [
      ['BALANCE SHEET', '', '', ''],
      [`As of ${asOfDate ? new Date(asOfDate).toLocaleDateString() : 'N/A'}`, '', '', ''],
      ['', '', '', ''],
      ['ASSETS', '', '', ''],
      ...balanceSheet.assets.map((asset: any) => [
        asset.account_name,
        formatCurrency(asset.balance),
        '',
        ''
      ]),
      ['Total Assets', formatCurrency(balanceSheet.total_assets), '', ''],
      ['', '', '', ''],
      ['LIABILITIES', '', '', ''],
      ...balanceSheet.liabilities.map((liability: any) => [
        liability.account_name,
        formatCurrency(liability.balance),
        '',
        ''
      ]),
      ['Total Liabilities', formatCurrency(balanceSheet.total_liabilities), '', ''],
      ['', '', '', ''],
      ['EQUITY', '', '', ''],
      ...balanceSheet.equity.map((equity: any) => [
        equity.account_name,
        formatCurrency(equity.balance),
        '',
        ''
      ]),
      ['Total Equity', formatCurrency(balanceSheet.total_equity), '', ''],
      ['Total Liabilities and Equity', formatCurrency((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0)), '', ''],
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `balance-sheet-${asOfDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Balance Sheet</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to generate balance sheet. Please try again.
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
          <h1 className="text-2xl font-bold text-gray-900">Balance Sheet</h1>
          <p className="text-gray-600 mt-1">
            Financial position at a specific point in time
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
          <Button onClick={handleExport} disabled={isLoading || !balanceSheet}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Report Format
            </label>
            <Select
              value={reportFormat}
              onValueChange={(value) => setReportFormat(value as 'detailed' | 'summary')}
            >
              <option value="detailed">Detailed</option>
              <option value="summary">Summary</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Compare to
            </label>
            <Select
              value={comparisonPeriod}
              onValueChange={(value) => setComparisonPeriod(value as any)}
            >
              <option value="none">No Comparison</option>
              <option value="previous_month">Previous Month</option>
              <option value="previous_year">Previous Year</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Balance Sheet Content */}
      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-2">Generating balance sheet...</p>
        </div>
      ) : balanceSheet ? (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 text-center">
              Balance Sheet
            </h2>
            <p className="text-center text-gray-600 mt-1">
              As of {asOfDate ? new Date(asOfDate).toLocaleDateString() : 'N/A'}
            </p>
          </div>

          <div className="p-6 space-y-8">
            {/* Assets Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">ASSETS</h3>
              <div className="space-y-2">
                {balanceSheet.assets?.map((asset: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-900">{asset.account_name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="font-mono">{formatCurrency(asset.balance)}</span>
                      {comparisonPeriod !== 'none' && asset.previousBalance && 
                        getChangeIndicator(asset.balance, asset.previousBalance)
                      }
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center py-3 border-t-2 border-gray-300 font-bold">
                  <span className="text-gray-900">Total Assets</span>
                  <span className="font-mono text-lg">{formatCurrency(balanceSheet.total_assets || 0)}</span>
                </div>
              </div>
            </div>

            {/* Liabilities Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">LIABILITIES</h3>
              <div className="space-y-2">
                {balanceSheet.liabilities?.map((liability: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-900">{liability.account_name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="font-mono">{formatCurrency(liability.balance)}</span>
                      {comparisonPeriod !== 'none' && liability.previousBalance && 
                        getChangeIndicator(liability.balance, liability.previousBalance)
                      }
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center py-3 border-t border-gray-200 font-semibold">
                  <span className="text-gray-900">Total Liabilities</span>
                  <span className="font-mono">{formatCurrency(balanceSheet.total_liabilities || 0)}</span>
                </div>
              </div>
            </div>

            {/* Equity Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">EQUITY</h3>
              <div className="space-y-2">
                {balanceSheet.equity?.map((equity: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-900">{equity.account_name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="font-mono">{formatCurrency(equity.balance)}</span>
                      {comparisonPeriod !== 'none' && equity.previousBalance && 
                        getChangeIndicator(equity.balance, equity.previousBalance)
                      }
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center py-3 border-t border-gray-200 font-semibold">
                  <span className="text-gray-900">Total Equity</span>
                  <span className="font-mono">{formatCurrency(balanceSheet.total_equity || 0)}</span>
                </div>
              </div>
            </div>

            {/* Total Section */}
            <div className="border-t-2 border-gray-300 pt-4">
              <div className="flex justify-between items-center py-3 font-bold text-lg">
                <span className="text-gray-900">Total Liabilities and Equity</span>
                <span className="font-mono">{formatCurrency((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))}</span>
              </div>
            </div>

            {/* Balance Check */}
            <div className={`border rounded-lg p-4 ${
              Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))) < 0.01
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              <div className="text-center">
                <h4 className={`font-medium ${
                  Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))) < 0.01
                    ? 'text-green-800'
                    : 'text-red-800'
                }`}>
                  {Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))) < 0.01
                    ? 'Balance Sheet is Balanced'
                    : 'Balance Sheet is Out of Balance'
                  }
                </h4>
                <p className={`text-sm mt-1 ${
                  Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))) < 0.01
                    ? 'text-green-700'
                    : 'text-red-700'
                }`}>
                  {Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))) < 0.01
                    ? 'Assets equal Liabilities + Equity'
                    : `Difference: ${formatCurrency(Math.abs((balanceSheet.total_assets || 0) - ((balanceSheet.total_liabilities || 0) + (balanceSheet.total_equity || 0))))}`
                  }
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-600">No balance sheet data available for the selected date.</p>
        </div>
      )}
    </div>
  );
}