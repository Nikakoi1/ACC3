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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { assetService } from '@/lib/services/assetService';
import { 
  Calculator, 
  Calendar, 
  TrendingDown, 
  Clock, 
  DollarSign, 
  RefreshCw,
  Download,
  Plus,
  Eye,
  PlayCircle
} from 'lucide-react';

/**
 * Depreciation page component
 * Manages asset depreciation schedules and calculations
 */
export default function DepreciationPage() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'list' | 'schedule'>('list');
  
  const queryClient = useQueryClient();

  // Fetch assets for depreciation
  const { data: assetsResponse, isLoading: assetsLoading } = useQuery({
    queryKey: ['assets', 'depreciation'],
    queryFn: async () => {
      return await assetService.getAssets('org-id', { status: 'active' });
    },
  });

  const assets = assetsResponse?.data || [];

  // Fetch depreciation schedule for selected asset
  const { data: scheduleResponse, isLoading: scheduleLoading } = useQuery({
    queryKey: ['depreciation-schedule', selectedAssetId, selectedYear],
    queryFn: async () => {
      if (!selectedAssetId) return { data: [], error: null };
      return await assetService.generateDepreciationSchedule(selectedAssetId, selectedYear);
    },
    enabled: !!selectedAssetId,
  });

  const depreciationSchedule = scheduleResponse?.data || [];

  // Calculate depreciation mutation
  const calculateDepreciationMutation = useMutation({
    mutationFn: async ({ assetId, year }: { assetId: string; year: number }) => {
      return await assetService.generateDepreciationSchedule(assetId, year);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['depreciation-schedule'] });
    },
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString();
  };

  const getDepreciationSummary = () => {
    if (!depreciationSchedule.length) return null;

    const totalDepreciation = depreciationSchedule.reduce(
      (sum, record) => sum + record.depreciation_expense, 
      0
    );
    
    const remainingValue = depreciationSchedule[depreciationSchedule.length - 1]?.ending_book_value || 0;
    
    return {
      totalDepreciation,
      remainingValue,
      monthsRemaining: depreciationSchedule.filter(r => r.depreciation_expense > 0).length,
    };
  };

  const summary = getDepreciationSummary();

  const handleCalculateDepreciation = (assetId: string) => {
    calculateDepreciationMutation.mutate({ assetId, year: selectedYear });
  };

  const handleExportSchedule = () => {
    if (!depreciationSchedule.length) return;

    const csvContent = [
      ['DEPRECIATION SCHEDULE', '', '', '', '', ''],
      [`Asset: ${assets.find(a => a.id === selectedAssetId)?.name || 'Unknown'}`, '', '', '', '', ''],
      [`Year: ${selectedYear}`, '', '', '', '', ''],
      ['', '', '', '', '', ''],
      ['Period', 'Beginning Value', 'Depreciation', 'Accumulated Depreciation', 'Ending Value', 'Status'],
      ...depreciationSchedule.map(record => [
        `${record.year}-${record.month.toString().padStart(2, '0')}`,
        formatCurrency(record.beginning_book_value),
        formatCurrency(record.depreciation_expense),
        formatCurrency(record.accumulated_depreciation),
        formatCurrency(record.ending_book_value),
        record.is_posted ? 'Posted' : 'Calculated'
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `depreciation-schedule-${selectedYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Asset Depreciation</h1>
          <p className="text-gray-600 mt-1">
            Manage asset depreciation schedules and calculations
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['assets', 'depreciation'] })}
            disabled={assetsLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${assetsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={handleExportSchedule}
            disabled={!depreciationSchedule.length}
          >
            <Download className="w-4 h-4 mr-2" />
            Export Schedule
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              View Mode
            </label>
            <Select
              value={viewMode}
              onValueChange={(value: 'list' | 'schedule') => setViewMode(value)}
            >
              <option value="list">Asset List</option>
              <option value="schedule">Depreciation Schedule</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Asset
            </label>
            <Select
              value={selectedAssetId}
              onValueChange={setSelectedAssetId}
              disabled={viewMode === 'list'}
            >
              <option value="">Select Asset</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name} ({asset.asset_number})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Year
            </label>
            <Input
              type="number"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              min={2020}
              max={2030}
            />
          </div>
          <div className="flex items-end">
            <Button
              onClick={() => selectedAssetId && handleCalculateDepreciation(selectedAssetId)}
              disabled={!selectedAssetId || calculateDepreciationMutation.isPending}
              className="w-full"
            >
              <Calculator className="w-4 h-4 mr-2" />
              Calculate
            </Button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && viewMode === 'schedule' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <TrendingDown className="w-8 h-8 text-red-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Total Depreciation</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(summary.totalDepreciation)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <DollarSign className="w-8 h-8 text-green-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Remaining Value</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(summary.remainingValue)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center">
              <Clock className="w-8 h-8 text-blue-500 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-600">Months Remaining</p>
                <p className="text-2xl font-bold text-gray-900">
                  {summary.monthsRemaining}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {viewMode === 'list' ? (
        /* Asset List View */
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Depreciable Assets</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Asset
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Original Cost
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Accumulated Depreciation
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Book Value
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Useful Life
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Method
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {assets.map((asset) => {
                  const bookValue = asset.original_cost - (asset.accumulated_depreciation || 0);
                  
                  return (
                    <tr key={asset.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {asset.name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {asset.asset_number}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(asset.original_cost)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(asset.accumulated_depreciation || 0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(bookValue)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {asset.useful_life_years} years
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {asset.depreciation_method?.replace('_', ' ') || 'Straight Line'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedAssetId(asset.id);
                            setViewMode('schedule');
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View Schedule
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCalculateDepreciation(asset.id)}
                          disabled={calculateDepreciationMutation.isPending}
                        >
                          <PlayCircle className="w-4 h-4 mr-1" />
                          Calculate
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {assets.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">No depreciable assets found.</p>
            </div>
          )}
        </div>
      ) : (
        /* Depreciation Schedule View */
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              Depreciation Schedule - {assets.find(a => a.id === selectedAssetId)?.name || 'Select Asset'}
            </h2>
          </div>
          {selectedAssetId && depreciationSchedule.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Period
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Beginning Value
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Depreciation Expense
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Accumulated Depreciation
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Ending Value
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {depreciationSchedule.map((record, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {record.year}-{record.month.toString().padStart(2, '0')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(record.beginning_book_value)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(record.depreciation_expense)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(record.accumulated_depreciation)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(record.ending_book_value)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          record.is_posted 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {record.is_posted ? 'Posted' : 'Calculated'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : selectedAssetId ? (
            <div className="text-center py-8">
              <p className="text-gray-500">
                {scheduleLoading ? 'Loading depreciation schedule...' : 'No depreciation schedule available.'}
              </p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">Select an asset to view its depreciation schedule.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}