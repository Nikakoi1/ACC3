/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, component documentation]
 * @last-updated: 2025-01-26
 */

'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import * as Select from '@radix-ui/react-select'
import { ChevronDown, Check } from 'lucide-react'

// Types
interface Account {
  id: string
  code: string
  name: string
  name_ka?: string
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  parent_id?: string
  normal_balance: 'debit' | 'credit'
  is_active: boolean
  allows_posting: boolean
}

interface AccountFormData {
  code: string
  name: string
  name_ka?: string
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  parent_id?: string
  description?: string
  description_ka?: string
  normal_balance: 'debit' | 'credit'
  balance_sheet_category?: string
  tax_category?: string
  currency: string
  is_active: boolean
  allows_posting: boolean
  requires_cost_center: boolean
  requires_project: boolean
}

interface AccountFormProps {
  account?: Account
  parentAccounts?: Account[]
  onSubmit: (data: AccountFormData) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
}

// Default values for form
const defaultFormData: AccountFormData = {
  code: '',
  name: '',
  name_ka: '',
  account_type: 'asset',
  parent_id: '',
  description: '',
  description_ka: '',
  normal_balance: 'debit',
  balance_sheet_category: '',
  tax_category: '',
  currency: 'GEL',
  is_active: true,
  allows_posting: true,
  requires_cost_center: false,
  requires_project: false,
}

// Account type configurations
const accountTypeConfig = {
  asset: {
    normal_balance: 'debit' as const,
    categories: ['Current Assets', 'Fixed Assets', 'Intangible Assets'],
    prefix: '1'
  },
  liability: {
    normal_balance: 'credit' as const,
    categories: ['Current Liabilities', 'Long-term Liabilities'],
    prefix: '2'
  },
  equity: {
    normal_balance: 'credit' as const,
    categories: ['Share Capital', 'Retained Earnings', 'Other Equity'],
    prefix: '3'
  },
  revenue: {
    normal_balance: 'credit' as const,
    categories: ['Operating Revenue', 'Other Revenue'],
    prefix: '4'
  },
  expense: {
    normal_balance: 'debit' as const,
    categories: ['Operating Expenses', 'Administrative Expenses', 'Financial Expenses'],
    prefix: '5'
  }
}

export function AccountForm({ 
  account, 
  parentAccounts = [], 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: AccountFormProps) {
  const [formData, setFormData] = useState<AccountFormData>(defaultFormData)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Initialize form data
  useEffect(() => {
    if (account) {
      setFormData({
        code: account.code,
        name: account.name,
        name_ka: account.name_ka || '',
        account_type: account.account_type,
        parent_id: account.parent_id || '',
        description: '',
        description_ka: '',
        normal_balance: account.normal_balance,
        balance_sheet_category: '',
        tax_category: '',
        currency: 'GEL', // TODO: Get from account when available
        is_active: account.is_active,
        allows_posting: account.allows_posting,
        requires_cost_center: false,
        requires_project: false,
      })
    }
  }, [account])

  // Update normal balance when account type changes
  useEffect(() => {
    if (formData.account_type) {
      const config = accountTypeConfig[formData.account_type]
      setFormData(prev => ({
        ...prev,
        normal_balance: config.normal_balance
      }))
    }
  }, [formData.account_type])

  // Generate suggested account code
  const generateAccountCode = () => {
    if (!formData.account_type) return ''
    
    const config = accountTypeConfig[formData.account_type]
    const existingCodes = parentAccounts
      .filter(acc => acc.code.startsWith(config.prefix))
      .map(acc => acc.code)
      .sort()

    let nextNumber = 100
    while (existingCodes.includes(`${config.prefix}${nextNumber}`)) {
      nextNumber += 10
    }

    return `${config.prefix}${nextNumber}`
  }

  // Validation
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!formData.code.trim()) {
      newErrors.code = 'Account code is required'
    } else if (!/^[A-Za-z0-9-_]+$/.test(formData.code)) {
      newErrors.code = 'Account code can only contain letters, numbers, hyphens, and underscores'
    } else if (formData.code.length > 20) {
      newErrors.code = 'Account code must be 20 characters or less'
    }

    if (!formData.name.trim()) {
      newErrors.name = 'Account name is required'
    } else if (formData.name.length > 255) {
      newErrors.name = 'Account name must be 255 characters or less'
    }

    if (formData.name_ka && formData.name_ka.length > 255) {
      newErrors.name_ka = 'Georgian name must be 255 characters or less'
    }

    if (formData.description && formData.description.length > 500) {
      newErrors.description = 'Description must be 500 characters or less'
    }

    if (formData.description_ka && formData.description_ka.length > 500) {
      newErrors.description_ka = 'Georgian description must be 500 characters or less'
    }

    if (formData.tax_category && formData.tax_category.length > 100) {
      newErrors.tax_category = 'Tax category must be 100 characters or less'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }

    try {
      await onSubmit(formData)
    } catch (error) {
      console.error('Form submission error:', error)
    }
  }

  // Handle input changes
  const handleInputChange = (field: keyof AccountFormData, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }))
    }
  }

  const filteredParentAccounts = parentAccounts.filter(acc => 
    acc.account_type === formData.account_type && acc.id !== account?.id
  )

  const balanceSheetCategories = formData.account_type ? accountTypeConfig[formData.account_type].categories : []

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        {account ? 'Edit Account' : 'Create New Account'}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="code" className="text-sm font-medium text-gray-700">
              Account Code *
            </Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="code"
                type="text"
                value={formData.code}
                onChange={(e) => handleInputChange('code', e.target.value)}
                className={errors.code ? 'border-red-500' : ''}
                placeholder="e.g., 1100"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleInputChange('code', generateAccountCode())}
              >
                Generate
              </Button>
            </div>
            {errors.code && (
              <p className="text-red-500 text-sm mt-1">{errors.code}</p>
            )}
          </div>

          <div>
            <Label htmlFor="account_type" className="text-sm font-medium text-gray-700">
              Account Type *
            </Label>
            <Select.Root
              value={formData.account_type}
              onValueChange={(value) => handleInputChange('account_type', value as AccountFormData['account_type'])}
            >
              <Select.Trigger className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                <Select.Value />
                <ChevronDown className="h-4 w-4" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                  <Select.Viewport className="p-1">
                    <Select.Item value="asset" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Asset</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    <Select.Item value="liability" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Liability</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    <Select.Item value="equity" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Equity</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    <Select.Item value="revenue" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Revenue</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    <Select.Item value="expense" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Expense</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
        </div>

        {/* Names */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="name" className="text-sm font-medium text-gray-700">
              Account Name *
            </Label>
            <Input
              id="name"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className={errors.name ? 'border-red-500' : ''}
              placeholder="e.g., Cash and Cash Equivalents"
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
          </div>

          <div>
            <Label htmlFor="name_ka" className="text-sm font-medium text-gray-700">
              Account Name (Georgian)
            </Label>
            <Input
              id="name_ka"
              type="text"
              value={formData.name_ka}
              onChange={(e) => handleInputChange('name_ka', e.target.value)}
              className={errors.name_ka ? 'border-red-500' : ''}
              placeholder="ქართული სახელი"
            />
            {errors.name_ka && (
              <p className="text-red-500 text-sm mt-1">{errors.name_ka}</p>
            )}
          </div>
        </div>

        {/* Parent Account */}
        {filteredParentAccounts.length > 0 && (
          <div>
            <Label htmlFor="parent_id" className="text-sm font-medium text-gray-700">
              Parent Account
            </Label>
            <Select.Root
              defaultValue={formData.parent_id || ''}
              onValueChange={(value) => handleInputChange('parent_id', value)}
            >
              <Select.Trigger className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                <Select.Value placeholder="Select parent account" />
                <ChevronDown className="h-4 w-4" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                  <Select.Viewport className="p-1">
                    <Select.Item value="" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>No parent account</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    {filteredParentAccounts.map((parentAccount) => (
                      <Select.Item 
                        key={parentAccount.id} 
                        value={parentAccount.id}
                        className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                      >
                        <Select.ItemText>
                          {parentAccount.code} - {parentAccount.name}
                        </Select.ItemText>
                        <Select.ItemIndicator className="ml-auto">
                          <Check className="h-4 w-4" />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
        )}

        {/* Currency */}
        <div>
          <Label htmlFor="currency" className="text-sm font-medium text-gray-700">
            Currency
          </Label>
          <Select.Root
            value={formData.currency}
            onValueChange={(value) => handleInputChange('currency', value)}
          >
            <Select.Trigger className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
              <Select.Value placeholder="Select currency" />
              <ChevronDown className="h-4 w-4" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                <Select.Viewport className="p-1">
                  <Select.Item value="GEL" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>₾ Georgian Lari (GEL)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="USD" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>$ US Dollar (USD)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="EUR" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>€ Euro (EUR)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="GBP" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>£ British Pound (GBP)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="CHF" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>CHF Swiss Franc (CHF)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="RUB" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>₽ Russian Ruble (RUB)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                  <Select.Item value="TRY" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                    <Select.ItemText>₺ Turkish Lira (TRY)</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto">
                      <Check className="h-4 w-4" />
                    </Select.ItemIndicator>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>

        {/* Normal Balance & Category */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="normal_balance" className="text-sm font-medium text-gray-700">
              Normal Balance
            </Label>
            <Select.Root
              value={formData.normal_balance}
              onValueChange={(value) => handleInputChange('normal_balance', value as 'debit' | 'credit')}
            >
              <Select.Trigger className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                <Select.Value />
                <ChevronDown className="h-4 w-4" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                  <Select.Viewport className="p-1">
                    <Select.Item value="debit" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Debit</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                    <Select.Item value="credit" className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded">
                      <Select.ItemText>Credit</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="h-4 w-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>

          {balanceSheetCategories.length > 0 && (
            <div>
              <Label htmlFor="balance_sheet_category" className="text-sm font-medium text-gray-700">
                Balance Sheet Category
              </Label>
              <Select.Root
                defaultValue={formData.balance_sheet_category || ''}
                onValueChange={(value) => handleInputChange('balance_sheet_category', value)}
              >
                <Select.Trigger className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value placeholder="Select category" />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {balanceSheetCategories.map((category) => (
                        <Select.Item 
                          key={category} 
                          value={category}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <Select.ItemText>{category}</Select.ItemText>
                          <Select.ItemIndicator className="ml-auto">
                            <Check className="h-4 w-4" />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>
          )}
        </div>

        {/* Descriptions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="description" className="text-sm font-medium text-gray-700">
              Description
            </Label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className={`w-full px-3 py-2 border rounded-md ${errors.description ? 'border-red-500' : 'border-gray-300'}`}
              rows={3}
              placeholder="Account description"
            />
            {errors.description && (
              <p className="text-red-500 text-sm mt-1">{errors.description}</p>
            )}
          </div>

          <div>
            <Label htmlFor="description_ka" className="text-sm font-medium text-gray-700">
              Description (Georgian)
            </Label>
            <textarea
              id="description_ka"
              value={formData.description_ka}
              onChange={(e) => handleInputChange('description_ka', e.target.value)}
              className={`w-full px-3 py-2 border rounded-md ${errors.description_ka ? 'border-red-500' : 'border-gray-300'}`}
              rows={3}
              placeholder="აღწერა ქართულად"
            />
            {errors.description_ka && (
              <p className="text-red-500 text-sm mt-1">{errors.description_ka}</p>
            )}
          </div>
        </div>

        {/* Tax Category */}
        <div>
          <Label htmlFor="tax_category" className="text-sm font-medium text-gray-700">
            Tax Category
          </Label>
          <Input
            id="tax_category"
            type="text"
            value={formData.tax_category}
            onChange={(e) => handleInputChange('tax_category', e.target.value)}
            className={errors.tax_category ? 'border-red-500' : ''}
            placeholder="e.g., Taxable Income"
          />
          {errors.tax_category && (
            <p className="text-red-500 text-sm mt-1">{errors.tax_category}</p>
          )}
        </div>

        {/* Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Account Settings</h3>
          
          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => handleInputChange('is_active', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Active Account</span>
            </label>

            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.allows_posting}
                onChange={(e) => handleInputChange('allows_posting', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Allow Direct Posting</span>
            </label>

            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.requires_cost_center}
                onChange={(e) => handleInputChange('requires_cost_center', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Requires Cost Center</span>
            </label>

            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.requires_project}
                onChange={(e) => handleInputChange('requires_project', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Requires Project</span>
            </label>
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? 'Saving...' : account ? 'Update Account' : 'Create Account'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default AccountForm