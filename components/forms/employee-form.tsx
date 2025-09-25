/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, component documentation, privacy protection]
 * @last-updated: 2025-01-26
 */

'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import * as Select from '@radix-ui/react-select'
import { ChevronDown, Check, Calculator, UserPlus } from 'lucide-react'

// Types
interface Employee {
  id: string
  employee_number: string
  first_name: string
  last_name: string
  email: string
  phone?: string
  position: string
  department: string
  hire_date: string
  employment_type: 'full_time' | 'part_time' | 'contract' | 'intern'
  status: 'active' | 'inactive' | 'terminated'
  base_salary: number
  currency: 'GEL' | 'USD' | 'EUR'
  pay_frequency: 'monthly' | 'bi_weekly' | 'weekly'
  tax_id?: string
  bank_account?: string
  emergency_contact?: string
  emergency_phone?: string
}

interface SalaryComponent {
  id: string
  name: string
  type: 'allowance' | 'deduction'
  amount: number
  is_percentage: boolean
  is_taxable: boolean
}

interface EmployeeFormData {
  employee_number: string
  first_name: string
  last_name: string
  email: string
  phone?: string
  position: string
  department: string
  hire_date: string
  employment_type: 'full_time' | 'part_time' | 'contract' | 'intern'
  status: 'active' | 'inactive' | 'terminated'
  base_salary: number
  currency: 'GEL' | 'USD' | 'EUR'
  pay_frequency: 'monthly' | 'bi_weekly' | 'weekly'
  tax_id?: string
  bank_account?: string
  emergency_contact?: string
  emergency_phone?: string
  salary_components: SalaryComponent[]
  notes?: string
}

interface EmployeeFormProps {
  employee?: Employee
  onSubmit: (data: EmployeeFormData) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
}

// Default values
const defaultFormData: EmployeeFormData = {
  employee_number: '',
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  position: '',
  department: '',
  hire_date: new Date().toISOString().split('T')[0] || '',
  employment_type: 'full_time',
  status: 'active',
  base_salary: 0,
  currency: 'GEL',
  pay_frequency: 'monthly',
  tax_id: '',
  bank_account: '',
  emergency_contact: '',
  emergency_phone: '',
  salary_components: [],
  notes: '',
}

// Employment types
const employmentTypes = [
  { value: 'full_time', label: 'Full Time' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'contract', label: 'Contract' },
  { value: 'intern', label: 'Intern' },
]

// Employment status
const employmentStatuses = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'terminated', label: 'Terminated' },
]

// Currencies
const currencies = [
  { value: 'GEL', label: 'Georgian Lari (GEL)' },
  { value: 'USD', label: 'US Dollar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
]

// Pay frequencies
const payFrequencies = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'bi_weekly', label: 'Bi-weekly' },
  { value: 'weekly', label: 'Weekly' },
]

// Common departments
const commonDepartments = [
  'Accounting',
  'Administration',
  'Human Resources',
  'Information Technology',
  'Sales',
  'Marketing',
  'Operations',
  'Customer Service',
  'Finance',
  'Legal',
]

// Common positions
const commonPositions = [
  'Accountant',
  'Senior Accountant',
  'Accounting Manager',
  'CFO',
  'Bookkeeper',
  'Financial Analyst',
  'HR Manager',
  'IT Specialist',
  'Sales Representative',
  'Manager',
  'Director',
  'CEO',
]

export function EmployeeForm({ 
  employee, 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: EmployeeFormProps) {
  const [formData, setFormData] = useState<EmployeeFormData>(defaultFormData)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Initialize form data
  useEffect(() => {
    if (employee) {
      setFormData({
        employee_number: employee.employee_number,
        first_name: employee.first_name,
        last_name: employee.last_name,
        email: employee.email,
        phone: employee.phone || '',
        position: employee.position,
        department: employee.department,
        hire_date: employee.hire_date,
        employment_type: employee.employment_type,
        status: employee.status,
        base_salary: employee.base_salary,
        currency: employee.currency,
        pay_frequency: employee.pay_frequency,
        tax_id: employee.tax_id || '',
        bank_account: employee.bank_account || '',
        emergency_contact: employee.emergency_contact || '',
        emergency_phone: employee.emergency_phone || '',
        salary_components: [],
        notes: '',
      })
    }
  }, [employee])

  // Generate employee number
  const generateEmployeeNumber = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const random = String(Math.floor(Math.random() * 1000)).padStart(3, '0')
    return `EMP${year}${month}${random}`
  }

  // Calculate total compensation
  const calculateTotalCompensation = () => {
    let totalAllowances = 0
    let totalDeductions = 0

    formData.salary_components.forEach(component => {
      const amount = component.is_percentage 
        ? (formData.base_salary * component.amount) / 100
        : component.amount

      if (component.type === 'allowance') {
        totalAllowances += amount
      } else {
        totalDeductions += amount
      }
    })

    const grossSalary = formData.base_salary + totalAllowances
    const netSalary = grossSalary - totalDeductions

    return {
      baseSalary: formData.base_salary,
      totalAllowances,
      totalDeductions,
      grossSalary,
      netSalary,
    }
  }

  // Validation
  const validateFormAndGetErrors = (): Record<string, string> => {
    const newErrors: Record<string, string> = {}

    // Required fields
    if (!formData.employee_number.trim()) {
      newErrors.employee_number = 'Employee number is required'
    }

    if (!formData.first_name.trim()) {
      newErrors.first_name = 'First name is required'
    }

    if (!formData.last_name.trim()) {
      newErrors.last_name = 'Last name is required'
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address'
    }

    if (!formData.position.trim()) {
      newErrors.position = 'Position is required'
    }

    if (!formData.department.trim()) {
      newErrors.department = 'Department is required'
    }

    if (!formData.hire_date) {
      newErrors.hire_date = 'Hire date is required'
    }

    if (formData.base_salary <= 0) {
      newErrors.base_salary = 'Base salary must be greater than 0'
    }

    // Phone validation (optional but must be valid if provided)
    if (formData.phone && !/^\+?[\d\s\-\(\)]+$/.test(formData.phone)) {
      newErrors.phone = 'Please enter a valid phone number'
    }

    // Tax ID validation (optional but must be valid if provided)
    if (formData.tax_id && formData.tax_id.length > 50) {
      newErrors.tax_id = 'Tax ID must be 50 characters or less'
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
        'employee_number','first_name','last_name','email','phone','position','department','hire_date','employment_type','status','base_salary','currency','pay_frequency','tax_id'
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
  const handleInputChange = (field: keyof EmployeeFormData, value: string | number | SalaryComponent[]) => {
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

  // Add salary component
  const addSalaryComponent = () => {
    const newComponent: SalaryComponent = {
      id: crypto.randomUUID(),
      name: '',
      type: 'allowance',
      amount: 0,
      is_percentage: false,
      is_taxable: true,
    }

    setFormData(prev => ({
      ...prev,
      salary_components: [...prev.salary_components, newComponent]
    }))
  }

  // Update salary component
  const updateSalaryComponent = (id: string, field: keyof SalaryComponent, value: string | number | boolean) => {
    setFormData(prev => ({
      ...prev,
      salary_components: prev.salary_components.map(component =>
        component.id === id ? { ...component, [field]: value } : component
      )
    }))
  }

  // Remove salary component
  const removeSalaryComponent = (id: string) => {
    setFormData(prev => ({
      ...prev,
      salary_components: prev.salary_components.filter(component => component.id !== id)
    }))
  }

  const compensation = calculateTotalCompensation()

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        {employee ? 'Edit Employee' : 'Add New Employee'}
      </h2>

  <form onSubmit={handleSubmit} className="space-y-8" role="form" aria-busy={isLoading || isSubmitting}>
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="employee_number" className="text-sm font-medium text-gray-700">
                Employee Number *
              </Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="employee_number"
                  type="text"
                  value={formData.employee_number}
                  onChange={(e) => handleInputChange('employee_number', e.target.value)}
                  className={errors.employee_number ? 'border-red-500' : ''}
                  aria-invalid={!!errors.employee_number}
                  aria-describedby={errors.employee_number ? 'employee_number-error' : undefined}
                  aria-required={true}
                  placeholder="EMP202501001"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleInputChange('employee_number', generateEmployeeNumber())}
                >
                  Generate
                </Button>
              </div>
              {errors.employee_number && (
                <p id="employee_number-error" className="text-red-500 text-sm mt-1" role="alert">{errors.employee_number}</p>
              )}
            </div>

            <div>
              <Label htmlFor="first_name" className="text-sm font-medium text-gray-700">
                First Name *
              </Label>
              <Input
                id="first_name"
                type="text"
                value={formData.first_name}
                onChange={(e) => handleInputChange('first_name', e.target.value)}
                className={errors.first_name ? 'border-red-500' : ''}
                aria-invalid={!!errors.first_name}
                aria-describedby={errors.first_name ? 'first_name-error' : undefined}
                aria-required={true}
                placeholder="John"
              />
              {errors.first_name && (
                <p id="first_name-error" className="text-red-500 text-sm mt-1" role="alert">{errors.first_name}</p>
              )}
            </div>

            <div>
              <Label htmlFor="last_name" className="text-sm font-medium text-gray-700">
                Last Name *
              </Label>
              <Input
                id="last_name"
                type="text"
                value={formData.last_name}
                onChange={(e) => handleInputChange('last_name', e.target.value)}
                className={errors.last_name ? 'border-red-500' : ''}
                aria-invalid={!!errors.last_name}
                aria-describedby={errors.last_name ? 'last_name-error' : undefined}
                aria-required={true}
                placeholder="Doe"
              />
              {errors.last_name && (
                <p id="last_name-error" className="text-red-500 text-sm mt-1" role="alert">{errors.last_name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                Email *
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className={errors.email ? 'border-red-500' : ''}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                aria-required={true}
                placeholder="john.doe@company.com"
              />
              {errors.email && (
                <p id="email-error" className="text-red-500 text-sm mt-1" role="alert">{errors.email}</p>
              )}
            </div>

            <div>
              <Label htmlFor="phone" className="text-sm font-medium text-gray-700">
                Phone
              </Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className={errors.phone ? 'border-red-500' : ''}
                placeholder="+995 555 123 456"
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? 'phone-error' : undefined}
              />
              {errors.phone && (
                <p id="phone-error" className="text-red-500 text-sm mt-1" role="alert">{errors.phone}</p>
              )}
            </div>
          </div>
        </div>

        {/* Employment Details */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Employment Details</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="position" className="text-sm font-medium text-gray-700">
                Position *
              </Label>
              <Input
                id="position"
                type="text"
                value={formData.position}
                onChange={(e) => handleInputChange('position', e.target.value)}
                className={errors.position ? 'border-red-500' : ''}
                aria-invalid={!!errors.position}
                aria-describedby={errors.position ? 'position-error' : undefined}
                aria-required={true}
                placeholder="Accountant"
                list="positions"
              />
              <datalist id="positions">
                {commonPositions.map(pos => (
                  <option key={pos} value={pos} />
                ))}
              </datalist>
              {errors.position && (
                <p id="position-error" className="text-red-500 text-sm mt-1" role="alert">{errors.position}</p>
              )}
            </div>

            <div>
              <Label htmlFor="department" className="text-sm font-medium text-gray-700">
                Department *
              </Label>
              <Input
                id="department"
                type="text"
                value={formData.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className={errors.department ? 'border-red-500' : ''}
                aria-invalid={!!errors.department}
                aria-describedby={errors.department ? 'department-error' : undefined}
                aria-required={true}
                placeholder="Accounting"
                list="departments"
              />
              <datalist id="departments">
                {commonDepartments.map(dept => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
              {errors.department && (
                <p id="department-error" className="text-red-500 text-sm mt-1" role="alert">{errors.department}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="hire_date" className="text-sm font-medium text-gray-700">
                Hire Date *
              </Label>
              <Input
                id="hire_date"
                type="date"
                value={formData.hire_date}
                onChange={(e) => handleInputChange('hire_date', e.target.value)}
                className={errors.hire_date ? 'border-red-500' : ''}
                aria-invalid={!!errors.hire_date}
                aria-describedby={errors.hire_date ? 'hire_date-error' : undefined}
                aria-required={true}
              />
              {errors.hire_date && (
                <p id="hire_date-error" className="text-red-500 text-sm mt-1" role="alert">{errors.hire_date}</p>
              )}
            </div>

            <div>
              <Label htmlFor="employment_type" className="text-sm font-medium text-gray-700">
                Employment Type *
              </Label>
              <Select.Root
                value={formData.employment_type}
                onValueChange={(value) => handleInputChange('employment_type', value as EmployeeFormData['employment_type'])}
              >
                <Select.Trigger id="employment_type" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {employmentTypes.map((type) => (
                        <Select.Item 
                          key={type.value} 
                          value={type.value}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <Select.ItemText>{type.label}</Select.ItemText>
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
              <Label htmlFor="status" className="text-sm font-medium text-gray-700">
                Status *
              </Label>
              <Select.Root
                value={formData.status}
                onValueChange={(value) => handleInputChange('status', value as EmployeeFormData['status'])}
              >
                <Select.Trigger id="status" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {employmentStatuses.map((status) => (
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
          </div>
        </div>

        {/* Compensation */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Compensation</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="base_salary" className="text-sm font-medium text-gray-700">
                Base Salary *
              </Label>
              <Input
                id="base_salary"
                type="number"
                step="0.01"
                min="0"
                value={formData.base_salary}
                onChange={(e) => handleInputChange('base_salary', parseFloat(e.target.value) || 0)}
                className={errors.base_salary ? 'border-red-500' : ''}
                aria-invalid={!!errors.base_salary}
                aria-describedby={errors.base_salary ? 'base_salary-error' : undefined}
                aria-required={true}
                placeholder="3000.00"
              />
              {errors.base_salary && (
                <p id="base_salary-error" className="text-red-500 text-sm mt-1" role="alert">{errors.base_salary}</p>
              )}
            </div>

            <div>
              <Label htmlFor="currency" className="text-sm font-medium text-gray-700">
                Currency *
              </Label>
              <Select.Root
                value={formData.currency}
                onValueChange={(value) => handleInputChange('currency', value as EmployeeFormData['currency'])}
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

            <div>
              <Label htmlFor="pay_frequency" className="text-sm font-medium text-gray-700">
                Pay Frequency *
              </Label>
              <Select.Root
                value={formData.pay_frequency}
                onValueChange={(value) => handleInputChange('pay_frequency', value as EmployeeFormData['pay_frequency'])}
              >
                <Select.Trigger id="pay_frequency" aria-required={true} className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md bg-white text-sm flex items-center justify-between">
                  <Select.Value />
                  <ChevronDown className="h-4 w-4" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-300 rounded-md shadow-lg z-50">
                    <Select.Viewport className="p-1">
                      {payFrequencies.map((freq) => (
                        <Select.Item 
                          key={freq.value} 
                          value={freq.value}
                          className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 rounded"
                        >
                          <Select.ItemText>{freq.label}</Select.ItemText>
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

          {/* Compensation Summary */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <Calculator className="h-5 w-5 text-gray-600" />
              <h4 className="font-medium text-gray-900">Compensation Summary</h4>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Base Salary:</span>
                <div className="font-mono font-bold">{formData.currency} {compensation.baseSalary.toFixed(2)}</div>
              </div>
              <div>
                <span className="text-gray-600">Allowances:</span>
                <div className="font-mono font-bold text-green-600">+{formData.currency} {compensation.totalAllowances.toFixed(2)}</div>
              </div>
              <div>
                <span className="text-gray-600">Deductions:</span>
                <div className="font-mono font-bold text-red-600">-{formData.currency} {compensation.totalDeductions.toFixed(2)}</div>
              </div>
              <div>
                <span className="text-gray-600">Net Salary:</span>
                <div className="font-mono font-bold text-blue-600">{formData.currency} {compensation.netSalary.toFixed(2)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Additional Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Additional Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="tax_id" className="text-sm font-medium text-gray-700">
                Tax ID / Personal Number
              </Label>
              <Input
                id="tax_id"
                type="text"
                value={formData.tax_id}
                onChange={(e) => handleInputChange('tax_id', e.target.value)}
                className={errors.tax_id ? 'border-red-500' : ''}
                placeholder="01001234567"
                aria-invalid={!!errors.tax_id}
                aria-describedby={errors.tax_id ? 'tax_id-error' : undefined}
              />
              {errors.tax_id && (
                <p id="tax_id-error" className="text-red-500 text-sm mt-1" role="alert">{errors.tax_id}</p>
              )}
            </div>

            <div>
              <Label htmlFor="bank_account" className="text-sm font-medium text-gray-700">
                Bank Account
              </Label>
              <Input
                id="bank_account"
                type="text"
                value={formData.bank_account}
                onChange={(e) => handleInputChange('bank_account', e.target.value)}
                placeholder="GE12TB1234567890123456"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="emergency_contact" className="text-sm font-medium text-gray-700">
                Emergency Contact
              </Label>
              <Input
                id="emergency_contact"
                type="text"
                value={formData.emergency_contact}
                onChange={(e) => handleInputChange('emergency_contact', e.target.value)}
                placeholder="Jane Doe (Spouse)"
              />
            </div>

            <div>
              <Label htmlFor="emergency_phone" className="text-sm font-medium text-gray-700">
                Emergency Phone
              </Label>
              <Input
                id="emergency_phone"
                type="tel"
                value={formData.emergency_phone}
                onChange={(e) => handleInputChange('emergency_phone', e.target.value)}
                placeholder="+995 555 987 654"
              />
            </div>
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
            placeholder="Additional notes about the employee"
          />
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
            disabled={isLoading || isSubmitting}
          >
            {isLoading || isSubmitting ? 'Saving...' : employee ? 'Update Employee' : 'Add Employee'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default EmployeeForm