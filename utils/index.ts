/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["type-safety", "comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merges class names using clsx and tailwind-merge for optimal Tailwind CSS class combining
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formats a number as currency with proper accounting formatting
 */
export function formatCurrency(
  amount: number,
  currency: string = 'GEL',
  locale: string = 'ka-GE'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch (error) {
    console.error('Error formatting currency:', error)
    return `${currency} ${amount.toFixed(2)}`
  }
}

/**
 * Formats a number for accounting display with proper decimal places
 */
export function formatAccountingNumber(amount: number): string {
  return amount.toFixed(2)
}

/**
 * Validates that debits equal credits in a journal entry
 */
export function validateJournalEntryBalance(
  lines: Array<{ debit_amount: number; credit_amount: number }>
): { isValid: boolean; difference: number } {
  const totalDebits = lines.reduce((sum, line) => sum + line.debit_amount, 0)
  const totalCredits = lines.reduce((sum, line) => sum + line.credit_amount, 0)
  const difference = totalDebits - totalCredits
  
  return {
    isValid: Math.abs(difference) < 0.01, // Allow for minor floating point differences
    difference: Math.round(difference * 100) / 100, // Round to 2 decimal places
  }
}

/**
 * Converts a date string to a localized date format
 */
export function formatDate(
  date: string | Date,
  locale: string = 'ka-GE',
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }
): string {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date
    return dateObj.toLocaleDateString(locale, options)
  } catch (error) {
    console.error('Error formatting date:', error)
    return typeof date === 'string' ? date : date.toISOString().split('T')[0] || ''
  }
}

/**
 * Formats a date for API submission (YYYY-MM-DD format)
 */
export function formatDateForAPI(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj.toISOString().split('T')[0] || ''
}

/**
 * Generates a unique entry number for journal entries
 */
export function generateEntryNumber(
  prefix: string = 'JE',
  sequence: number,
  year?: number
): string {
  const currentYear = year || new Date().getFullYear()
  const paddedSequence = sequence.toString().padStart(6, '0')
  return `${prefix}-${currentYear}-${paddedSequence}`
}

/**
 * Validates account code format
 */
export function validateAccountCode(code: string): boolean {
  // Account codes should be 1-20 characters, alphanumeric with optional dashes
  const accountCodeRegex = /^[A-Za-z0-9-]{1,20}$/
  return accountCodeRegex.test(code)
}

/**
 * Debounces a function call
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

/**
 * Creates a safe async wrapper that handles errors gracefully
 */
export async function safeAsync<T>(
  operation: () => Promise<T>
): Promise<{ data: T | null; error: string | null }> {
  try {
    const data = await operation()
    return { data, error: null }
  } catch (err) {
    const error = err instanceof Error ? err.message : 'An unexpected error occurred'
    console.error('Safe async operation failed:', err)
    return { data: null, error }
  }
}

/**
 * Calculates depreciation amount using straight-line method
 */
export function calculateStraightLineDepreciation(
  cost: number,
  salvageValue: number,
  usefulLifeYears: number
): number {
  if (usefulLifeYears <= 0) return 0
  return (cost - salvageValue) / usefulLifeYears
}

/**
 * Calculates age in years from a given date
 */
export function calculateAgeInYears(fromDate: Date | string): number {
  const from = typeof fromDate === 'string' ? new Date(fromDate) : fromDate
  const now = new Date()
  const diffTime = Math.abs(now.getTime() - from.getTime())
  const diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25)
  return Math.floor(diffYears)
}

/**
 * Deep clones an object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj
  if (obj instanceof Date) return new Date(obj.getTime()) as unknown as T
  if (obj instanceof Array) return obj.map(item => deepClone(item)) as unknown as T
  if (typeof obj === 'object') {
    const clonedObj = {} as { [key: string]: any }
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        clonedObj[key] = deepClone(obj[key])
      }
    }
    return clonedObj as T
  }
  return obj
}

/**
 * Truncates text to a specified length with ellipsis
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength - 3) + '...'
}

/**
 * Capitalizes the first letter of each word
 */
export function capitalizeWords(text: string): string {
  return text.replace(/\w\S*/g, (txt) => 
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  )
}