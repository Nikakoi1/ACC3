/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Double-Entry Integrity, Data Reliability, Clarity Over Complexity
 * @standards: Hierarchical chart of accounts, Accounting principles compliance
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Account type definitions following accounting principles
export const ACCOUNT_TYPES = {
  ASSET: 'asset',
  LIABILITY: 'liability', 
  EQUITY: 'equity',
  REVENUE: 'revenue',
  EXPENSE: 'expense'
} as const;

// Normal balance for each account type (double-entry accounting)
export const NORMAL_BALANCES = {
  [ACCOUNT_TYPES.ASSET]: 'debit',
  [ACCOUNT_TYPES.LIABILITY]: 'credit',
  [ACCOUNT_TYPES.EQUITY]: 'credit',
  [ACCOUNT_TYPES.REVENUE]: 'credit',
  [ACCOUNT_TYPES.EXPENSE]: 'debit'
} as const;

// Balance sheet categories
export const BALANCE_SHEET_CATEGORIES = {
  CURRENT_ASSETS: 'current_assets',
  NON_CURRENT_ASSETS: 'non_current_assets', 
  CURRENT_LIABILITIES: 'current_liabilities',
  NON_CURRENT_LIABILITIES: 'non_current_liabilities',
  EQUITY: 'equity'
} as const;

// Income statement categories
export const INCOME_STATEMENT_CATEGORIES = {
  OPERATING_REVENUE: 'operating_revenue',
  NON_OPERATING_REVENUE: 'non_operating_revenue',
  COST_OF_GOODS_SOLD: 'cost_of_goods_sold',
  OPERATING_EXPENSES: 'operating_expenses',
  NON_OPERATING_EXPENSES: 'non_operating_expenses'
} as const;

// Tax categories for reporting
export const TAX_CATEGORIES = {
  TAXABLE: 'taxable',
  NON_TAXABLE: 'non_taxable',
  TAX_DEDUCTIBLE: 'tax_deductible'
} as const;

// Zod schema for account validation
export const accountSchema = z.object({
  id: z.string().uuid('Invalid account ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  code: z.string()
    .min(1, 'Account code is required')
    .max(20, 'Account code too long')
    .regex(/^[A-Z0-9\-\.]+$/, 'Account code must contain only uppercase letters, numbers, hyphens, and dots'),
  name: z.string()
    .min(1, 'Account name is required')
    .max(255, 'Account name too long'),
  name_ka: z.string()
    .max(255, 'Georgian account name too long')
    .optional(),
  description: z.string()
    .max(1000, 'Account description too long')
    .optional(),
  account_type: z.enum([
    ACCOUNT_TYPES.ASSET,
    ACCOUNT_TYPES.LIABILITY,
    ACCOUNT_TYPES.EQUITY,
    ACCOUNT_TYPES.REVENUE,
    ACCOUNT_TYPES.EXPENSE
  ]),
  parent_id: z.string().uuid().optional(),
  normal_balance: z.enum(['debit', 'credit']),
  balance_sheet_category: z.enum([
    BALANCE_SHEET_CATEGORIES.CURRENT_ASSETS,
    BALANCE_SHEET_CATEGORIES.NON_CURRENT_ASSETS,
    BALANCE_SHEET_CATEGORIES.CURRENT_LIABILITIES,
    BALANCE_SHEET_CATEGORIES.NON_CURRENT_LIABILITIES,
    BALANCE_SHEET_CATEGORIES.EQUITY
  ]).optional(),
  income_statement_category: z.enum([
    INCOME_STATEMENT_CATEGORIES.OPERATING_REVENUE,
    INCOME_STATEMENT_CATEGORIES.NON_OPERATING_REVENUE,
    INCOME_STATEMENT_CATEGORIES.COST_OF_GOODS_SOLD,
    INCOME_STATEMENT_CATEGORIES.OPERATING_EXPENSES,
    INCOME_STATEMENT_CATEGORIES.NON_OPERATING_EXPENSES
  ]).optional(),
  tax_category: z.enum([
    TAX_CATEGORIES.TAXABLE,
    TAX_CATEGORIES.NON_TAXABLE,
    TAX_CATEGORIES.TAX_DEDUCTIBLE
  ]).default(TAX_CATEGORIES.TAXABLE),
  is_active: z.boolean().default(true),
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  
  // Hierarchical properties
  level: z.number().int().min(0).max(10).default(0),
  sort_order: z.number().int().min(0).default(0),
  
  // Balance tracking
  current_balance: z.number().default(0),
  current_balance_date: z.date().optional(),
  
  // Account restrictions
  allow_manual_entries: z.boolean().default(true),
  require_reconciliation: z.boolean().default(false),
  
  // Multi-currency support
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters')
    .default('GEL')
});

// Create account input schema
export const createAccountSchema = accountSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  current_balance: true,
  current_balance_date: true,
  level: true
}).extend({
  // Auto-set normal balance based on account type
}).transform((data) => ({
  ...data,
  normal_balance: data.normal_balance || NORMAL_BALANCES[data.account_type]
})).refine(
  (data) => {
    // Validate that normal balance matches account type
    return data.normal_balance === NORMAL_BALANCES[data.account_type];
  },
  {
    message: 'Normal balance must match account type',
    path: ['normal_balance']
  }
);

// Update account input schema
export const updateAccountSchema = accountSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  current_balance: true,
  current_balance_date: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// Account with hierarchy information
export const accountWithHierarchySchema: z.ZodType<{
  id: string;
  organization_id: string;
  code: string;
  name: string;
  name_ka?: string | undefined;
  description?: string | undefined;
  account_type: AccountType;
  parent_id?: string | undefined;
  normal_balance: NormalBalance;
  balance_sheet_category?: BalanceSheetCategory | undefined;
  income_statement_category?: IncomeStatementCategory | undefined;
  tax_category: TaxCategory;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  level: number;
  sort_order: number;
  current_balance: number;
  current_balance_date?: Date | undefined;
  allow_manual_entries: boolean;
  require_reconciliation: boolean;
  currency?: string | undefined;
  parent_name?: string | undefined;
  children: AccountWithHierarchy[];
  full_path: string;
  has_children: boolean;
}> = accountSchema.extend({
  parent_name: z.string().optional(),
  children: z.array(z.lazy(() => accountWithHierarchySchema)).default([]),
  full_path: z.string(),
  has_children: z.boolean().default(false)
});

// Account balance schema
export const accountBalanceSchema = z.object({
  account_id: z.string().uuid(),
  account_code: z.string(),
  account_name: z.string(),
  account_type: z.enum([
    ACCOUNT_TYPES.ASSET,
    ACCOUNT_TYPES.LIABILITY,
    ACCOUNT_TYPES.EQUITY,
    ACCOUNT_TYPES.REVENUE,
    ACCOUNT_TYPES.EXPENSE
  ]),
  debit_balance: z.number().default(0),
  credit_balance: z.number().default(0),
  net_balance: z.number().default(0),
  balance_date: z.date(),
  organization_id: z.string().uuid()
});

// Type definitions derived from Zod schemas
export type Account = z.infer<typeof accountSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type AccountWithHierarchy = z.infer<typeof accountWithHierarchySchema>;
export type AccountBalance = z.infer<typeof accountBalanceSchema>;

// Account types
export type AccountType = typeof ACCOUNT_TYPES[keyof typeof ACCOUNT_TYPES];
export type NormalBalance = 'debit' | 'credit';
export type BalanceSheetCategory = typeof BALANCE_SHEET_CATEGORIES[keyof typeof BALANCE_SHEET_CATEGORIES];
export type IncomeStatementCategory = typeof INCOME_STATEMENT_CATEGORIES[keyof typeof INCOME_STATEMENT_CATEGORIES];
export type TaxCategory = typeof TAX_CATEGORIES[keyof typeof TAX_CATEGORIES];

// Helper functions for account management
export const getNormalBalance = (accountType: AccountType): NormalBalance => {
  return NORMAL_BALANCES[accountType];
};

export const isAssetAccount = (account: Account): boolean => {
  return account.account_type === ACCOUNT_TYPES.ASSET;
};

export const isLiabilityAccount = (account: Account): boolean => {
  return account.account_type === ACCOUNT_TYPES.LIABILITY;
};

export const isEquityAccount = (account: Account): boolean => {
  return account.account_type === ACCOUNT_TYPES.EQUITY;
};

export const isRevenueAccount = (account: Account): boolean => {
  return account.account_type === ACCOUNT_TYPES.REVENUE;
};

export const isExpenseAccount = (account: Account): boolean => {
  return account.account_type === ACCOUNT_TYPES.EXPENSE;
};

export const isBalanceSheetAccount = (account: Account): boolean => {
  const balanceSheetTypes: AccountType[] = [ACCOUNT_TYPES.ASSET, ACCOUNT_TYPES.LIABILITY, ACCOUNT_TYPES.EQUITY];
  return balanceSheetTypes.includes(account.account_type);
};

export const isIncomeStatementAccount = (account: Account): boolean => {
  const incomeStatementTypes: AccountType[] = [ACCOUNT_TYPES.REVENUE, ACCOUNT_TYPES.EXPENSE];
  return incomeStatementTypes.includes(account.account_type);
};

export const calculateNetBalance = (debitBalance: number, creditBalance: number, normalBalance: NormalBalance): number => {
  if (normalBalance === 'debit') {
    return debitBalance - creditBalance;
  } else {
    return creditBalance - debitBalance;
  }
};

export const formatAccountCode = (code: string): string => {
  return code.toUpperCase().trim();
};

export const generateAccountPath = (account: Account, parentPath?: string): string => {
  if (parentPath) {
    return `${parentPath} > ${account.name}`;
  }
  return account.name;
};

export const validateAccountHierarchy = (account: Account, parentAccount?: Account): boolean => {
  if (!parentAccount) return true;
  
  // Child account must be same type as parent
  if (account.account_type !== parentAccount.account_type) {
    return false;
  }
  
  // Prevent circular references (simplified check)
  if (account.id === parentAccount.id) {
    return false;
  }
  
  return true;
};

export const sortAccountsByCode = (accounts: Account[]): Account[] => {
  return accounts.sort((a, b) => a.code.localeCompare(b.code));
};

export const sortAccountsByName = (accounts: Account[]): Account[] => {
  return accounts.sort((a, b) => a.name.localeCompare(b.name));
};

export const filterActiveAccounts = (accounts: Account[]): Account[] => {
  return accounts.filter(account => account.is_active);
};

export const filterAccountsByType = (accounts: Account[], accountType: AccountType): Account[] => {
  return accounts.filter(account => account.account_type === accountType);
};

// Validation helper functions
export const validateAccount = (data: unknown): Account => {
  return accountSchema.parse(data);
};

export const validateCreateAccount = (data: unknown): CreateAccountInput => {
  return createAccountSchema.parse(data);
};

export const validateUpdateAccount = (data: unknown): UpdateAccountInput => {
  return updateAccountSchema.parse(data);
};

// Default account configurations for common account types
export const DEFAULT_ACCOUNT_CONFIGS = {
  [ACCOUNT_TYPES.ASSET]: {
    balance_sheet_category: BALANCE_SHEET_CATEGORIES.CURRENT_ASSETS,
    tax_category: TAX_CATEGORIES.NON_TAXABLE,
    allow_manual_entries: true,
    require_reconciliation: false
  },
  [ACCOUNT_TYPES.LIABILITY]: {
    balance_sheet_category: BALANCE_SHEET_CATEGORIES.CURRENT_LIABILITIES,
    tax_category: TAX_CATEGORIES.NON_TAXABLE,
    allow_manual_entries: true,
    require_reconciliation: false
  },
  [ACCOUNT_TYPES.EQUITY]: {
    balance_sheet_category: BALANCE_SHEET_CATEGORIES.EQUITY,
    tax_category: TAX_CATEGORIES.NON_TAXABLE,
    allow_manual_entries: false,
    require_reconciliation: false
  },
  [ACCOUNT_TYPES.REVENUE]: {
    income_statement_category: INCOME_STATEMENT_CATEGORIES.OPERATING_REVENUE,
    tax_category: TAX_CATEGORIES.TAXABLE,
    allow_manual_entries: true,
    require_reconciliation: false
  },
  [ACCOUNT_TYPES.EXPENSE]: {
    income_statement_category: INCOME_STATEMENT_CATEGORIES.OPERATING_EXPENSES,
    tax_category: TAX_CATEGORIES.TAX_DEDUCTIBLE,
    allow_manual_entries: true,
    require_reconciliation: false
  }
} as const;