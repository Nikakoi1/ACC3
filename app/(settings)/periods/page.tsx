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
import { supabaseClient } from '@/lib/supabase/client';
import { 
  Calendar, 
  Plus, 
  Edit3, 
  Trash2,
  Lock,
  Unlock,
  Check,
  X,
  Search,
  Download,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  CalendarX,
  Clock
} from 'lucide-react';

interface ReportingPeriod {
  id: string;
  name: string;
  name_ka?: string;
  start_date: string;
  end_date: string;
  is_closed: boolean;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

/**
 * Periods page component
 * Manages reporting periods for financial statements
 */
export default function PeriodsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [isCreating, setIsCreating] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<string | null>(null);
  const [periodForm, setPeriodForm] = useState<Partial<ReportingPeriod>>({
    name: '',
    name_ka: '',
    start_date: '',
    end_date: '',
    is_closed: false
  });

  const queryClient = useQueryClient();

  // Fetch reporting periods
  const { data: periodsResponse, isLoading, error } = useQuery({
    queryKey: ['reporting-periods', 'org-id'],
    queryFn: async () => {
      const { data, error } = await supabaseClient
        .from('reporting_periods')
        .select('*')
        .eq('organization_id', 'org-id')
        .order('start_date', { ascending: false });

      if (error) throw error;
      return { data: (data as unknown as ReportingPeriod[]) || [], error: null };
    },
  });

  const periods: ReportingPeriod[] = periodsResponse?.data || [];

  // Create period mutation
  const createPeriodMutation = useMutation({
    mutationFn: async (newPeriod: Omit<ReportingPeriod, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabaseClient
        .from('reporting_periods')
        .insert({
          ...newPeriod,
          organization_id: 'org-id'
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reporting-periods'] });
      setIsCreating(false);
      setPeriodForm({
        name: '',
        name_ka: '',
        start_date: '',
        end_date: '',
        is_closed: false
      });
    },
  });

  // Update period mutation
  const updatePeriodMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<ReportingPeriod> }) => {
      const { data, error } = await supabaseClient
        .from('reporting_periods')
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
      queryClient.invalidateQueries({ queryKey: ['reporting-periods'] });
      setEditingPeriod(null);
      setPeriodForm({
        name: '',
        name_ka: '',
        start_date: '',
        end_date: '',
        is_closed: false
      });
    },
  });

  // Delete period mutation
  const deletePeriodMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabaseClient
        .from('reporting_periods')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reporting-periods'] });
    },
  });

  // Close/Open period mutation
  const togglePeriodMutation = useMutation({
    mutationFn: async ({ id, is_closed }: { id: string; is_closed: boolean }) => {
      const { data, error } = await supabaseClient
        .from('reporting_periods')
        .update({
          is_closed,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reporting-periods'] });
    },
  });

  const filteredPeriods = periods.filter(period => {
    const matchesSearch = period.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (period.name_ka?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'open' && !period.is_closed) ||
                         (statusFilter === 'closed' && period.is_closed);
    return matchesSearch && matchesStatus;
  });

  const handleCreatePeriod = () => {
    if (periodForm.name && periodForm.start_date && periodForm.end_date) {
      createPeriodMutation.mutate(periodForm as Omit<ReportingPeriod, 'id' | 'created_at' | 'updated_at'>);
    }
  };

  const handleEditPeriod = (period: ReportingPeriod) => {
    setEditingPeriod(period.id);
    setPeriodForm(period);
  };

  const handleUpdatePeriod = () => {
    if (editingPeriod && periodForm.name && periodForm.start_date && periodForm.end_date) {
      updatePeriodMutation.mutate({
        id: editingPeriod,
        updates: periodForm
      });
    }
  };

  const handleDeletePeriod = (id: string) => {
    if (confirm('Are you sure you want to delete this reporting period? This action cannot be undone.')) {
      deletePeriodMutation.mutate(id);
    }
  };

  const handleTogglePeriod = (period: ReportingPeriod) => {
    const action = period.is_closed ? 'reopen' : 'close';
    if (confirm(`Are you sure you want to ${action} this reporting period?`)) {
      togglePeriodMutation.mutate({
        id: period.id,
        is_closed: !period.is_closed
      });
    }
  };

  const handleCancel = () => {
    setIsCreating(false);
    setEditingPeriod(null);
    setPeriodForm({
      name: '',
      name_ka: '',
      start_date: '',
      end_date: '',
      is_closed: false
    });
  };

  const generateQuickPeriods = () => {
    const currentYear = new Date().getFullYear();
    const quarters = [
      { name: `Q1 ${currentYear}`, start: `${currentYear}-01-01`, end: `${currentYear}-03-31` },
      { name: `Q2 ${currentYear}`, start: `${currentYear}-04-01`, end: `${currentYear}-06-30` },
      { name: `Q3 ${currentYear}`, start: `${currentYear}-07-01`, end: `${currentYear}-09-30` },
      { name: `Q4 ${currentYear}`, start: `${currentYear}-10-01`, end: `${currentYear}-12-31` }
    ];

    quarters.forEach(quarter => {
      createPeriodMutation.mutate({
        name: quarter.name,
        name_ka: '',
        start_date: quarter.start,
        end_date: quarter.end,
        is_closed: false,
        organization_id: 'org-id'
      });
    });
  };

  const handleExport = () => {
    if (periods.length === 0) return;

    const exportData = periods.map(period => ({
      'Period Name': period.name,
      'Georgian Name': period.name_ka || '',
      'Start Date': period.start_date,
      'End Date': period.end_date,
      'Status': period.is_closed ? 'Closed' : 'Open',
      'Created': new Date(period.created_at).toLocaleDateString(),
      'Updated': new Date(period.updated_at).toLocaleDateString()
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
    link.download = 'reporting-periods.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const getDaysInPeriod = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  };

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Periods</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to load reporting periods. Please try again.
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
          <h1 className="text-2xl font-bold text-gray-900">Reporting Periods</h1>
          <p className="text-gray-600 mt-1">
            Manage accounting periods for financial reporting
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['reporting-periods'] })}
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={periods.length === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" onClick={generateQuickPeriods}>
            <CalendarDays className="w-4 h-4 mr-2" />
            Generate Quarters
          </Button>
          <Button onClick={() => setIsCreating(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Period
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Periods
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="text"
                placeholder="Search by name..."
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
              onValueChange={(value: 'all' | 'open' | 'closed') => setStatusFilter(value)}
            >
              <option value="all">All Periods</option>
              <option value="open">Open Periods</option>
              <option value="closed">Closed Periods</option>
            </Select>
          </div>
          <div className="flex items-end">
            <div className="text-sm text-gray-600">
              <span className="font-medium">{filteredPeriods.length}</span> periods found
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Calendar className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Total Periods</p>
              <p className="text-2xl font-bold text-gray-900">{periods.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Unlock className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Open Periods</p>
              <p className="text-2xl font-bold text-gray-900">
                {periods.filter(p => !p.is_closed).length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Lock className="w-8 h-8 text-red-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Closed Periods</p>
              <p className="text-2xl font-bold text-gray-900">
                {periods.filter(p => p.is_closed).length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Clock className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Current Year</p>
              <p className="text-2xl font-bold text-gray-900">
                {new Date().getFullYear()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingPeriod) && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {isCreating ? 'Create New Period' : 'Edit Period'}
            </h3>
            <div className="flex space-x-2">
              <Button
                size="sm"
                onClick={isCreating ? handleCreatePeriod : handleUpdatePeriod}
                disabled={createPeriodMutation.isPending || updatePeriodMutation.isPending}
              >
                <Check className="w-4 h-4 mr-1" />
                {isCreating ? 'Create' : 'Update'}
              </Button>
              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Period Name
              </label>
              <Input
                value={periodForm.name || ''}
                onChange={(e) => setPeriodForm({...periodForm, name: e.target.value})}
                placeholder="e.g., Q1 2024, January 2024"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Georgian Name (Optional)
              </label>
              <Input
                value={periodForm.name_ka || ''}
                onChange={(e) => setPeriodForm({...periodForm, name_ka: e.target.value})}
                placeholder="ქართული სახელი"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Start Date
              </label>
              <Input
                type="date"
                value={periodForm.start_date || ''}
                onChange={(e) => setPeriodForm({...periodForm, start_date: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                End Date
              </label>
              <Input
                type="date"
                value={periodForm.end_date || ''}
                onChange={(e) => setPeriodForm({...periodForm, end_date: e.target.value})}
              />
            </div>
          </div>
          
          {periodForm.start_date && periodForm.end_date && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                Period duration: {getDaysInPeriod(periodForm.start_date, periodForm.end_date)} days
              </p>
            </div>
          )}
        </div>
      )}

      {/* Periods List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Reporting Periods</h2>
        </div>
        
        {isLoading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading periods...</p>
          </div>
        ) : filteredPeriods.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Period Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Start Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    End Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredPeriods.map((period) => (
                  <tr key={period.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{period.name}</div>
                        {period.name_ka && (
                          <div className="text-sm text-gray-500">{period.name_ka}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(period.start_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(period.end_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {getDaysInPeriod(period.start_date, period.end_date)} days
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        period.is_closed 
                          ? 'bg-red-100 text-red-800' 
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {period.is_closed ? (
                          <>
                            <Lock className="w-3 h-3 mr-1" />
                            Closed
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3 h-3 mr-1" />
                            Open
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditPeriod(period)}
                        disabled={period.is_closed}
                      >
                        <Edit3 className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleTogglePeriod(period)}
                        disabled={togglePeriodMutation.isPending}
                      >
                        {period.is_closed ? (
                          <>
                            <Unlock className="w-4 h-4 mr-1" />
                            Reopen
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 mr-1" />
                            Close
                          </>
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeletePeriod(period.id)}
                        disabled={deletePeriodMutation.isPending}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center">
            <CalendarX className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No reporting periods found.</p>
            <Button className="mt-4" onClick={() => setIsCreating(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Period
            </Button>
          </div>
        )}
      </div>

      {/* Information Panel */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <div className="flex items-start">
          <AlertCircle className="w-5 h-5 text-blue-500 mt-0.5 mr-3" />
          <div>
            <h3 className="text-sm font-medium text-blue-800 mb-2">About Reporting Periods</h3>
            <div className="text-sm text-blue-700 space-y-1">
              <p>• Reporting periods define time frames for financial reporting and analysis</p>
              <p>• Closed periods prevent modifications to transactions within that timeframe</p>
              <p>• Periods cannot overlap for the same organization</p>
              <p>• Use "Generate Quarters" to quickly create quarterly periods for the current year</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}