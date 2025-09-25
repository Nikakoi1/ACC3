/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting
 * @principles: ["data-reliability", "clarity-over-complexity"]
 * @standards: ["double-entry-validation", "audit-trails"]
 * @last-updated: 2025-09-21
 */

import type { 
  AccountType, 
  JournalEntryStatus, 
  SalaryStatus, 
  DepreciationMethod, 
  UserRole, 
  Language 
} from '@/types'

// Account Types for Chart of Accounts
export const ACCOUNT_TYPES: Record<AccountType, { label: string; label_ka: string }> = {
  asset: { label: 'Asset', label_ka: 'აქტივი' },
  liability: { label: 'Liability', label_ka: 'ვალდებულება' },
  equity: { label: 'Equity', label_ka: 'კაპიტალი' },
  revenue: { label: 'Revenue', label_ka: 'შემოსავალი' },
  expense: { label: 'Expense', label_ka: 'ხარჯი' },
}

// Journal Entry Statuses
export const JOURNAL_ENTRY_STATUSES: Record<JournalEntryStatus, { label: string; label_ka: string }> = {
  draft: { label: 'Draft', label_ka: 'დრაფტი' },
  posted: { label: 'Posted', label_ka: 'გამოქვეყნებული' },
  reversed: { label: 'Reversed', label_ka: 'გაუქმებული' },
}

// Salary Record Statuses
export const SALARY_STATUSES: Record<SalaryStatus, { label: string; label_ka: string }> = {
  draft: { label: 'Draft', label_ka: 'დრაფტი' },
  calculated: { label: 'Calculated', label_ka: 'გამოთვლილი' },
  paid: { label: 'Paid', label_ka: 'გადახდილი' },
}

// Depreciation Methods
export const DEPRECIATION_METHODS: Record<DepreciationMethod, { label: string; label_ka: string }> = {
  straight_line: { label: 'Straight Line', label_ka: 'წრფივი' },
  declining_balance: { label: 'Declining Balance', label_ka: 'კლებადი ბალანსი' },
  sum_of_years: { label: 'Sum of Years Digits', label_ka: 'წლების ციფრების ჯამი' },
}

// User Roles
export const USER_ROLES: Record<UserRole, { label: string; label_ka: string }> = {
  admin: { label: 'Administrator', label_ka: 'ადმინისტრატორი' },
  accountant: { label: 'Accountant', label_ka: 'ბუღალტერი' },
  viewer: { label: 'Viewer', label_ka: 'მნახველი' },
}

// Supported Languages
export const LANGUAGES: Record<Language, { label: string; label_ka: string; flag: string }> = {
  en: { label: 'English', label_ka: 'ინგლისური', flag: '🇺🇸' },
  ka: { label: 'Georgian', label_ka: 'ქართული', flag: '🇬🇪' },
}

// Currency Codes
export const CURRENCY_CODES = [
  { code: 'GEL', name: 'Georgian Lari', name_ka: 'ქართული ლარი', symbol: '₾' },
  { code: 'USD', name: 'US Dollar', name_ka: 'აშშ დოლარი', symbol: '$' },
  { code: 'EUR', name: 'Euro', name_ka: 'ევრო', symbol: '€' },
  { code: 'GBP', name: 'British Pound', name_ka: 'ინგლისური ფუნტი', symbol: '£' },
] as const

// Default Account Structure
export const DEFAULT_ACCOUNTS = [
  // Assets
  { code: '1000', name: 'Current Assets', name_ka: 'მიმდინარე აქტივები', type: 'asset' as const },
  { code: '1100', name: 'Cash and Cash Equivalents', name_ka: 'ნაღდი ფული და მისი ეკვივალენტები', type: 'asset' as const, parent_code: '1000' },
  { code: '1110', name: 'Cash in Bank', name_ka: 'ნაღდი ფული ბანკში', type: 'asset' as const, parent_code: '1100' },
  { code: '1120', name: 'Petty Cash', name_ka: 'მცირე კასა', type: 'asset' as const, parent_code: '1100' },
  { code: '1200', name: 'Accounts Receivable', name_ka: 'დებიტორული დავალიანება', type: 'asset' as const, parent_code: '1000' },
  { code: '1300', name: 'Inventory', name_ka: 'მარაგები', type: 'asset' as const, parent_code: '1000' },
  
  { code: '1500', name: 'Non-Current Assets', name_ka: 'არამიმდინარე აქტივები', type: 'asset' as const },
  { code: '1510', name: 'Property, Plant & Equipment', name_ka: 'ძირითადი საშუალებები', type: 'asset' as const, parent_code: '1500' },
  
  // Liabilities
  { code: '2000', name: 'Current Liabilities', name_ka: 'მიმდინარე ვალდებულებები', type: 'liability' as const },
  { code: '2100', name: 'Accounts Payable', name_ka: 'კრედიტორული დავალიანება', type: 'liability' as const, parent_code: '2000' },
  { code: '2200', name: 'Accrued Expenses', name_ka: 'დარიცხული ხარჯები', type: 'liability' as const, parent_code: '2000' },
  
  { code: '2500', name: 'Non-Current Liabilities', name_ka: 'არამიმდინარე ვალდებულებები', type: 'liability' as const },
  { code: '2510', name: 'Long-term Debt', name_ka: 'გრძელვადიანი ვალი', type: 'liability' as const, parent_code: '2500' },
  
  // Equity
  { code: '3000', name: 'Equity', name_ka: 'კაპიტალი', type: 'equity' as const },
  { code: '3100', name: 'Share Capital', name_ka: 'წილობრივი კაპიტალი', type: 'equity' as const, parent_code: '3000' },
  { code: '3200', name: 'Retained Earnings', name_ka: 'დაგროვებული მოგება', type: 'equity' as const, parent_code: '3000' },
  
  // Revenue
  { code: '4000', name: 'Revenue', name_ka: 'შემოსავალი', type: 'revenue' as const },
  { code: '4100', name: 'Sales Revenue', name_ka: 'გაყიდვების შემოსავალი', type: 'revenue' as const, parent_code: '4000' },
  { code: '4200', name: 'Other Revenue', name_ka: 'სხვა შემოსავალი', type: 'revenue' as const, parent_code: '4000' },
  
  // Expenses
  { code: '5000', name: 'Operating Expenses', name_ka: 'ოპერაციული ხარჯები', type: 'expense' as const },
  { code: '5100', name: 'Cost of Goods Sold', name_ka: 'გაყიდული პროდუქციის თვითღირებულება', type: 'expense' as const, parent_code: '5000' },
  { code: '5200', name: 'Salaries and Wages', name_ka: 'ხელფასები', type: 'expense' as const, parent_code: '5000' },
  { code: '5300', name: 'Office Expenses', name_ka: 'ოფისის ხარჯები', type: 'expense' as const, parent_code: '5000' },
  { code: '5400', name: 'Depreciation Expense', name_ka: 'ამორტიზაციის ხარჯი', type: 'expense' as const, parent_code: '5000' },
] as const

// Form Validation Constants
export const VALIDATION_RULES = {
  ACCOUNT_CODE: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 20,
    PATTERN: /^[A-Za-z0-9-]+$/,
  },
  ACCOUNT_NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 255,
  },
  EMPLOYEE_CODE: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 20,
    PATTERN: /^[A-Za-z0-9-]+$/,
  },
  ASSET_CODE: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 20,
    PATTERN: /^[A-Za-z0-9-]+$/,
  },
  DESCRIPTION: {
    MAX_LENGTH: 500,
  },
  DECIMAL_PLACES: 2,
} as const

// UI Constants
export const UI_CONSTANTS = {
  ITEMS_PER_PAGE: 25,
  DEBOUNCE_DELAY: 300,
  TOAST_DURATION: 5000,
  ANIMATION_DURATION: 200,
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  SUPPORTED_FILE_TYPES: ['image/jpeg', 'image/png', 'application/pdf'],
} as const

// API Constants
export const API_CONSTANTS = {
  TIMEOUT: 30000, // 30 seconds
  RETRY_ATTEMPTS: 3,
  CACHE_TIME: 5 * 60 * 1000, // 5 minutes
  STALE_TIME: 2 * 60 * 1000, // 2 minutes
} as const

// Date Formats
export const DATE_FORMATS = {
  API: 'YYYY-MM-DD',
  DISPLAY: 'DD/MM/YYYY',
  DISPLAY_KA: 'DD.MM.YYYY',
  FULL: 'DD MMMM YYYY',
  FULL_KA: 'DD MMMM YYYY',
} as const

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK: 'Network error. Please check your connection.',
  NETWORK_KA: 'ქსელის შეცდომა. გთხოვთ შეამოწმოთ კავშირი.',
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  UNAUTHORIZED_KA: 'თქვენ არ გაქვთ ამ მოქმედების შესრულების უფლება.',
  VALIDATION: 'Please check the form data and try again.',
  VALIDATION_KA: 'გთხოვთ შეამოწმოთ ფორმის მონაცემები და სცადოთ ხელახლა.',
  GENERAL: 'An unexpected error occurred. Please try again.',
  GENERAL_KA: 'მოულოდნელი შეცდომა. გთხოვთ სცადოთ ხელახლა.',
} as const