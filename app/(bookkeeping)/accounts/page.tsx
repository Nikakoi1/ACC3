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
import { AccountForm } from '@/components/forms/account-form';
import { AccountType, AccountWithHierarchy } from '@/lib/types/account';
import { accountService } from '@/lib/services/accountService';
import { Plus, Search, ChevronRight, ChevronDown } from 'lucide-react';
import { FigmaTemplateLink } from '@/components/ui/figma-template-link';
import { useCurrentOrganization } from '@/lib/hooks/useCurrentOrganization';

/**
 * Chart of Accounts page component
 * Manages the hierarchical structure of accounting accounts
 */
export default function AccountsPage() {
  const { organizationId, isLoading: isOrgLoading, error: orgError } = useCurrentOrganization();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState<AccountType | 'all'>('all');
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());

  // Fetch accounts
  const { data: accountsResponse, isLoading, error } = useQuery({
    queryKey: ['accounts', organizationId, searchTerm, accountTypeFilter],
    queryFn: async () => {
      if (!organizationId) {
        return { data: [], error: null };
      }
      if (searchTerm) {
        return await accountService.searchAccounts(organizationId, searchTerm);
      } else {
        return await accountService.getChartOfAccounts(organizationId);
      }
    },
    staleTime: 30000, // 30 seconds
    enabled: !!organizationId && !orgError,
  });

  const accounts = accountsResponse?.data || [];

  const toggleAccountExpansion = (accountId: string) => {
    const newExpanded = new Set(expandedAccounts);
    if (newExpanded.has(accountId)) {
      newExpanded.delete(accountId);
    } else {
      newExpanded.add(accountId);
    }
    setExpandedAccounts(newExpanded);
  };

  // Handle both AccountWithHierarchy and Account types
  const renderAccountRow = (account: any, level = 0) => {
    const isExpanded = expandedAccounts.has(account.id);
    const hasChildren = account.children?.length > 0 || account.has_children;
    
    return (
      <React.Fragment key={account.id}>
        <tr className="border-b border-gray-100 hover:bg-gray-50">
          <td className="px-4 py-3">
            <div className="flex items-center" style={{ paddingLeft: `${level * 20}px` }}>
              {hasChildren && (
                <button
                  onClick={() => toggleAccountExpansion(account.id)}
                  className="mr-2 p-1 hover:bg-gray-200 rounded"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              )}
              <span className="text-sm font-mono">{account.code}</span>
            </div>
          </td>
          <td className="px-4 py-3">
            <span className="text-sm font-medium text-gray-900">{account.name}</span>
            {account.name_ka && (
              <span className="block text-xs text-gray-500">{account.name_ka}</span>
            )}
          </td>
          <td className="px-4 py-3">
            <span className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
              {account.account_type.replace('_', ' ').toUpperCase()}
            </span>
          </td>
          <td className="px-4 py-3 text-right">
            <span className="text-sm font-mono">
              ${account.current_balance?.toFixed(2) || '0.00'}
            </span>
          </td>
          <td className="px-4 py-3">
            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
              account.is_active 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {account.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        </tr>
        {isExpanded && account.children?.map((child: any) => renderAccountRow(child, level + 1))}
      </React.Fragment>
    );
  };

  const handleAccountCreate = async (formData: any) => {
    // Handle account creation logic here
    setIsCreateDialogOpen(false);
  };

  const handleFormCancel = () => {
    setIsCreateDialogOpen(false);
  };

  if (orgError || error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-medium">Error Loading Accounts</h3>
          <p className="text-red-700 text-sm mt-1">
            {orgError || 'Failed to load chart of accounts. Please try again.'}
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
          <h1 className="text-2xl font-bold text-gray-900">Chart of Accounts</h1>
          <p className="text-gray-600 mt-1">
            Manage your hierarchical account structure
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Account
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search accounts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div className="w-full sm:w-48">
            <Select
              value={accountTypeFilter}
              onValueChange={(value) => setAccountTypeFilter(value as AccountType | 'all')}
            >
              <option value="all">All Types</option>
              <option value="asset">Assets</option>
              <option value="liability">Liabilities</option>
              <option value="equity">Equity</option>
              <option value="revenue">Revenue</option>
              <option value="expense">Expenses</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isOrgLoading || isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-600 mt-2">{isOrgLoading ? 'Resolving organization...' : 'Loading accounts...'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Code
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Balance
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                      No accounts found. Click "Add Account" to create your first account.
                    </td>
                  </tr>
                ) : (
                  accounts.map((account: any) => renderAccountRow(account))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Account Dialog */}
      <FormDialog 
        open={isCreateDialogOpen} 
        onOpenChange={setIsCreateDialogOpen}
        title="Add New Account"
        description="Create a new account in your chart of accounts"
      >
        <AccountForm 
          onSubmit={handleAccountCreate}
          onCancel={handleFormCancel}
        />
      </FormDialog>
      
      {/* Figma Design Template - Development Only */}
      <FigmaTemplateLink
        module="bookkeeping"
        functionName="chart-of-accounts"
        position="bottom-right"
        showStatus={true}
      />
    </div>
  );
}