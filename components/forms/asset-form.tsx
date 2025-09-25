/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, component documentation, depreciation calculation accuracy]
 * @last-updated: 2025-01-26
 */

'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import * as Select from '@radix-ui/react-select'
import { ChevronDown, Check, Calculator, Building, Calendar } from 'lucide-react'

// Types
interface Asset {
  id: string
  asset_number: string
  name: string
  description?: string
  category: string
  location?: string
  purchase_date: string
  purchase_price: number
  residual_value: number
  useful_life_years: number
  useful_life_units?: number
  depreciation_method: 'straight_line' | 'reducing_balance' | 'units_of_production' | 'sum_of_years'
  depreciation_rate?: number
  currency: 'GEL' | 'USD' | 'EUR'
  status: 'active' | 'disposed' | 'under_maintenance' | 'retired'
  vendor?: string
  serial_number?: string
  warranty_expiry?: string
  maintenance_schedule?: string
}

interface AssetFormData {
  asset_number: string
  name: string
  description?: string
  category: string
  location?: string
  purchase_date: string
  purchase_price: number
  residual_value: number
  useful_life_years: number
  useful_life_units?: number
  depreciation_method: 'straight_line' | 'reducing_balance' | 'units_of_production' | 'sum_of_years'
  depreciation_rate?: number
  currency: 'GEL' | 'USD' | 'EUR'
  status: 'active' | 'disposed' | 'under_maintenance' | 'retired'
  vendor?: string
  serial_number?: string
  warranty_expiry?: string
  maintenance_schedule?: string
  notes?: string
}

interface AssetFormProps {
  asset?: Asset
  onSubmit: (data: AssetFormData) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
}

// Default values
const defaultFormData: AssetFormData = {
  asset_number: '',
  name: '',
  description: '',
  category: '',
  location: '',
  purchase_date: new Date().toISOString().split('T')[0] || '',
  purchase_price: 0,
  residual_value: 0,
  useful_life_years: 5,
  useful_life_units: 0,
  depreciation_method: 'straight_line',
  depreciation_rate: 0,
  currency: 'GEL',
  status: 'active',
  vendor: '',
  serial_number: '',
  warranty_expiry: '',
  maintenance_schedule: '',
  notes: '',
}

// Asset categories
const assetCategories = [
  'Buildings',
  'Land',
  'Machinery & Equipment',
  'Vehicles',
  'Computer Equipment',
  'Office Furniture',
  'Software',
  'Intangible Assets',
  'Leasehold Improvements',
  'Tools & Equipment',
]

// Depreciation methods
const depreciationMethods = [
  { value: 'straight_line', label: 'Straight Line', description: 'Equal amounts each year' },
  { value: 'reducing_balance', label: 'Reducing Balance', description: 'Percentage of book value' },
  { value: 'units_of_production', label: 'Units of Production', description: 'Based on usage/production' },
  { value: 'sum_of_years', label: 'Sum of Years Digits', description: 'Accelerated depreciation' },
]

// Asset status
const assetStatuses = [
  { value: 'active', label: 'Active' },
  { value: 'disposed', label: 'Disposed' },
  { value: 'under_maintenance', label: 'Under Maintenance' },
  { value: 'retired', label: 'Retired' },
]

// Currencies
const currencies = [
  { value: 'GEL', label: 'Georgian Lari (GEL)' },
  { value: 'USD', label: 'US Dollar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
]

export function AssetForm({ 
  asset, 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: AssetFormProps) {
  const [formData, setFormData] = useState<AssetFormData>(defaultFormData)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Initialize form data
  useEffect(() => {
    if (asset) {
      setFormData({
        asset_number: asset.asset_number,
        name: asset.name,
        description: asset.description || '',
        category: asset.category,
        location: asset.location || '',
        purchase_date: asset.purchase_date,
        purchase_price: asset.purchase_price,
        residual_value: asset.residual_value,
        useful_life_years: asset.useful_life_years,
        useful_life_units: asset.useful_life_units || 0,
        depreciation_method: asset.depreciation_method,
        depreciation_rate: asset.depreciation_rate || 0,
        currency: asset.currency,
        status: asset.status,
        vendor: asset.vendor || '',
        serial_number: asset.serial_number || '',
        warranty_expiry: asset.warranty_expiry || '',
        maintenance_schedule: asset.maintenance_schedule || '',
        notes: '',
      })
    }
  }, [asset])

  // Update depreciation rate when method changes
  useEffect(() => {
    if (formData.depreciation_method === 'straight_line') {
      const rate = formData.useful_life_years > 0 ? (100 / formData.useful_life_years) : 0
      setFormData(prev => ({ ...prev, depreciation_rate: rate }))
    } else if (formData.depreciation_method === 'reducing_balance' && formData.depreciation_rate === 0) {
      setFormData(prev => ({ ...prev, depreciation_rate: 20 })) // Default 20%
    }
  }, [formData.depreciation_method, formData.useful_life_years])

  // Generate asset number
  const generateAssetNumber = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const random = String(Math.floor(Math.random() * 1000)).padStart(3, '0')
    return `AST${year}${month}${random}`
  }

  // Calculate depreciation preview
  const calculateDepreciationPreview = () => {
    const purchasePrice = formData.purchase_price || 0
    const residualValue = formData.residual_value || 0
    const depreciableAmount = purchasePrice - residualValue
    const usefulLife = formData.useful_life_years || 1

    if (depreciableAmount <= 0 || usefulLife <= 0) {
      return { annualDepreciation: 0, monthlyDepreciation: 0, bookValueAfterYear1: purchasePrice }
    }

    let annualDepreciation = 0

    switch (formData.depreciation_method) {
      case 'straight_line':
        annualDepreciation = depreciableAmount / usefulLife
        break
      case 'reducing_balance':
        const rate = formData.depreciation_rate || 20
        annualDepreciation = purchasePrice * (rate / 100)
        break
      case 'units_of_production':
        const unitsPerYear = (formData.useful_life_units || 0) / usefulLife
        annualDepreciation = unitsPerYear > 0 ? (depreciableAmount * unitsPerYear) / (formData.useful_life_units || 1) : 0
        break
      case 'sum_of_years':
        const sumOfYears = (usefulLife * (usefulLife + 1)) / 2
        annualDepreciation = (depreciableAmount * usefulLife) / sumOfYears
        break
    }

    const monthlyDepreciation = annualDepreciation / 12
    const bookValueAfterYear1 = purchasePrice - annualDepreciation

    return {
      annualDepreciation: Math.max(0, annualDepreciation),
      monthlyDepreciation: Math.max(0, monthlyDepreciation),
      bookValueAfterYear1: Math.max(residualValue, bookValueAfterYear1),
      depreciableAmount,
    }
  }

  // Validation
  const validateFormAndGetErrors = (): Record<string, string> => {
    const newErrors: Record<string, string> = {}

    // Required fields
    if (!formData.asset_number.trim()) {
      newErrors.asset_number = 'Asset number is required'
    }

    if (!formData.name.trim()) {
      newErrors.name = 'Asset name is required'
    }

    if (!formData.category.trim()) {
      newErrors.category = 'Category is required'
    }

    if (!formData.purchase_date) {
      newErrors.purchase_date = 'Purchase date is required'
    }

    if (formData.purchase_price <= 0) {
      newErrors.purchase_price = 'Purchase price must be greater than 0'
    }

    if (formData.residual_value < 0) {
      newErrors.residual_value = 'Residual value cannot be negative'
    }

    if (formData.residual_value >= formData.purchase_price && formData.purchase_price > 0) {
      newErrors.residual_value = 'Residual value must be less than purchase price'
    }

    if (formData.useful_life_years <= 0) {
      newErrors.useful_life_years = 'Useful life must be greater than 0'
    }

    if (formData.depreciation_method === 'reducing_balance') {
      if (!formData.depreciation_rate || formData.depreciation_rate <= 0 || formData.depreciation_rate > 100) {
        newErrors.depreciation_rate = 'Depreciation rate must be between 0 and 100%'
      }
    }

    if (formData.depreciation_method === 'units_of_production') {
      if (!formData.useful_life_units || formData.useful_life_units <= 0) {
        newErrors.useful_life_units = 'Useful life in units is required for this method'
      }
    }

    // Date validations
    if (formData.warranty_expiry) {
      const purchaseDate = new Date(formData.purchase_date)
      const warrantyDate = new Date(formData.warranty_expiry)
      if (warrantyDate < purchaseDate) {
        newErrors.warranty_expiry = 'Warranty expiry cannot be before purchase date'
      }
    }

    setErrors(newErrors)
    return newErrors
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const validationErrors = validateFormAndGetErrors()
    if (Object.keys(validationErrors).length > 0) {
      const order = [
        'asset_number', 'name', 'category', 'purchase_date', 'purchase_price',
        'currency', 'useful_life_years', 'residual_value', 'depreciation_rate', 'useful_life_units', 'status'
      ]
      const firstKey = order.find(k => validationErrors[k])
      if (firstKey) {
        const el = typeof document !== 'undefined' ? document.getElementById(firstKey) : null
        if (el && typeof (el as any).focus === 'function') {
          ;(el as any).focus()
        }
      }
      return
    }

    try {
      setIsSubmitting(true)
      await onSubmit(formData)
    } catch (error) {
      console.error('Form submission error:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle input changes
  const handleInputChange = (field: keyof AssetFormData, value: string | number) => {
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

  const depreciationPreview = calculateDepreciationPreview()

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        {asset ? 'Edit Asset' : 'Register New Asset'}
      </h2>

  <form onSubmit={handleSubmit} className="space-y-8" role="form" aria-busy={isLoading || isSubmitting}>
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="asset_number" className="text-sm font-medium text-gray-700">
                Asset Number *
              </Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="asset_number"
                  type="text"
                  value={formData.asset_number}
                  onChange={(e) => handleInputChange('asset_number', e.target.value)}
                  className={errors.asset_number ? 'border-red-500' : ''}
                  aria-invalid={!!errors.asset_number}
                  aria-describedby={errors.asset_number ? 'asset_number-error' : undefined}
                  aria-required={true}
                  placeholder="AST202501001"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleInputChange('asset_number', generateAssetNumber())}
                >
                  Generate
                </Button>
              </div>
              {errors.asset_number && (
                <p id="asset_number-error" className="text-red-500 text-sm mt-1" role="alert">{errors.asset_number}</p>
              )}
            </div>

            <div>
              <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                Asset Name *
              </Label>
              <Input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className={errors.name ? 'border-red-500' : ''}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'name-error' : undefined}
                aria-required={true}
                placeholder="MacBook Pro 16-inch"
              />
              {errors.name && (
                <p id="name-error" className="text-red-500 text-sm mt-1" role="alert">{errors.name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="category" className="text-sm font-medium text-gray-700">
                Category *
              </Label>
              <Input
                id="category"
                type="text"
                value={formData.category}
                onChange={(e) => handleInputChange('category', e.target.value)}
                className={errors.category ? 'border-red-500' : ''}
                aria-invalid={!!errors.category}
                aria-describedby={errors.category ? 'category-error' : undefined}
                aria-required={true}
                placeholder="Computer Equipment"
                list="categories"
              />
              <datalist id="categories">
                {assetCategories.map(cat => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {errors.category && (
                <p id="category-error" className="text-red-500 text-sm mt-1" role="alert">{errors.category}</p>
              )}
            </div>

            <div>
              <Label htmlFor="location" className="text-sm font-medium text-gray-700">
                Location
              </Label>
              <Input
                id="location"
                type="text"
                value={formData.location}
                onChange={(e) => handleInputChange('location', e.target.value)}
                placeholder="Office Building - Floor 2"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="description" className="text-sm font-medium text-gray-700">
              Description
            </Label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              rows={2}
              placeholder="Detailed description of the asset"
            />
          </div>
        </div>

        {/* Purchase Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Purchase Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="purchase_date" className="text-sm font-medium text-gray-700">
                Purchase Date *
              </Label>
              <Input
                id="purchase_date"
                type="date"
                value={formData.purchase_date}
                onChange={(e) => handleInputChange('purchase_date', e.target.value)}
                className={errors.purchase_date ? 'border-red-500' : ''}
                aria-invalid={!!errors.purchase_date}
                aria-describedby={errors.purchase_date ? 'purchase_date-error' : undefined}
                aria-required={true}
              />
              {errors.purchase_date && (
                <p id="purchase_date-error" className="text-red-500 text-sm mt-1" role="alert">{errors.purchase_date}</p>
              )}
            </div>

            <div>
              <Label htmlFor="purchase_price" className="text-sm font-medium text-gray-700">
                Purchase Price *
              </Label>
              <Input
                id="purchase_price"
                type="number"
                step="0.01"
                min="0"
                value={formData.purchase_price}
                onChange={(e) => handleInputChange('purchase_price', parseFloat(e.target.value) || 0)}
                className={errors.purchase_price ? 'border-red-500' : ''}
                aria-invalid={!!errors.purchase_price}
                aria-describedby={errors.purchase_price ? 'purchase_price-error' : undefined}
                aria-required={true}
                placeholder="5000.00"
              />
              {errors.purchase_price && (
                <p id="purchase_price-error" className="text-red-500 text-sm mt-1" role="alert">{errors.purchase_price}</p>
              )}
            </div>

            <div>
              <Label htmlFor="currency" className="text-sm font-medium text-gray-700">
                Currency *
              </Label>
              <Select.Root
                value={formData.currency}
                onValueChange={(value) => handleInputChange('currency', value as AssetFormData['currency'])}
              >
                <Select.Trigger id="currency" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {currencies.map((currency) => (
                        <Select.Item 
                          key={currency.value} 
                          value={currency.value}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <Select.ItemText>{currency.label}</Select.ItemText>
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="vendor" className="text-sm font-medium text-gray-700">
                Vendor/Supplier
              </Label>
              <Input
                id="vendor"
                type="text"
                value={formData.vendor}
                onChange={(e) => handleInputChange('vendor', e.target.value)}
                placeholder="Apple Inc."
              />
            </div>

            <div>
              <Label htmlFor="serial_number" className="text-sm font-medium text-gray-700">
                Serial Number
              </Label>
              <Input
                id="serial_number"
                type="text"
                value={formData.serial_number}
                onChange={(e) => handleInputChange('serial_number', e.target.value)}
                placeholder="C02XW0123ABC"
              />
            </div>
          </div>
        </div>

        {/* Depreciation Setup */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Depreciation Setup</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="depreciation_method" className="text-sm font-medium text-gray-700">
                Depreciation Method *
              </Label>
              <Select.Root
                value={formData.depreciation_method}
                onValueChange={(value) => handleInputChange('depreciation_method', value as AssetFormData['depreciation_method'])}
              >
                <Select.Trigger id="depreciation_method" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {depreciationMethods.map((method) => (
                        <Select.Item 
                          key={method.value} 
                          value={method.value}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <div>
                            <Select.ItemText>{method.label}</Select.ItemText>
                            <div className="text-xs text-gray-500">{method.description}</div>
                          </div>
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

            <div>
              <Label htmlFor="useful_life_years" className="text-sm font-medium text-gray-700">
                Useful Life (Years) *
              </Label>
              <Input
                id="useful_life_years"
                type="number"
                min="1"
                max="100"
                value={formData.useful_life_years}
                onChange={(e) => handleInputChange('useful_life_years', parseInt(e.target.value) || 0)}
                className={errors.useful_life_years ? 'border-red-500' : ''}
                aria-invalid={!!errors.useful_life_years}
                aria-describedby={errors.useful_life_years ? 'useful_life_years-error' : undefined}
                aria-required={true}
                placeholder="5"
              />
              {errors.useful_life_years && (
                <p id="useful_life_years-error" className="text-red-500 text-sm mt-1" role="alert">{errors.useful_life_years}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="residual_value" className="text-sm font-medium text-gray-700">
                Residual Value *
              </Label>
              <Input
                id="residual_value"
                type="number"
                step="0.01"
                min="0"
                value={formData.residual_value}
                onChange={(e) => handleInputChange('residual_value', parseFloat(e.target.value) || 0)}
                className={errors.residual_value ? 'border-red-500' : ''}
                aria-invalid={!!errors.residual_value}
                aria-describedby={errors.residual_value ? 'residual_value-error' : undefined}
                aria-required={true}
                placeholder="500.00"
              />
              {errors.residual_value && (
                <p id="residual_value-error" className="text-red-500 text-sm mt-1" role="alert">{errors.residual_value}</p>
              )}
            </div>

            {formData.depreciation_method === 'reducing_balance' && (
              <div>
                <Label htmlFor="depreciation_rate" className="text-sm font-medium text-gray-700">
                  Depreciation Rate (%) *
                </Label>
                <Input
                  id="depreciation_rate"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={formData.depreciation_rate}
                  onChange={(e) => handleInputChange('depreciation_rate', parseFloat(e.target.value) || 0)}
                  className={errors.depreciation_rate ? 'border-red-500' : ''}
                  aria-invalid={!!errors.depreciation_rate}
                  aria-describedby={errors.depreciation_rate ? 'depreciation_rate-error' : undefined}
                  aria-required={true}
                  placeholder="20.0"
                />
                {errors.depreciation_rate && (
                  <p id="depreciation_rate-error" className="text-red-500 text-sm mt-1" role="alert">{errors.depreciation_rate}</p>
                )}
              </div>
            )}

            {formData.depreciation_method === 'units_of_production' && (
              <div>
                <Label htmlFor="useful_life_units" className="text-sm font-medium text-gray-700">
                  Total Units/Hours *
                </Label>
                <Input
                  id="useful_life_units"
                  type="number"
                  min="1"
                  value={formData.useful_life_units}
                  onChange={(e) => handleInputChange('useful_life_units', parseInt(e.target.value) || 0)}
                  className={errors.useful_life_units ? 'border-red-500' : ''}
                  aria-invalid={!!errors.useful_life_units}
                  aria-describedby={errors.useful_life_units ? 'useful_life_units-error' : undefined}
                  aria-required={true}
                  placeholder="10000"
                />
                {errors.useful_life_units && (
                  <p id="useful_life_units-error" className="text-red-500 text-sm mt-1" role="alert">{errors.useful_life_units}</p>
                )}
              </div>
            )}
          </div>

          {/* Depreciation Preview */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <Calculator className="h-5 w-5 text-blue-600" />
              <h4 className="font-medium text-blue-900">Depreciation Preview</h4>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-blue-700">Depreciable Amount:</span>
                <div className="font-mono font-bold">{formData.currency} {(depreciationPreview.depreciableAmount || 0).toFixed(2)}</div>
              </div>
              <div>
                <span className="text-blue-700">Annual Depreciation:</span>
                <div className="font-mono font-bold">{formData.currency} {depreciationPreview.annualDepreciation.toFixed(2)}</div>
              </div>
              <div>
                <span className="text-blue-700">Monthly Depreciation:</span>
                <div className="font-mono font-bold">{formData.currency} {depreciationPreview.monthlyDepreciation.toFixed(2)}</div>
              </div>
              <div>
                <span className="text-blue-700">Book Value After 1 Year:</span>
                <div className="font-mono font-bold">{formData.currency} {depreciationPreview.bookValueAfterYear1.toFixed(2)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Additional Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Additional Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="status" className="text-sm font-medium text-gray-700">
                Status *
              </Label>
              <Select.Root
                value={formData.status}
                onValueChange={(value) => handleInputChange('status', value as AssetFormData['status'])}
              >
                <Select.Trigger id="status" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {assetStatuses.map((status) => (
                        <Select.Item 
                          key={status.value} 
                          value={status.value}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <Select.ItemText>{status.label}</Select.ItemText>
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

            <div>
              <Label htmlFor="warranty_expiry" className="text-sm font-medium text-gray-700">
                Warranty Expiry
              </Label>
              <Input
                id="warranty_expiry"
                type="date"
                value={formData.warranty_expiry}
                onChange={(e) => handleInputChange('warranty_expiry', e.target.value)}
                className={errors.warranty_expiry ? 'border-red-500' : ''}
                aria-invalid={!!errors.warranty_expiry}
                aria-describedby={errors.warranty_expiry ? 'warranty_expiry-error' : undefined}
              />
              {errors.warranty_expiry && (
                <p id="warranty_expiry-error" className="text-red-500 text-sm mt-1" role="alert">{errors.warranty_expiry}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="maintenance_schedule" className="text-sm font-medium text-gray-700">
              Maintenance Schedule
            </Label>
            <Input
              id="maintenance_schedule"
              type="text"
              value={formData.maintenance_schedule}
              onChange={(e) => handleInputChange('maintenance_schedule', e.target.value)}
              placeholder="Annual / Quarterly / Monthly"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <Label htmlFor="notes" className="text-sm font-medium text-gray-700">
            Notes
          </Label>
          <textarea
            id="notes"
            value={formData.notes}
            onChange={(e) => handleInputChange('notes', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            rows={3}
            placeholder="Additional notes about the asset"
          />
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
            disabled={isLoading || isSubmitting}
          >
            {isLoading || isSubmitting ? 'Saving...' : asset ? 'Update Asset' : 'Register Asset'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default AssetForm