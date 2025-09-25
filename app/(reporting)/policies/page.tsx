/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { 
  FileText, 
  Edit3, 
  Save, 
  X, 
  Plus, 
  Book,
  AlertCircle,
  CheckCircle,
  Clock,
  Download,
  RefreshCw
} from 'lucide-react';

interface AccountingPolicy {
  id: string;
  title: string;
  category: 'revenue' | 'expense' | 'asset' | 'liability' | 'equity' | 'general';
  description: string;
  content: string;
  effectiveDate: string;
  status: 'draft' | 'active' | 'superseded';
  lastUpdated: string;
  approvedBy?: string;
}

/**
 * Accounting Policies page component
 * Manages business accounting rules and documentation
 */
export default function AccountingPoliciesPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<AccountingPolicy>>({});
  const [isCreating, setIsCreating] = useState(false);

  // Sample accounting policies data
  const [policies, setPolicies] = useState<AccountingPolicy[]>([
    {
      id: '1',
      title: 'Revenue Recognition',
      category: 'revenue',
      description: 'Guidelines for recognizing revenue in accordance with accounting standards',
      content: `Revenue is recognized when performance obligations are satisfied and control of goods or services is transferred to the customer.

Key principles:
1. Revenue from sales is recognized at the point of sale
2. Service revenue is recognized as services are performed
3. Subscription revenue is recognized over the subscription period
4. Interest income is recognized using the effective interest method

Documentation requirements:
- Sales contracts and invoices
- Delivery confirmations
- Service completion reports`,
      effectiveDate: '2024-01-01',
      status: 'active',
      lastUpdated: '2024-09-15',
      approvedBy: 'CFO'
    },
    {
      id: '2',
      title: 'Depreciation Methods',
      category: 'asset',
      description: 'Asset depreciation calculation methods and useful life estimates',
      content: `Fixed assets are depreciated using the straight-line method over their estimated useful lives.

Standard useful lives:
- Buildings: 40 years
- Machinery & Equipment: 10 years
- Computer Equipment: 3 years
- Furniture & Fixtures: 7 years
- Vehicles: 5 years

Salvage values are estimated at 10% of cost for machinery and equipment, 5% for vehicles, and 0% for computer equipment.

Assets are reviewed annually for impairment indicators.`,
      effectiveDate: '2024-01-01',
      status: 'active',
      lastUpdated: '2024-08-20',
      approvedBy: 'CFO'
    },
    {
      id: '3',
      title: 'Expense Classification',
      category: 'expense',
      description: 'Guidelines for proper classification of business expenses',
      content: `Expenses are classified based on their nature and business purpose:

Operating Expenses:
- Cost of Goods Sold (COGS)
- Administrative expenses
- Marketing and advertising
- Professional services
- Utilities and rent

Capitalization thresholds:
- Items over $1,000 with useful life > 1 year are capitalized
- Software licenses > $5,000 are capitalized
- Maintenance and repairs are expensed unless they extend asset life

Monthly accruals are required for significant recurring expenses.`,
      effectiveDate: '2024-01-01',
      status: 'active',
      lastUpdated: '2024-07-10',
      approvedBy: 'Controller'
    },
    {
      id: '4',
      title: 'Cash Management',
      category: 'asset',
      description: 'Policies for cash handling, bank reconciliations, and controls',
      content: `Cash management procedures ensure proper controls and accurate reporting:

Bank Reconciliations:
- Performed monthly within 10 business days of month-end
- All reconciling items investigated and resolved
- Approved by accounting manager

Cash Controls:
- Segregation of duties for cash handling
- Daily cash counts for petty cash
- Electronic payments require dual approval over $5,000
- Bank signatories reviewed annually

Investment of excess cash follows conservative approach with board-approved institutions.`,
      effectiveDate: '2024-01-01',
      status: 'draft',
      lastUpdated: '2024-09-20',
    }
  ]);

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'revenue', label: 'Revenue' },
    { value: 'expense', label: 'Expenses' },
    { value: 'asset', label: 'Assets' },
    { value: 'liability', label: 'Liabilities' },
    { value: 'equity', label: 'Equity' },
    { value: 'general', label: 'General' }
  ];

  const filteredPolicies = policies.filter(policy => {
    const matchesSearch = policy.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         policy.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || policy.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'draft':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'superseded':
        return <AlertCircle className="w-4 h-4 text-gray-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'draft':
        return 'bg-yellow-100 text-yellow-800';
      case 'superseded':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleEdit = (policy: AccountingPolicy) => {
    setIsEditing(policy.id);
    setEditForm(policy);
  };

  const handleSave = () => {
    if (isCreating) {
      const newPolicy: AccountingPolicy = {
        ...editForm as AccountingPolicy,
        id: Date.now().toString(),
        lastUpdated: new Date().toISOString().split('T')[0] || '',
        status: 'draft'
      };
      setPolicies([...policies, newPolicy]);
      setIsCreating(false);
    } else if (isEditing) {
      setPolicies(policies.map(p => 
        p.id === isEditing ? { ...editForm as AccountingPolicy, lastUpdated: new Date().toISOString().split('T')[0] || '' } : p
      ));
      setIsEditing(null);
    }
    setEditForm({});
  };

  const handleCancel = () => {
    setIsEditing(null);
    setIsCreating(false);
    setEditForm({});
  };

  const handleCreate = () => {
    setIsCreating(true);
    setEditForm({
      title: '',
      category: 'general',
      description: '',
      content: '',
      effectiveDate: new Date().toISOString().split('T')[0] || '',
      status: 'draft'
    });
  };

  const handleExport = () => {
    if (policies.length === 0) return;
    
    const exportData = policies.map(policy => ({
      Title: policy.title,
      Category: policy.category,
      Description: policy.description,
      Status: policy.status,
      'Effective Date': policy.effectiveDate,
      'Last Updated': policy.lastUpdated,
      'Approved By': policy.approvedBy || 'N/A'
    }));

    const csvContent = [
      Object.keys(exportData[0] || {}).join(','),
      ...exportData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'accounting-policies.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Accounting Policies</h1>
          <p className="text-gray-600 mt-1">
            Manage business accounting rules and documentation
          </p>
        </div>
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={handleExport}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button onClick={handleCreate}>
            <Plus className="w-4 h-4 mr-2" />
            New Policy
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Policies
            </label>
            <Input
              type="text"
              placeholder="Search by title or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Category Filter
            </label>
            <Select
              value={selectedCategory}
              onValueChange={setSelectedCategory}
            >
              {categories.map(category => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Book className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Total Policies</p>
              <p className="text-2xl font-bold text-gray-900">{policies.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <CheckCircle className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Active</p>
              <p className="text-2xl font-bold text-gray-900">
                {policies.filter(p => p.status === 'active').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <Clock className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Draft</p>
              <p className="text-2xl font-bold text-gray-900">
                {policies.filter(p => p.status === 'draft').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <AlertCircle className="w-8 h-8 text-gray-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Superseded</p>
              <p className="text-2xl font-bold text-gray-900">
                {policies.filter(p => p.status === 'superseded').length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Policies List */}
      <div className="space-y-4">
        {(isCreating || isEditing) && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  {isCreating ? 'Create New Policy' : 'Edit Policy'}
                </h3>
                <div className="flex space-x-2">
                  <Button size="sm" onClick={handleSave}>
                    <Save className="w-4 h-4 mr-1" />
                    Save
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
                    Title
                  </label>
                  <Input
                    value={editForm.title || ''}
                    onChange={(e) => setEditForm({...editForm, title: e.target.value})}
                    placeholder="Policy title"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category
                  </label>
                  <Select
                    value={editForm.category || 'general'}
                    onValueChange={(value) => setEditForm({...editForm, category: value as any})}
                  >
                    <option value="revenue">Revenue</option>
                    <option value="expense">Expenses</option>
                    <option value="asset">Assets</option>
                    <option value="liability">Liabilities</option>
                    <option value="equity">Equity</option>
                    <option value="general">General</option>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <Input
                    value={editForm.description || ''}
                    onChange={(e) => setEditForm({...editForm, description: e.target.value})}
                    placeholder="Brief description of the policy"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Effective Date
                  </label>
                  <Input
                    type="date"
                    value={editForm.effectiveDate || ''}
                    onChange={(e) => setEditForm({...editForm, effectiveDate: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <Select
                    value={editForm.status || 'draft'}
                    onValueChange={(value) => setEditForm({...editForm, status: value as any})}
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="superseded">Superseded</option>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Content
                  </label>
                  <textarea
                    className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    value={editForm.content || ''}
                    onChange={(e) => setEditForm({...editForm, content: e.target.value})}
                    placeholder="Detailed policy content and procedures"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {filteredPolicies.map((policy) => (
          <div key={policy.id} className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">{policy.title}</h3>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(policy.status)}`}>
                    {getStatusIcon(policy.status)}
                    <span className="ml-1">{policy.status}</span>
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    {policy.category}
                  </span>
                </div>
                <p className="text-gray-600 mb-3">{policy.description}</p>
                <div className="bg-gray-50 rounded-md p-4 mb-4">
                  <pre className="whitespace-pre-wrap text-sm text-gray-700 font-sans">
                    {policy.content}
                  </pre>
                </div>
                <div className="flex items-center text-sm text-gray-500 space-x-4">
                  <span>Effective: {new Date(policy.effectiveDate).toLocaleDateString()}</span>
                  <span>Updated: {new Date(policy.lastUpdated).toLocaleDateString()}</span>
                  {policy.approvedBy && <span>Approved by: {policy.approvedBy}</span>}
                </div>
              </div>
              <div className="ml-4">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEdit(policy)}
                >
                  <Edit3 className="w-4 h-4 mr-1" />
                  Edit
                </Button>
              </div>
            </div>
          </div>
        ))}
        
        {filteredPolicies.length === 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No accounting policies found matching your criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
}