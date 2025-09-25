/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "clarity-over-complexity"]
 * @standards: ["type-safety", "documentation"]
 * @last-updated: 2025-09-21
 */

// Core accounting entity types
export interface Organization {
  id: string;
  name: string;
  name_ka?: string;
  tax_number?: string;
  address?: string;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  code: string;
  name: string;
  name_ka?: string;
  account_type: AccountType;
  parent_id?: string;
  organization_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  entry_number: string;
  description: string;
  description_ka?: string;
  entry_date: string;
  total_amount: number;
  status: JournalEntryStatus;
  organization_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  journal_entry_lines: JournalEntryLine[];
}

export interface JournalEntryLine {
  id: string;
  journal_entry_id: string;
  account_id: string;
  description?: string;
  description_ka?: string;
  debit_amount: number;
  credit_amount: number;
  line_order: number;
  created_at: string;
  updated_at: string;
  account?: Account;
}

export interface Employee {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  first_name_ka?: string;
  last_name_ka?: string;
  position: string;
  position_ka?: string;
  hire_date: string;
  termination_date?: string;
  organization_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SalaryRecord {
  id: string;
  employee_id: string;
  period_start: string;
  period_end: string;
  base_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  status: SalaryStatus;
  organization_id: string;
  created_at: string;
  updated_at: string;
  employee?: Employee;
}

export interface Asset {
  id: string;
  asset_code: string;
  name: string;
  name_ka?: string;
  category: string;
  category_ka?: string;
  purchase_date: string;
  purchase_cost: number;
  useful_life_years: number;
  salvage_value: number;
  depreciation_method: DepreciationMethod;
  organization_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DepreciationSchedule {
  id: string;
  asset_id: string;
  depreciation_date: string;
  depreciation_amount: number;
  accumulated_depreciation: number;
  book_value: number;
  organization_id: string;
  created_at: string;
  updated_at: string;
  asset?: Asset;
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  first_name_ka?: string;
  last_name_ka?: string;
  preferred_language: Language;
  created_at: string;
  updated_at: string;
}

export interface UserOrganization {
  id: string;
  user_id: string;
  organization_id: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
  user?: User;
  organization?: Organization;
}

export interface ReportingPeriod {
  id: string;
  name: string;
  name_ka?: string;
  start_date: string;
  end_date: string;
  is_closed: boolean;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

export interface Currency {
  id: string;
  code: string;
  name: string;
  name_ka?: string;
  symbol: string;
  exchange_rate?: number;
  is_base_currency: boolean;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

export interface Translation {
  id: string;
  term_key: string;
  context?: string;
  english_text: string;
  georgian_text?: string;
  organization_id: string;
  created_at: string;
  updated_at: string;
}

// Enum types for accounting entities
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export type JournalEntryStatus = 'draft' | 'posted' | 'reversed';

export type SalaryStatus = 'draft' | 'calculated' | 'paid';

export type DepreciationMethod = 'straight_line' | 'declining_balance' | 'sum_of_years';

export type UserRole = 'admin' | 'accountant' | 'viewer';

export type Language = 'en' | 'ka';

// Form and API types
export interface CreateAccountInput {
  code: string;
  name: string;
  name_ka?: string;
  account_type: AccountType;
  parent_id?: string;
  organization_id: string;
}

export interface CreateJournalEntryInput {
  description: string;
  description_ka?: string;
  entry_date: string;
  organization_id: string;
  lines: CreateJournalEntryLineInput[];
}

export interface CreateJournalEntryLineInput {
  account_id: string;
  description?: string;
  description_ka?: string;
  debit_amount: number;
  credit_amount: number;
  line_order: number;
}

export interface CreateEmployeeInput {
  employee_code: string;
  first_name: string;
  last_name: string;
  first_name_ka?: string;
  last_name_ka?: string;
  position: string;
  position_ka?: string;
  hire_date: string;
  organization_id: string;
}

export interface CreateSalaryRecordInput {
  employee_id: string;
  period_start: string;
  period_end: string;
  base_salary: number;
  allowances?: number;
  deductions?: number;
  organization_id: string;
}

export interface CreateAssetInput {
  asset_code: string;
  name: string;
  name_ka?: string;
  category: string;
  category_ka?: string;
  purchase_date: string;
  purchase_cost: number;
  useful_life_years: number;
  salvage_value?: number;
  depreciation_method: DepreciationMethod;
  organization_id: string;
}

// API response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  per_page: number;
  total_pages: number;
}

// Financial statement types
export interface TrialBalanceEntry {
  account_id: string;
  account_code: string;
  account_name: string;
  account_name_ka?: string;
  debit_balance: number;
  credit_balance: number;
}

export interface BalanceSheetItem {
  account_id: string;
  account_code: string;
  account_name: string;
  account_name_ka?: string;
  amount: number;
  account_type: AccountType;
  parent_id?: string;
  level: number;
}

export interface IncomeStatementItem {
  account_id: string;
  account_code: string;
  account_name: string;
  account_name_ka?: string;
  amount: number;
  account_type: 'revenue' | 'expense';
  parent_id?: string;
  level: number;
}

// Component prop types
export interface BaseComponentProps {
  className?: string;
  children?: React.ReactNode;
}

export interface FormState {
  loading: boolean;
  error?: string;
  success?: boolean;
}

// Constitutional compliance types
export interface ConstitutionMeta {
  version: string;
  context: 'accounting' | 'frontend' | 'backend' | 'database';
  principles: string[];
  standards: string[];
  lastUpdated: string;
}

// Audit trail types
export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  user_id: string;
  organization_id: string;
  created_at: string;
}

// Performance monitoring types
export interface PerformanceMetric {
  operation: string;
  duration_ms: number;
  timestamp: string;
  user_id?: string;
  organization_id?: string;
}