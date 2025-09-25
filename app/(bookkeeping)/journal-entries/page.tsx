/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Double-Entry Integrity, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { JournalEntryForm } from '@/components/forms/journal-entry-form';
import { journalEntryService } from '@/lib/services/journalEntryService';
import { accountService } from '@/lib/services/accountService';
import { JOURNAL_ENTRY_STATUS } from '@/lib/types/journal-entry';
import { useCurrentOrganization } from '@/lib/hooks/useCurrentOrganization';
import { Plus, Search, Calendar, DollarSign, Clock, CheckCircle } from 'lucide-react';

/**
 * Journal Entries page component
 * Manages double-entry bookkeeping transactions
 */
export default function JournalEntriesPage() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | keyof typeof JOURNAL_ENTRY_STATUS>('all');
  const [selectedEntry, setSelectedEntry] = useState<any>(null);

  // Resolve current organization
  const { organizationId, isLoading: isOrgLoading, error: orgError } = useCurrentOrganization();

  // Fetch accounts for the form (only when organization resolved)
  const { data: accountsResponse } = useQuery({
    queryKey: ['accounts', organizationId],
    queryFn: async () => {
      return await accountService.getChartOfAccounts(organizationId as string);
    },
    staleTime: 60000, // 1 minute
    enabled: !!organizationId,
  });

  const accounts = accountsResponse?.data || [];

  // Fetch journal entries (only when organization resolved)
  const { data: entriesResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['journal-entries', organizationId, searchTerm, statusFilter],
    queryFn: async () => {
      const filters: any = {
        referenceNumber: searchTerm || undefined,
      };

      if (statusFilter !== 'all') {
        filters.status = statusFilter;
      }

      return await journalEntryService.getJournalEntries(organizationId as string, filters);
    },
    staleTime: 30000, // 30 seconds
    enabled: !!organizationId,
  });

  const entries = entriesResponse?.data || [];

  const handleEntryCreate = async (formData: any) => {
    try {
      console.log('Creating journal entry with data:', formData);
      
      if (!organizationId) {
        console.error('No organization ID available');
        return;
      }

      // Calculate total amount from lines
      const totalAmount = formData.lines.reduce((sum: number, line: any) => 
        sum + (line.debit_amount || 0), 0
      );

      const result = await journalEntryService.createJournalEntry({
        organization_id: organizationId,
        entry_date: new Date(formData.date),
        reference_number: formData.reference_number,
        description: formData.description,
        entry_type: 'standard' as const,
        currency: 'USD',
        total_amount: totalAmount,
        post_immediately: formData.post_immediately,
        lines: formData.lines.map((line: any) => ({
          account_id: line.account_id,
          description: line.description,
          debit_amount: line.debit_amount || 0,
          credit_amount: line.credit_amount || 0
        }))
      });

      if (result.error) {
        console.error('Error creating journal entry:', result.error);
        alert('Error creating journal entry: ' + result.error);
        return;
      }

      console.log('Journal entry created successfully:', result.data);
      
      // Refresh the entries list by invalidating the query
      // This will trigger a refetch of the journal entries
      window.location.reload(); // Simple solution - could be improved with query invalidation
      
      setIsCreateDialogOpen(false);
    } catch (error) {
      console.error('Unexpected error creating journal entry:', error);
      alert('Unexpected error creating journal entry');
    }
  };

  const handleFormCancel = () => {
    setIsCreateDialogOpen(false);
  };

  const handlePostEntry = async (entryId: string) => {
    try {
      console.log('Attempting to post journal entry:', entryId);
      const result = await journalEntryService.postJournalEntry(entryId);
      console.log('Post result:', result);
      
      if (result.success) {
        // Refresh the entries list to show updated status
        refetch();
        alert('Journal entry posted successfully!');
      } else {
        console.error('Error posting journal entry:', result.error);
        alert('Error posting journal entry: ' + result.error);
      }
    } catch (error) {
      console.error('Unexpected error posting journal entry:', error);
      alert('Unexpected error occurred while posting entry');
    }
  };

  const handlePostAllDraftEntries = async () => {
    const draftEntries = entries.filter(entry => entry.status === 'draft');
    
    if (draftEntries.length === 0) {
      alert('No draft entries to post.');
      return;
    }

    if (!confirm(`Are you sure you want to post all ${draftEntries.length} draft entries? This action cannot be undone.`)) {
      return;
    }

    let successCount = 0;
    let errorCount = 0;

    for (const entry of draftEntries) {
      try {
        const result = await journalEntryService.postJournalEntry(entry.id);
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          console.error(`Error posting entry ${entry.entry_number}:`, result.error);
        }
      } catch (error) {
        errorCount++;
        console.error(`Unexpected error posting entry ${entry.entry_number}:`, error);
      }
    }

    // Refresh the entries list
    refetch();
    
    if (errorCount === 0) {
      alert(`Successfully posted all ${successCount} draft entries!`);
    } else {
      alert(`Posted ${successCount} entries successfully. ${errorCount} entries failed to post.`);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
      posted: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
    const Icon = config.icon;
    
    return (
      <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${config.color}`}>
        <Icon className="w-3 h-3 mr-1" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  // Show org-level errors first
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

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Journal Entries</h3>
          <p className="text-red-700 text-sm mt-1">
            Failed to load journal entries. Please try again.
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
          <h1 className="text-2xl font-bold text-gray-900">Journal Entries</h1>
          <p className="text-gray-600 mt-1">
            Record double-entry bookkeeping transactions
          </p>
        </div>
        <div className="flex gap-2">
          {entries.filter(entry => entry.status === 'draft').length > 0 && (
            <Button 
              variant="outline" 
              onClick={handlePostAllDraftEntries}
              className="bg-yellow-50 hover:bg-yellow-100 border-yellow-300 text-yellow-800"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Post All Draft Entries ({entries.filter(entry => entry.status === 'draft').length})
            </Button>
          )}
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Entry
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search journal entries..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div className="w-full sm:w-48">
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as any)}
            >
              <option value="all">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="POSTED">Posted</option>
              <option value="REVERSED">Reversed</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Journal Entries Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-600 mt-2">Loading journal entries...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Reference
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      No journal entries found. Click "New Entry" to create your first transaction.
                    </td>
                  </tr>
                ) : (
                  entries.map((entry: any) => (
                    <tr key={entry.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center">
                          <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-900">
                            {new Date(entry.entry_date).toLocaleDateString()}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-mono text-gray-900">
                          {entry.reference_number || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <span className="text-sm font-medium text-gray-900">
                            {entry.description}
                          </span>
                          <div className="text-xs text-gray-500 mt-1">
                            {entry.lines_count || 0} lines
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end">
                          <DollarSign className="w-4 h-4 text-gray-400 mr-1" />
                          <span className="text-sm font-mono text-gray-900">
                            {formatCurrency(entry.total_amount || 0)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {getStatusBadge(entry.status)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedEntry(entry)}
                          >
                            View
                          </Button>
                          {entry.status === 'draft' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePostEntry(entry.id)}
                            >
                              Post
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Journal Entry Dialog */}
      <FormDialog 
        open={isCreateDialogOpen} 
        onOpenChange={setIsCreateDialogOpen}
        title="New Journal Entry"
        description="Create a new double-entry bookkeeping transaction"
        size="lg"
      >
        <JournalEntryForm 
          accounts={accounts}
          onSubmit={handleEntryCreate}
          onCancel={handleFormCancel}
        />
      </FormDialog>

      {/* View Entry Dialog */}
      {selectedEntry && (
        <FormDialog 
          open={!!selectedEntry} 
          onOpenChange={() => setSelectedEntry(null)}
          title={`Journal Entry - ${selectedEntry.reference_number || 'Draft'}`}
          description={`${selectedEntry.description} • ${new Date(selectedEntry.entry_date).toLocaleDateString()}`}
          size="lg"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Date</label>
                <p className="text-sm text-gray-900">{new Date(selectedEntry.entry_date).toLocaleDateString()}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Status</label>
                <div className="mt-1">{getStatusBadge(selectedEntry.status)}</div>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Description</label>
              <p className="text-sm text-gray-900">{selectedEntry.description}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Total Amount</label>
              <p className="text-lg font-mono text-gray-900">{formatCurrency(selectedEntry.total_amount || 0)}</p>
            </div>
            {/* Add journal entry lines table here */}
          </div>
        </FormDialog>
      )}
    </div>
  );
}