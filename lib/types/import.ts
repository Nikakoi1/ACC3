/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting
 * @principles: [data-reliability, clarity-over-complexity]
 * @standards: [comprehensive-validation, secure-import]
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';
import { AccountType, ACCOUNT_TYPES } from './account';

// =====================================
// FILE TYPE VALIDATION
// =====================================

export const SUPPORTED_FILE_TYPES = {
  'text/csv': '.csv',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
} as const;

// =====================================
// ACCOUNT IMPORT TYPES
// =====================================

export type NormalBalance = 'debit' | 'credit';

// Import row data as it comes from Excel/CSV
export interface AccountImportRow {
  code: string;
  name: string;
  name_ka?: string;
  description?: string;
  description_ka?: string;
  account_type: string;
  parent_code?: string;
  normal_balance?: string;
  balance_sheet_category?: string;
  tax_category?: string;
  is_active?: string | boolean;
  currency?: string;
}

// Processed account data for database insertion
export interface ProcessedAccountData {
  code: string;
  name: string;
  name_ka?: string;
  description?: string;
  description_ka?: string;
  account_type: AccountType;
  parent_id?: string;
  normal_balance: NormalBalance;
  balance_sheet_category?: string;
  tax_category?: string;
  is_active: boolean;
  currency?: string;
  organization_id: string;
}

// Import validation result
export interface ImportValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  errors: ImportValidationError[];
  hierarchyErrors: ImportHierarchyError[];
  duplicateErrors: ImportDuplicateError[];
  warnings: string[];
}

export interface ImportValidationError {
  row: number;
  field: string;
  message: string;
  value?: any;
}

export interface ImportHierarchyError {
  code: string;
  parentCode: string;
  message: string;
  rowNumbers: number[];
}

export interface ImportDuplicateError {
  code: string;
  message: string;
  rowNumbers: number[];
}

// Import error details
export interface ImportError {
  row: number;
  field?: string;
  code: string;
  message: string;
  value?: any;
}

// Import warning details
export interface ImportWarning {
  row: number;
  field?: string;
  message: string;
  value?: any;
}

// File import result
export interface FileImportResult {
  success: boolean;
  data?: AccountImportRow[];
  error?: string;
  fileName: string;
  rowCount?: number;
}

// Import preview data
export interface ImportPreviewData {
  headers: string[];
  rows: any[][];
  detectedFormat: 'csv' | 'excel';
  encoding?: string;
}

// Import configuration
export interface ImportConfig {
  organizationId: string;
  hasHeaders: boolean;
  delimiter?: string; // For CSV files
  skipEmptyRows: boolean;
  updateExisting: boolean;
  validateHierarchy: boolean;
  createParents: boolean; // Auto-create missing parent accounts
}

export const importConfigSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  hasHeaders: z.boolean().default(true),
  delimiter: z.string().optional(),
  skipEmptyRows: z.boolean().default(true),
  updateExisting: z.boolean().default(false),
  validateHierarchy: z.boolean().default(true),
  createParents: z.boolean().default(false),
});

// Import execution result
export interface ImportExecutionResult {
  success: boolean;
  message: string;
  summary: {
    totalProcessed: number;
    created: number;
    updated: number;
    skipped: number;
    errors: number;
  };
  createdAccounts: Array<{
    code: string;
    name: string;
    id: string;
  }>;
  errors: ImportValidationError[];
}

// Column mapping for flexible imports
export interface ColumnMapping {
  code: number | string;
  name: number | string;
  name_ka?: number | string;
  account_type: number | string;
  parent_code?: number | string;
  description?: number | string;
  is_active?: number | string;
}

export const columnMappingSchema = z.object({
  code: z.union([z.number(), z.string()]),
  name: z.union([z.number(), z.string()]),
  name_ka: z.union([z.number(), z.string()]).optional(),
  account_type: z.union([z.number(), z.string()]),
  parent_code: z.union([z.number(), z.string()]).optional(),
  description: z.union([z.number(), z.string()]).optional(),
  is_active: z.union([z.number(), z.string()]).optional(),
});

// Standard chart of accounts templates
export const CHART_TEMPLATES = {
  BASIC: 'basic',
  SMALL_BUSINESS: 'small-business',
  MANUFACTURING: 'manufacturing',
  RETAIL: 'retail',
  SERVICES: 'services',
  NON_PROFIT: 'non-profit',
} as const;

export type ChartTemplate = typeof CHART_TEMPLATES[keyof typeof CHART_TEMPLATES];

export interface ChartTemplateInfo {
  id: ChartTemplate;
  name: string;
  name_ka: string;
  description: string;
  description_ka: string;
  accountCount: number;
  categories: AccountType[];
}

// File processing utilities
export const FILE_PROCESSING_LIMITS = {
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  MAX_ROWS: 10000,
  MAX_COLUMNS: 20,
  TIMEOUT_MS: 30000, // 30 seconds
} as const;

export interface FileProcessingOptions {
  maxRows?: number;
  maxColumns?: number;
  timeout?: number;
  encoding?: string;
}

// =====================================
// VALIDATION SCHEMAS
// =====================================

// Import row validation schema
export const importAccountRowSchema = z.object({
  code: z.string()
    .min(1, 'Account code is required')
    .max(20, 'Account code must be 20 characters or less')
    .regex(/^[A-Z0-9-_]+$/, 'Account code must contain only uppercase letters, numbers, hyphens, and underscores'),
  
  name: z.string()
    .min(1, 'Account name is required')
    .max(255, 'Account name must be 255 characters or less'),
  
  name_ka: z.string()
    .max(255, 'Georgian name must be 255 characters or less')
    .optional()
    .transform(val => val === '' ? undefined : val),
  
  account_type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense'], {
    message: 'Account type must be one of: asset, liability, equity, revenue, expense'
  }),
  
  parent_code: z.string()
    .max(20, 'Parent code must be 20 characters or less')
    .optional()
    .transform(val => val === '' ? undefined : val),
  
  description: z.string()
    .max(500, 'Description must be 500 characters or less')
    .optional()
    .transform(val => val === '' ? undefined : val),
  
  is_active: z.union([
    z.boolean(),
    z.string().transform(val => {
      const lower = val.toLowerCase();
      if (lower === 'true' || lower === 'yes' || lower === '1') return true;
      if (lower === 'false' || lower === 'no' || lower === '0') return false;
      throw new Error('Invalid boolean value');
    })
  ]).default(true),
  
  // Row metadata for error reporting
  _rowNumber: z.number().optional(),
  _sourceFile: z.string().optional(),
});

export type ImportAccountRow = z.infer<typeof importAccountRowSchema>;

// Schema for validating the entire import
export const accountImportSchema = z.array(importAccountRowSchema).min(1, 'At least one account is required');

// =====================================
// EXPECTED CSV/EXCEL COLUMN HEADERS
// =====================================

export const EXPECTED_COLUMNS = [
  'code',
  'name', 
  'name_ka',
  'description',
  'description_ka',
  'account_type',
  'parent_code',
  'normal_balance',
  'balance_sheet_category',
  'tax_category',
  'is_active',
  'currency'
] as const;

export const REQUIRED_COLUMNS = [
  'code',
  'name',
  'account_type'
] as const;

// Column mapping for different possible header variations
export const COLUMN_MAPPINGS: Record<string, string> = {
  // Code variations
  'account_code': 'code',
  'accountcode': 'code',
  'account code': 'code',
  'code': 'code',
  
  // Name variations
  'account_name': 'name',
  'accountname': 'name',
  'account name': 'name',
  'name': 'name',
  'title': 'name',
  
  // Georgian name variations
  'name_georgian': 'name_ka',
  'georgian_name': 'name_ka',
  'name_ka': 'name_ka',
  'ქართული სახელი': 'name_ka',
  
  // Account type variations
  'type': 'account_type',
  'account_type': 'account_type',
  'accounttype': 'account_type',
  'category': 'account_type',
  
  // Parent code variations
  'parent': 'parent_code',
  'parent_code': 'parent_code',
  'parentcode': 'parent_code',
  'parent account': 'parent_code',
  'parent_account': 'parent_code',
  
  // Normal balance variations
  'balance': 'normal_balance',
  'normal_balance': 'normal_balance',
  'normalbalance': 'normal_balance',
  'debit_credit': 'normal_balance',
  
  // Active status variations
  'active': 'is_active',
  'is_active': 'is_active',
  'isactive': 'is_active',
  'status': 'is_active',
  'enabled': 'is_active',
  
  // Currency variations
  'currency': 'currency',
  'curr': 'currency',
  'currency_code': 'currency',
  'account_currency': 'currency',
  'ვალუტა': 'currency',
};

// =====================================
// HELPER FUNCTIONS
// =====================================

/**
 * Normalize column headers by converting to lowercase and handling common variations
 */
export function normalizeColumnHeader(header: string): string {
  const normalized = header.toLowerCase().trim().replace(/\s+/g, '_');
  return COLUMN_MAPPINGS[normalized] || normalized;
}

/**
 * Validate account code uniqueness
 */
export function validateAccountCode(code: string, existingCodes: string[]): string[] {
  const errors: string[] = [];
  
  if (existingCodes.includes(code)) {
    errors.push('Account code already exists');
  }
  
  return errors;
}

/**
 * Validate account hierarchy relationships
 */
export function validateAccountHierarchy(
  accounts: ImportAccountRow[]
): ImportHierarchyError[] {
  const errors: ImportHierarchyError[] = [];
  const accountCodes = new Set(accounts.map(acc => acc.code));
  const rowMap = new Map<string, number[]>();
  
  // Map codes to row numbers
  accounts.forEach((account, index) => {
    const existing = rowMap.get(account.code) || [];
    rowMap.set(account.code, [...existing, index + 1]);
  });
  
  accounts.forEach((account, index) => {
    if (account.parent_code && !accountCodes.has(account.parent_code)) {
      errors.push({
        code: account.code,
        parentCode: account.parent_code,
        message: `Parent account '${account.parent_code}' not found in import`,
        rowNumbers: [index + 1],
      });
    }
  });
  
  return errors;
}

/**
 * Find duplicate account codes in import
 */
export function findDuplicateAccounts(
  accounts: ImportAccountRow[]
): ImportDuplicateError[] {
  const duplicates: ImportDuplicateError[] = [];
  const codeMap = new Map<string, number[]>();
  
  accounts.forEach((account, index) => {
    const existing = codeMap.get(account.code) || [];
    codeMap.set(account.code, [...existing, index + 1]);
  });
  
  codeMap.forEach((rowNumbers, code) => {
    if (rowNumbers.length > 1) {
      duplicates.push({
        code,
        message: `Duplicate account code found`,
        rowNumbers,
      });
    }
  });
  
  return duplicates;
}

// =====================================
// SAMPLE DATA STRUCTURE
// =====================================

export const SAMPLE_IMPORT_DATA = `code,name,name_ka,account_type,parent_code,normal_balance,currency,description
1000,Assets,აქტივები,asset,,debit,GEL,All company assets
1100,Current Assets,მიმდინარე აქტივები,asset,1000,debit,GEL,Assets that can be converted to cash within one year
1110,Cash and Cash Equivalents,ნაღდი ფული და მისი ეკვივალენტები,asset,1100,debit,GEL,Cash on hand and in banks
1111,Petty Cash,მცირე ნაღდი ფული,asset,1110,debit,GEL,Small amounts of cash kept on premises
1112,Bank Account - Main,მთავარი საბანკო ანგარიში,asset,1110,debit,GEL,Primary business bank account
1113,USD Bank Account,USD საბანკო ანგარიში,asset,1110,debit,USD,US Dollar bank account
1114,EUR Bank Account,EUR საბანკო ანგარიში,asset,1110,debit,EUR,Euro bank account
1200,Accounts Receivable,დებიტორული დავალიანება,asset,1100,debit,GEL,Money owed by customers
1300,Inventory,მარაგები,asset,1100,debit,GEL,Goods held for sale
1500,Fixed Assets,ძირითადი საშუალებები,asset,1000,debit,GEL,Long-term assets
1510,Equipment,აღჭურვილობა,asset,1500,debit,GEL,Business equipment
2000,Liabilities,ვალდებულებები,liability,,credit,GEL,All company liabilities
2100,Current Liabilities,მიმდინარე ვალდებულებები,liability,2000,credit,GEL,Debts due within one year
2110,Accounts Payable,კრედიტორული დავალიანება,liability,2100,credit,GEL,Money owed to suppliers
3000,Equity,კაპიტალი,equity,,credit,GEL,Owner's equity in the business
3100,Share Capital,წილობრივი კაპიტალი,equity,3000,credit,GEL,Capital invested by owners
4000,Revenue,შემოსავალი,revenue,,credit,GEL,Income from business operations
4100,Sales Revenue,გაყიდვების შემოსავალი,revenue,4000,credit,GEL,Income from sales
5000,Expenses,ხარჯები,expense,,debit,GEL,Costs of doing business
5100,Operating Expenses,ოპერაციული ხარჯები,expense,5000,debit,GEL,Day-to-day business expenses
5110,Salaries and Wages,ხელფასები,expense,5100,debit,GEL,Employee compensation`;