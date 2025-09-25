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
import { 
  Calendar, 
  Download, 
  RefreshCw, 
  TrendingUp, 
  TrendingDown,
  DollarSign,
  BarChart3
} from 'lucide-react';

/**
 * Income Statement page component
 * Displays revenue, expenses, and net income for a period
 */
export default function IncomeStatementPage() {
  const [fromDate, setFromDate] = useState(
    new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]
  );
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportFormat, setReportFormat] = useState<'detailed' | 'summary'>('detailed');
  const [comparisonPeriod, setComparisonPeriod] = useState<'none' | 'previous_year' | 'previous_period'>('none');

  // Fetch income statement data
  const { data: incomeStatementResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['income-statement', fromDate, toDate, reportFormat, comparisonPeriod],
    queryFn: async () => {
      if (!fromDate || !toDate) return { data: null, error: 'Date range required' };
      const startDate = new Date(fromDate);
      const endDate = new Date(toDate);
      return await reportService.generateIncomeStatement('org-id', startDate, endDate);
    },
    staleTime: 30000, // 30 seconds
  });

  const incomeStatement = incomeStatementResponse?.data;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatPercentage = (value: number, total: number) => {
    if (total === 0) return '0.0%';
    return ((value / total) * 100).toFixed(1) + '%';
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
    if (!incomeStatement) return;
    
    // Create CSV content
    const csvContent = [
      ['INCOME STATEMENT', '', '', ''],
      [`For the period ${fromDate} to ${toDate}`, '', '', ''],
      ['', '', '', ''],
      ['REVENUE', '', '', ''],
      ...incomeStatement.revenue.map((revenue: any) => [
        revenue.account_name,
        formatCurrency(revenue.balance),
        formatPercentage(revenue.balance, incomeStatement.total_revenue),
        ''
      ]),
      ['Total Revenue', formatCurrency(incomeStatement.total_revenue), '100.0%', ''],
      ['', '', '', ''],
      ['EXPENSES', '', '', ''],
      ...incomeStatement.expenses.map((expense: any) => [
        expense.account_name,
        formatCurrency(expense.balance),
        formatPercentage(expense.balance, incomeStatement.total_revenue),
        ''
      ]),
      ['Total Expenses', formatCurrency(incomeStatement.total_expenses), formatPercentage(incomeStatement.total_expenses, incomeStatement.total_revenue), ''],
      ['', '', '', ''],
      ['NET INCOME', formatCurrency(incomeStatement.net_income), formatPercentage(incomeStatement.net_income, incomeStatement.total_revenue), ''],
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `income-statement-${fromDate}-to-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickPeriod = (period: string) => {
    const today = new Date();
    let start: Date;
    let end: Date;

    switch (period) {
      case 'current_month':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        break;
      case 'previous_month':
        start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        end = new Date(today.getFullYear(), today.getMonth(), 0);
        break;
      case 'current_quarter':
        const quarterStart = Math.floor(today.getMonth() / 3) * 3;
        start = new Date(today.getFullYear(), quarterStart, 1);
        end = new Date(today.getFullYear(), quarterStart + 3, 0);
        break;
      case 'current_year':
        start = new Date(today.getFullYear(), 0, 1);
        end = new Date(today.getFullYear(), 11, 31);
        break;
      default:
        return;
    }

    setFromDate(start.toISOString().split('T')[0]);
    setToDate(end.toISOString().split('T')[0]);
  };

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Income Statement</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to generate income statement. Please try again.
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
          <h1 className="text-2xl font-bold text-gray-900">Income Statement</h1>
          <p className="text-gray-600 mt-1">
            Revenue, expenses, and net income for a specific period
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
          <Button onClick={handleExport} disabled={isLoading || !incomeStatement}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              From Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              To Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Quick Periods
            </label>
            <Select
              value=""
              onValueChange={handleQuickPeriod}
            >
              <option value="">Select Period</option>
              <option value="current_month">Current Month</option>
              <option value="previous_month">Previous Month</option>
              <option value="current_quarter">Current Quarter</option>
              <option value="current_year">Current Year</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Report Format
            </label>
            <Select
              value={reportFormat}
              onValueChange={(value: 'detailed' | 'summary') => setReportFormat(value)}
            >
              <option value="detailed">Detailed</option>
              <option value="summary">Summary</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Comparison
            </label>
            <Select
              value={comparisonPeriod}
              onValueChange={(value: 'none' | 'previous_year' | 'previous_period') => setComparisonPeriod(value)}
            >
              <option value="none">None</option>
              <option value="previous_year">Previous Year</option>
              <option value="previous_period">Previous Period</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {incomeStatement && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <TrendingUp className="w-8 h-8 text-green-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(incomeStatement.total_revenue)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <TrendingDown className="w-8 h-8 text-red-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Total Expenses</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(incomeStatement.total_expenses)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <DollarSign className={`w-8 h-8 mr-3 ${
                incomeStatement.net_income >= 0 ? 'text-green-500' : 'text-red-500'
              }`} />
              <div>
                <p className="text-sm font-medium text-gray-600">Net Income</p>
                <p className={`text-2xl font-bold ${
                  incomeStatement.net_income >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {formatCurrency(incomeStatement.net_income)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <BarChart3 className="w-8 h-8 text-blue-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Profit Margin</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatPercentage(incomeStatement.net_income, incomeStatement.total_revenue)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Income Statement */}
      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Generating income statement...</p>
        </div>
      ) : incomeStatement ? (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 text-center">
            <h2 className="text-xl font-bold text-gray-900">INCOME STATEMENT</h2>
            <p className="text-gray-600 mt-1">
              For the period {fromDate ? new Date(fromDate).toLocaleDateString() : 'N/A'} to {toDate ? new Date(toDate).toLocaleDateString() : 'N/A'}
            </p>
          </div>

          <div className="p-6 space-y-8">
            {/* Revenue Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">REVENUE</h3>
              <div className="space-y-2">
                {incomeStatement.revenue?.map((revenue: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-900">{revenue.account_name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="font-mono">{formatCurrency(revenue.balance)}</span>
                      <span className="text-xs text-gray-500 w-12 text-right">
                        {formatPercentage(revenue.balance, incomeStatement.total_revenue)}
                      </span>
                      {comparisonPeriod !== 'none' && revenue.previousBalance && 
                        getChangeIndicator(revenue.balance, revenue.previousBalance)
                      }
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center py-3 border-t-2 border-gray-300 font-bold">
                  <span className="text-gray-900">Total Revenue</span>
                  <div className="flex items-center space-x-4">
                    <span className="font-mono text-lg">{formatCurrency(incomeStatement.total_revenue || 0)}</span>
                    <span className="text-xs text-gray-500 w-12 text-right">100.0%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Expenses Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">EXPENSES</h3>
              <div className="space-y-2">
                {incomeStatement.expenses?.map((expense: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-900">{expense.account_name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="font-mono">{formatCurrency(expense.balance)}</span>
                      <span className="text-xs text-gray-500 w-12 text-right">
                        {formatPercentage(expense.balance, incomeStatement.total_revenue)}
                      </span>
                      {comparisonPeriod !== 'none' && expense.previousBalance && 
                        getChangeIndicator(expense.balance, expense.previousBalance)
                      }
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center py-3 border-t border-gray-200 font-semibold">
                  <span className="text-gray-900">Total Expenses</span>
                  <div className="flex items-center space-x-4">
                    <span className="font-mono">{formatCurrency(incomeStatement.total_expenses || 0)}</span>
                    <span className="text-xs text-gray-500 w-12 text-right">
                      {formatPercentage(incomeStatement.total_expenses, incomeStatement.total_revenue)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Income Section */}
            <div className="border-t-2 border-gray-300 pt-4">
              <div className="flex justify-between items-center py-3 font-bold text-lg">
                <span className="text-gray-900">NET INCOME</span>
                <div className="flex items-center space-x-4">
                  <span className={`font-mono ${
                    incomeStatement.net_income >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(incomeStatement.net_income || 0)}
                  </span>
                  <span className="text-xs text-gray-500 w-12 text-right">
                    {formatPercentage(incomeStatement.net_income, incomeStatement.total_revenue)}
                  </span>
                </div>
              </div>
            </div>

            {/* Performance Indicator */}
            <div className={`border rounded-lg p-4 ${
              incomeStatement.net_income >= 0
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              <div className="text-center">
                <h4 className={`font-medium ${
                  incomeStatement.net_income >= 0
                    ? 'text-green-800'
                    : 'text-red-800'
                }`}>
                  {incomeStatement.net_income >= 0 ? 'Profitable Period' : 'Loss Period'}
                </h4>
                <p className={`text-sm mt-1 ${
                  incomeStatement.net_income >= 0
                    ? 'text-green-700'
                    : 'text-red-700'
                }`}>
                  {incomeStatement.net_income >= 0 
                    ? `Profit margin of ${formatPercentage(incomeStatement.net_income, incomeStatement.total_revenue)}`
                    : `Loss of ${formatCurrency(Math.abs(incomeStatement.net_income))}`
                  }
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-600">No income statement data available for the selected period.</p>
        </div>
      )}
    </div>
  );
}