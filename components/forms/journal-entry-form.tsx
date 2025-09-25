/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability]
 * @standards: [WCAG AA accessibility, component documentation, double-entry validation]
 * @last-updated: 2025-01-26
 */

'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import * as Select from '@radix-ui/react-select'
import { ChevronDown, Check, Plus, Trash2, Calculator } from 'lucide-react'

// Types
interface Account {
  id: string
  code: string
  name: string
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  normal_balance: 'debit' | 'credit'
}

interface JournalEntryLine {
  id: string
  account_id: string
  description: string
  debit_amount: number
  credit_amount: number
}

interface JournalEntryFormData {
  reference_number: string
  date: string
  description: string
  lines: JournalEntryLine[]
  notes?: string
  attachments?: File[]
  requires_approval: boolean
  post_immediately: boolean
}

interface JournalEntryFormProps {
  accounts: Account[]
  journalEntry?: any
  onSubmit: (data: JournalEntryFormData) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
}

// Default line structure
const createEmptyLine = (): JournalEntryLine => ({
  id: crypto.randomUUID(),
  account_id: '',
  description: '',
  debit_amount: 0,
  credit_amount: 0,
})

export function JournalEntryForm({ 
  accounts, 
  journalEntry, 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: JournalEntryFormProps) {
  const [formData, setFormData] = useState<JournalEntryFormData>({
    reference_number: '',
    date: new Date().toISOString().split('T')[0] || '',
    description: '',
    lines: [createEmptyLine(), createEmptyLine()],
    notes: '',
    requires_approval: false,
    post_immediately: true, // Default to posting immediately for better UX
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [lineErrors, setLineErrors] = useState<Record<string, Record<string, string>>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Initialize form data
  useEffect(() => {
    if (journalEntry) {
      setFormData({
        reference_number: journalEntry.reference_number || '',
        date: journalEntry.date || new Date().toISOString().split('T')[0],
        description: journalEntry.description || '',
        lines: journalEntry.lines || [createEmptyLine(), createEmptyLine()],
        notes: journalEntry.notes || '',
        requires_approval: journalEntry.requires_approval || false,
        post_immediately: false, // Existing entries should not be auto-posted
      })
    }
  }, [journalEntry])

  // Generate reference number
  const generateReferenceNumber = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const time = String(date.getTime()).slice(-4)
    return `JE${year}${month}${day}${time}`
  }

  // Calculate totals
  const calculateTotals = () => {
    const totalDebits = formData.lines.reduce((sum, line) => sum + (line.debit_amount || 0), 0)
    const totalCredits = formData.lines.reduce((sum, line) => sum + (line.credit_amount || 0), 0)
    const difference = totalDebits - totalCredits
    const isBalanced = Math.abs(difference) < 0.01

    return { totalDebits, totalCredits, difference, isBalanced }
  }

  // Validation
  const validateFormAndGetErrors = (): { header: Record<string, string>; lines: Record<string, Record<string, string>> } => {
    const newErrors: Record<string, string> = {}
    const newLineErrors: Record<string, Record<string, string>> = {}

    // Basic validation
    if (!formData.reference_number.trim()) {
      newErrors.reference_number = 'Reference number is required'
    }

    if (!formData.date) {
      newErrors.date = 'Date is required'
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required'
    }

    // Line validation
    let hasValidLines = false
    formData.lines.forEach((line, index) => {
      const lineError: Record<string, string> = {}

      if (!line.account_id) {
        lineError.account_id = 'Account is required'
      }

      const hasDebit = line.debit_amount > 0
      const hasCredit = line.credit_amount > 0

      if (!hasDebit && !hasCredit) {
        lineError.amount = 'Either debit or credit amount is required'
      }

      if (hasDebit && hasCredit) {
        lineError.amount = 'Cannot have both debit and credit amounts'
      }

      if ((hasDebit || hasCredit) && !line.description.trim()) {
        lineError.description = 'Description is required for entries with amounts'
      }

      if (hasDebit || hasCredit) {
        hasValidLines = true
      }

      if (Object.keys(lineError).length > 0) {
        newLineErrors[line.id] = lineError
      }
    })

    if (!hasValidLines) {
      newErrors.lines = 'At least one line with an amount is required'
    }

    // Balance validation
    const { isBalanced } = calculateTotals()
    if (hasValidLines && !isBalanced) {
      newErrors.balance = 'Total debits must equal total credits'
    }

    setErrors(newErrors)
    setLineErrors(newLineErrors)
    return { header: newErrors, lines: newLineErrors }
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { header, lines } = validateFormAndGetErrors()
    if (Object.keys(header).length > 0 || Object.keys(lines).length > 0) {
      const headerOrder = ['reference_number','date','description']
      const firstHeaderKey = headerOrder.find(k => header[k])
      if (firstHeaderKey) {
        const el = typeof document !== 'undefined' ? document.getElementById(firstHeaderKey) : null
        if (el && typeof (el as any).focus === 'function') {
          ;(el as any).focus()
        }
      } else {
        const firstErroredLineId = formData.lines.find(l => lines[l.id])?.id
        if (firstErroredLineId) {
          const lineFieldOrder: Array<keyof JournalEntryLine | 'amount'> = ['account_id','description','debit_amount','credit_amount','amount']
          const firstLineField = lineFieldOrder.find(f => (lines[firstErroredLineId] as any)[f])
          if (firstLineField) {
            const domId = `${firstErroredLineId}-${firstLineField}`
            const el = typeof document !== 'undefined' ? document.getElementById(domId) : null
            if (el && typeof (el as any).focus === 'function') {
              ;(el as any).focus()
            }
          }
        }
      }
      return
    }

    // Filter out empty lines
    const validLines = formData.lines.filter(line => 
      line.account_id && (line.debit_amount > 0 || line.credit_amount > 0)
    )

    try {
      setIsSubmitting(true)
      await onSubmit({
        ...formData,
        lines: validLines
      })
    } catch (error) {
      console.error('Form submission error:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle input changes
  const handleInputChange = (field: keyof JournalEntryFormData, value: string | boolean) => {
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

  // Handle line changes
  const handleLineChange = (lineId: string, field: keyof JournalEntryLine, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      lines: prev.lines.map(line =>
        line.id === lineId
          ? { ...line, [field]: value }
          : line
      )
    }))

    // Clear line errors
    if (lineErrors[lineId]) {
      setLineErrors(prev => ({
        ...prev,
        [lineId]: {}
      }))
    }

    // Auto-fill description from account if empty
    if (field === 'account_id' && value) {
      const selectedAccount = accounts.find(acc => acc.id === value)
      if (selectedAccount) {
        const currentLine = formData.lines.find(line => line.id === lineId)
        if (currentLine && !currentLine.description.trim()) {
          handleLineChange(lineId, 'description', selectedAccount.name)
        }
      }
    }
  }

  // Add new line
  const addLine = () => {
    setFormData(prev => ({
      ...prev,
      lines: [...prev.lines, createEmptyLine()]
    }))
  }

  // Remove line
  const removeLine = (lineId: string) => {
    if (formData.lines.length > 2) {
      setFormData(prev => ({
        ...prev,
        lines: prev.lines.filter(line => line.id !== lineId)
      }))
    }
  }

  const { totalDebits, totalCredits, difference, isBalanced } = calculateTotals()

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        {journalEntry ? 'Edit Journal Entry' : 'Create New Journal Entry'}
      </h2>

  <form onSubmit={handleSubmit} className="space-y-6" role="form" aria-busy={isLoading || isSubmitting}>
        {/* Header Information */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="reference_number" className="text-sm font-medium text-gray-700">
              Reference Number *
            </Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="reference_number"
                type="text"
                value={formData.reference_number}
                onChange={(e) => handleInputChange('reference_number', e.target.value)}
                className={errors.reference_number ? 'border-red-500' : ''}
                aria-invalid={!!errors.reference_number}
                aria-describedby={errors.reference_number ? 'reference_number-error' : undefined}
                aria-required={true}
                placeholder="JE202501260001"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleInputChange('reference_number', generateReferenceNumber())}
              >
                Generate
              </Button>
            </div>
            {errors.reference_number && (
              <p id="reference_number-error" className="text-red-500 text-sm mt-1" role="alert">{errors.reference_number}</p>
            )}
          </div>

          <div>
            <Label htmlFor="date" className="text-sm font-medium text-gray-700">
              Date *
            </Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => handleInputChange('date', e.target.value)}
              className={errors.date ? 'border-red-500' : ''}
              aria-invalid={!!errors.date}
              aria-describedby={errors.date ? 'date-error' : undefined}
              aria-required={true}
            />
            {errors.date && (
              <p id="date-error" className="text-red-500 text-sm mt-1" role="alert">{errors.date}</p>
            )}
          </div>

          <div>
            <Label className="text-sm font-medium text-gray-700">
              Balance Status
            </Label>
            <div className={`p-2 rounded text-sm font-medium ${
              isBalanced ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {isBalanced ? '✓ Balanced' : '⚠ Not Balanced'}
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <Label htmlFor="description" className="text-sm font-medium text-gray-700">
            Description *
          </Label>
          <Input
            id="description"
            type="text"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            className={errors.description ? 'border-red-500' : ''}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'description-error' : undefined}
            aria-required={true}
            placeholder="Brief description of the transaction"
          />
          {errors.description && (
            <p id="description-error" className="text-red-500 text-sm mt-1" role="alert">{errors.description}</p>
          )}
        </div>

        {/* Journal Entry Lines */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">Journal Entry Lines</h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addLine}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Line
            </Button>
          </div>

          {errors.lines && (
            <p className="text-red-500 text-sm">{errors.lines}</p>
          )}

          <div className="border rounded-lg overflow-hidden">
            <div className="bg-gray-50 grid grid-cols-12 gap-2 p-3 text-sm font-medium text-gray-700">
              <div className="col-span-3">Account</div>
              <div className="col-span-3">Description</div>
              <div className="col-span-2">Debit</div>
              <div className="col-span-2">Credit</div>
              <div className="col-span-2">Actions</div>
            </div>

            {formData.lines.map((line, index) => (
              <div key={line.id} className="grid grid-cols-12 gap-2 p-3 border-t border-gray-200">
                {/* Account Selection */}
                <div className="col-span-3">
                  <Select.Root
                    value={line.account_id}
                    onValueChange={(value) => handleLineChange(line.id, 'account_id', value)}
                  >
                    <Select.Trigger id={`${line.id}-account_id`} aria-required={true} className={`w-full h-9 px-3 py-2 border rounded-md bg-white text-sm flex items-center justify-between ${
                      lineErrors[line.id]?.account_id ? 'border-red-500' : 'border-gray-300'
                    }`}>
                      <Select.Value placeholder="Select account">
                        {line.account_id && accounts.find(acc => acc.id === line.account_id)?.name}
                      </Select.Value>
                      <ChevronDown className="h-4 w-4" />
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50 max-h-64 overflow-y-auto">
                        <Select.Viewport className="p-1">
                          {accounts.map((account) => (
                            <Select.Item 
                              key={account.id} 
                              value={account.id}
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                            >
                              <Select.ItemText>
                                {account.code} - {account.name}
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
                  {lineErrors[line.id]?.account_id && (
                    <p id={`${line.id}-account_id-error`} className="text-red-500 text-xs mt-1" role="alert">{lineErrors[line.id]?.account_id}</p>
                  )}
                </div>

                {/* Description */}
                <div className="col-span-3">
                  <Input
                    type="text"
                    id={`${line.id}-description`}
                    value={line.description}
                    onChange={(e) => handleLineChange(line.id, 'description', e.target.value)}
                    className={`h-9 text-sm ${lineErrors[line.id]?.description ? 'border-red-500' : ''}`}
                    aria-invalid={!!lineErrors[line.id]?.description}
                    aria-describedby={lineErrors[line.id]?.description ? `${line.id}-description-error` : undefined}
                    aria-required={true}
                    placeholder="Line description"
                  />
                  {lineErrors[line.id]?.description && (
                    <p id={`${line.id}-description-error`} className="text-red-500 text-xs mt-1" role="alert">{lineErrors[line.id]?.description}</p>
                  )}
                </div>

                {/* Debit Amount */}
                <div className="col-span-2">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    id={`${line.id}-debit_amount`}
                    value={line.debit_amount || ''}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0
                      handleLineChange(line.id, 'debit_amount', value)
                      if (value > 0) {
                        handleLineChange(line.id, 'credit_amount', 0)
                      }
                    }}
                    className={`h-9 text-sm text-right ${lineErrors[line.id]?.amount ? 'border-red-500' : ''}`}
                    aria-invalid={!!lineErrors[line.id]?.amount}
                    aria-describedby={lineErrors[line.id]?.amount ? `${line.id}-amount-error` : undefined}
                    placeholder="0.00"
                  />
                </div>

                {/* Credit Amount */}
                <div className="col-span-2">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    id={`${line.id}-credit_amount`}
                    value={line.credit_amount || ''}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0
                      handleLineChange(line.id, 'credit_amount', value)
                      if (value > 0) {
                        handleLineChange(line.id, 'debit_amount', 0)
                      }
                    }}
                    className={`h-9 text-sm text-right ${lineErrors[line.id]?.amount ? 'border-red-500' : ''}`}
                    aria-invalid={!!lineErrors[line.id]?.amount}
                    aria-describedby={lineErrors[line.id]?.amount ? `${line.id}-amount-error` : undefined}
                    placeholder="0.00"
                  />
                  {lineErrors[line.id]?.amount && (
                    <p id={`${line.id}-amount-error`} className="text-red-500 text-xs mt-1" role="alert">{lineErrors[line.id]?.amount}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="col-span-2 flex items-center gap-2">
                  {formData.lines.length > 2 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeLine(line.id)}
                      className="h-9 px-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}

            {/* Totals Row */}
            <div className="bg-gray-100 grid grid-cols-12 gap-2 p-3 border-t border-gray-300">
              <div className="col-span-6 flex items-center font-medium text-gray-700">
                <Calculator className="h-4 w-4 mr-2" />
                Totals:
              </div>
              <div className="col-span-2 text-right font-mono font-bold">
                {totalDebits.toFixed(2)}
              </div>
              <div className="col-span-2 text-right font-mono font-bold">
                {totalCredits.toFixed(2)}
              </div>
              <div className="col-span-2 text-right">
                <span className={isBalanced ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                  Diff: {Math.abs(difference).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {errors.balance && (
            <p className="text-red-500 text-sm">{errors.balance}</p>
          )}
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
            placeholder="Additional notes or comments"
          />
        </div>

        {/* Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Entry Settings</h3>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={formData.requires_approval}
              onChange={(e) => handleInputChange('requires_approval', e.target.checked)}
              className="mr-2"
            />
            <span className="text-sm text-gray-700">Requires Approval</span>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={formData.post_immediately}
              onChange={(e) => handleInputChange('post_immediately', e.target.checked)}
              className="mr-2"
            />
            <span className="text-sm text-gray-700">
              Post immediately (entries appear in trial balance immediately)
            </span>
          </label>
        </div>

        {/* Form Actions */}
        <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading || isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isLoading || isSubmitting || !isBalanced}
          >
            {isLoading || isSubmitting ? 'Saving...' : journalEntry ? 'Update Entry' : 'Create Entry'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default JournalEntryForm