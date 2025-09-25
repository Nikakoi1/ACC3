/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Data Reliability, Double-Entry Integrity
 * @standards: Financial reporting standards, GAAP compliance
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Report types
export const REPORT_TYPES = {
  BALANCE_SHEET: 'balance_sheet',
  INCOME_STATEMENT: 'income_statement',
  CASH_FLOW: 'cash_flow',
  TRIAL_BALANCE: 'trial_balance',
  GENERAL_LEDGER: 'general_ledger',
  ACCOUNTS_RECEIVABLE: 'accounts_receivable',
  ACCOUNTS_PAYABLE: 'accounts_payable',
  INVENTORY: 'inventory',
  PAYROLL: 'payroll',
  TAX: 'tax',
  BUDGET_VARIANCE: 'budget_variance',
  CUSTOM: 'custom'
} as const;

// Report status
export const REPORT_STATUS = {
  DRAFT: 'draft',
  GENERATING: 'generating',
  COMPLETED: 'completed',
  FAILED: 'failed',
  SCHEDULED: 'scheduled'
} as const;

// Report format
export const REPORT_FORMATS = {
  PDF: 'pdf',
  EXCEL: 'excel',
  CSV: 'csv',
  JSON: 'json',
  HTML: 'html'
} as const;

// Report frequency for scheduled reports
export const REPORT_FREQUENCIES = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  ANNUALLY: 'annually',
  CUSTOM: 'custom'
} as const;

// Financial report schema
export const financialReportSchema = z.object({
  id: z.string().uuid('Invalid report ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Report identification
  report_name: z.string()
    .min(1, 'Report name is required')
    .max(255, 'Report name too long'),
  report_type: z.enum([
    REPORT_TYPES.BALANCE_SHEET,
    REPORT_TYPES.INCOME_STATEMENT,
    REPORT_TYPES.CASH_FLOW,
    REPORT_TYPES.TRIAL_BALANCE,
    REPORT_TYPES.GENERAL_LEDGER,
    REPORT_TYPES.ACCOUNTS_RECEIVABLE,
    REPORT_TYPES.ACCOUNTS_PAYABLE,
    REPORT_TYPES.INVENTORY,
    REPORT_TYPES.PAYROLL,
    REPORT_TYPES.TAX,
    REPORT_TYPES.BUDGET_VARIANCE,
    REPORT_TYPES.CUSTOM
  ]),
  description: z.string()
    .max(1000, 'Description too long')
    .optional(),
  
  // Report parameters
  reporting_period_start: z.date('Invalid start date'),
  reporting_period_end: z.date('Invalid end date'),
  comparison_period_start: z.date().optional(),
  comparison_period_end: z.date().optional(),
  
  // Report configuration
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters'),
  language: z.enum(['en', 'ka']).default('en'),
  include_zero_balances: z.boolean().default(false),
  include_inactive_accounts: z.boolean().default(false),
  consolidate_subsidiaries: z.boolean().default(false),
  show_account_codes: z.boolean().default(true),
  decimal_places: z.number().int().min(0).max(4).default(2),
  
  // Filtering and grouping
  account_filter: z.array(z.string().uuid()).default([]),
  department_filter: z.array(z.string()).default([]),
  project_filter: z.array(z.string()).default([]),
  group_by: z.enum(['account', 'department', 'project', 'month', 'quarter']).optional(),
  sort_by: z.enum(['code', 'name', 'balance', 'date']).default('code'),
  sort_order: z.enum(['asc', 'desc']).default('asc'),
  
  // Report output
  status: z.enum([
    REPORT_STATUS.DRAFT,
    REPORT_STATUS.GENERATING,
    REPORT_STATUS.COMPLETED,
    REPORT_STATUS.FAILED,
    REPORT_STATUS.SCHEDULED
  ]).default(REPORT_STATUS.DRAFT),
  format: z.enum([
    REPORT_FORMATS.PDF,
    REPORT_FORMATS.EXCEL,
    REPORT_FORMATS.CSV,
    REPORT_FORMATS.JSON,
    REPORT_FORMATS.HTML
  ]).default(REPORT_FORMATS.PDF),
  
  // Report data and metadata
  report_data: z.record(z.string(), z.any()).optional(),
  total_rows: z.number().int().min(0).default(0),
  file_path: z.string().optional(),
  file_size: z.number().int().min(0).optional(),
  generation_time_ms: z.number().int().min(0).optional(),
  
  // Error handling
  error_message: z.string().optional(),
  error_details: z.record(z.string(), z.any()).optional(),
  
  // Scheduling
  is_scheduled: z.boolean().default(false),
  frequency: z.enum([
    REPORT_FREQUENCIES.DAILY,
    REPORT_FREQUENCIES.WEEKLY,
    REPORT_FREQUENCIES.MONTHLY,
    REPORT_FREQUENCIES.QUARTERLY,
    REPORT_FREQUENCIES.ANNUALLY,
    REPORT_FREQUENCIES.CUSTOM
  ]).optional(),
  next_run_date: z.date().optional(),
  last_run_date: z.date().optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  generated_at: z.date().optional(),
  created_by: z.string().uuid('Invalid creator user ID'),
  generated_by: z.string().uuid().optional()
}).refine(
  (data) => data.reporting_period_end >= data.reporting_period_start,
  {
    message: 'Reporting period end date must be on or after start date',
    path: ['reporting_period_end']
  }
).refine(
  (data) => {
    if (data.comparison_period_start && data.comparison_period_end) {
      return data.comparison_period_end >= data.comparison_period_start;
    }
    return true;
  },
  {
    message: 'Comparison period end date must be on or after start date',
    path: ['comparison_period_end']
  }
);

// Report template schema
export const reportTemplateSchema = z.object({
  id: z.string().uuid('Invalid template ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Template identification
  template_name: z.string()
    .min(1, 'Template name is required')
    .max(255, 'Template name too long'),
  report_type: z.enum([
    REPORT_TYPES.BALANCE_SHEET,
    REPORT_TYPES.INCOME_STATEMENT,
    REPORT_TYPES.CASH_FLOW,
    REPORT_TYPES.TRIAL_BALANCE,
    REPORT_TYPES.GENERAL_LEDGER,
    REPORT_TYPES.ACCOUNTS_RECEIVABLE,
    REPORT_TYPES.ACCOUNTS_PAYABLE,
    REPORT_TYPES.INVENTORY,
    REPORT_TYPES.PAYROLL,
    REPORT_TYPES.TAX,
    REPORT_TYPES.BUDGET_VARIANCE,
    REPORT_TYPES.CUSTOM
  ]),
  description: z.string()
    .max(1000, 'Description too long')
    .optional(),
  
  // Template configuration
  default_parameters: z.record(z.string(), z.any()).default({}),
  column_definitions: z.array(z.object({
    key: z.string(),
    label: z.string(),
    type: z.enum(['text', 'number', 'currency', 'percentage', 'date']),
    width: z.number().optional(),
    alignment: z.enum(['left', 'center', 'right']).default('left'),
    format: z.string().optional(),
    calculation: z.string().optional()
  })).default([]),
  row_definitions: z.array(z.object({
    key: z.string(),
    label: z.string(),
    account_types: z.array(z.string()).optional(),
    account_codes: z.array(z.string()).optional(),
    calculation: z.string().optional(),
    indent_level: z.number().int().min(0).default(0),
    is_total: z.boolean().default(false),
    is_header: z.boolean().default(false)
  })).default([]),
  
  // Template styling
  header_config: z.object({
    show_logo: z.boolean().default(true),
    show_company_name: z.boolean().default(true),
    show_report_title: z.boolean().default(true),
    show_period: z.boolean().default(true),
    show_generation_date: z.boolean().default(true),
    custom_header: z.string().optional()
  }).default(() => ({
    show_logo: true,
    show_company_name: true,
    show_report_title: true,
    show_period: true,
    show_generation_date: true
  })),
  footer_config: z.object({
    show_page_numbers: z.boolean().default(true),
    show_generated_by: z.boolean().default(true),
    custom_footer: z.string().optional()
  }).default(() => ({
    show_page_numbers: true,
    show_generated_by: true
  })),
  
  // Template status
  is_active: z.boolean().default(true),
  is_system_template: z.boolean().default(false),
  version: z.number().int().min(1).default(1),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
});

// Report schedule schema
export const reportScheduleSchema = z.object({
  id: z.string().uuid('Invalid schedule ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  report_template_id: z.string().uuid('Invalid template ID'),
  
  // Schedule identification
  schedule_name: z.string()
    .min(1, 'Schedule name is required')
    .max(255, 'Schedule name too long'),
  description: z.string()
    .max(1000, 'Description too long')
    .optional(),
  
  // Schedule configuration
  frequency: z.enum([
    REPORT_FREQUENCIES.DAILY,
    REPORT_FREQUENCIES.WEEKLY,
    REPORT_FREQUENCIES.MONTHLY,
    REPORT_FREQUENCIES.QUARTERLY,
    REPORT_FREQUENCIES.ANNUALLY,
    REPORT_FREQUENCIES.CUSTOM
  ]),
  custom_frequency_days: z.number().int().min(1).optional(),
  day_of_week: z.number().int().min(0).max(6).optional(), // 0 = Sunday
  day_of_month: z.number().int().min(1).max(31).optional(),
  run_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).default('09:00'),
  
  // Report parameters
  report_parameters: z.record(z.string(), z.any()).default({}),
  auto_email: z.boolean().default(false),
  email_recipients: z.array(z.string().email()).default([]),
  email_subject: z.string().max(255).optional(),
  email_body: z.string().max(2000).optional(),
  
  // Schedule status
  is_active: z.boolean().default(true),
  next_run_date: z.date(),
  last_run_date: z.date().optional(),
  last_run_status: z.enum([
    REPORT_STATUS.COMPLETED,
    REPORT_STATUS.FAILED
  ]).optional(),
  last_error_message: z.string().optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
});

// Create schemas
export const createFinancialReportSchema = financialReportSchema.omit({
  id: true,
  status: true,
  report_data: true,
  total_rows: true,
  file_path: true,
  file_size: true,
  generation_time_ms: true,
  error_message: true,
  error_details: true,
  created_at: true,
  updated_at: true,
  generated_at: true,
  generated_by: true,
  last_run_date: true
});

export const updateFinancialReportSchema = financialReportSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

export const createReportTemplateSchema = reportTemplateSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
});

export const updateReportTemplateSchema = reportTemplateSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

export const createReportScheduleSchema = reportScheduleSchema.omit({
  id: true,
  last_run_date: true,
  last_run_status: true,
  last_error_message: true,
  created_at: true,
  updated_at: true
});

export const updateReportScheduleSchema = reportScheduleSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// Type definitions
export type FinancialReport = z.infer<typeof financialReportSchema>;
export type ReportTemplate = z.infer<typeof reportTemplateSchema>;
export type ReportSchedule = z.infer<typeof reportScheduleSchema>;
export type CreateFinancialReportInput = z.infer<typeof createFinancialReportSchema>;
export type UpdateFinancialReportInput = z.infer<typeof updateFinancialReportSchema>;
export type CreateReportTemplateInput = z.infer<typeof createReportTemplateSchema>;
export type UpdateReportTemplateInput = z.infer<typeof updateReportTemplateSchema>;
export type CreateReportScheduleInput = z.infer<typeof createReportScheduleSchema>;
export type UpdateReportScheduleInput = z.infer<typeof updateReportScheduleSchema>;

// Report types
export type ReportType = typeof REPORT_TYPES[keyof typeof REPORT_TYPES];
export type ReportStatus = typeof REPORT_STATUS[keyof typeof REPORT_STATUS];
export type ReportFormat = typeof REPORT_FORMATS[keyof typeof REPORT_FORMATS];
export type ReportFrequency = typeof REPORT_FREQUENCIES[keyof typeof REPORT_FREQUENCIES];

// Report data interfaces
export interface ReportColumn {
  key: string;
  label: string;
  type: 'text' | 'number' | 'currency' | 'percentage' | 'date';
  width?: number;
  alignment?: 'left' | 'center' | 'right';
  format?: string;
  calculation?: string;
}

export interface ReportRow {
  key: string;
  label: string;
  account_types?: string[];
  account_codes?: string[];
  calculation?: string;
  indent_level?: number;
  is_total?: boolean;
  is_header?: boolean;
}

export interface ReportData {
  headers: ReportColumn[];
  rows: Array<Record<string, any>>;
  totals?: Record<string, number>;
  metadata: {
    report_id: string;
    report_type: ReportType;
    organization_name: string;
    period_start: string;
    period_end: string;
    generated_at: string;
    currency: string;
    total_rows: number;
  };
}

// Helper functions
export const isCompletedReport = (report: FinancialReport): boolean => {
  return report.status === REPORT_STATUS.COMPLETED;
};

export const isFailedReport = (report: FinancialReport): boolean => {
  return report.status === REPORT_STATUS.FAILED;
};

export const isScheduledReport = (report: FinancialReport): boolean => {
  return report.is_scheduled;
};

export const getReportFileName = (report: FinancialReport): string => {
  const date = new Date().toISOString().slice(0, 10);
  const sanitizedName = report.report_name.replace(/[^a-zA-Z0-9]/g, '_');
  return `${sanitizedName}_${date}.${report.format}`;
};

export const calculateReportPeriodDays = (
  startDate: Date,
  endDate: Date
): number => {
  const timeDiff = endDate.getTime() - startDate.getTime();
  return Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
};

export const getReportTypeDisplayName = (reportType: ReportType): string => {
  const displayNames: Record<ReportType, string> = {
    [REPORT_TYPES.BALANCE_SHEET]: 'Balance Sheet',
    [REPORT_TYPES.INCOME_STATEMENT]: 'Income Statement',
    [REPORT_TYPES.CASH_FLOW]: 'Cash Flow Statement',
    [REPORT_TYPES.TRIAL_BALANCE]: 'Trial Balance',
    [REPORT_TYPES.GENERAL_LEDGER]: 'General Ledger',
    [REPORT_TYPES.ACCOUNTS_RECEIVABLE]: 'Accounts Receivable',
    [REPORT_TYPES.ACCOUNTS_PAYABLE]: 'Accounts Payable',
    [REPORT_TYPES.INVENTORY]: 'Inventory Report',
    [REPORT_TYPES.PAYROLL]: 'Payroll Report',
    [REPORT_TYPES.TAX]: 'Tax Report',
    [REPORT_TYPES.BUDGET_VARIANCE]: 'Budget Variance',
    [REPORT_TYPES.CUSTOM]: 'Custom Report'
  };
  return displayNames[reportType];
};

export const getNextRunDate = (
  frequency: ReportFrequency,
  lastRunDate?: Date,
  customDays?: number,
  dayOfWeek?: number,
  dayOfMonth?: number
): Date => {
  const baseDate = lastRunDate || new Date();
  const nextDate = new Date(baseDate);
  
  switch (frequency) {
    case REPORT_FREQUENCIES.DAILY:
      nextDate.setDate(nextDate.getDate() + 1);
      break;
      
    case REPORT_FREQUENCIES.WEEKLY:
      const currentDay = nextDate.getDay();
      const targetDay = dayOfWeek || 1; // Default to Monday
      const daysUntilTarget = (targetDay - currentDay + 7) % 7 || 7;
      nextDate.setDate(nextDate.getDate() + daysUntilTarget);
      break;
      
    case REPORT_FREQUENCIES.MONTHLY:
      const targetDayOfMonth = dayOfMonth || 1;
      nextDate.setMonth(nextDate.getMonth() + 1);
      nextDate.setDate(targetDayOfMonth);
      break;
      
    case REPORT_FREQUENCIES.QUARTERLY:
      nextDate.setMonth(nextDate.getMonth() + 3);
      break;
      
    case REPORT_FREQUENCIES.ANNUALLY:
      nextDate.setFullYear(nextDate.getFullYear() + 1);
      break;
      
    case REPORT_FREQUENCIES.CUSTOM:
      if (customDays) {
        nextDate.setDate(nextDate.getDate() + customDays);
      }
      break;
  }
  
  return nextDate;
};

export const formatReportValue = (
  value: any,
  type: ReportColumn['type'],
  currency = 'USD',
  decimalPlaces = 2
): string => {
  if (value === null || value === undefined) return '';
  
  switch (type) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: decimalPlaces,
        maximumFractionDigits: decimalPlaces
      }).format(Number(value));
      
    case 'number':
      return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimalPlaces,
        maximumFractionDigits: decimalPlaces
      }).format(Number(value));
      
    case 'percentage':
      return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: decimalPlaces,
        maximumFractionDigits: decimalPlaces
      }).format(Number(value) / 100);
      
    case 'date':
      return new Date(value).toLocaleDateString();
      
    default:
      return String(value);
  }
};

export const validateReportParameters = (
  reportType: ReportType,
  parameters: Record<string, any>
): boolean => {
  // Basic validation - can be extended for specific report types
  if (!parameters.reporting_period_start || !parameters.reporting_period_end) {
    return false;
  }
  
  const startDate = new Date(parameters.reporting_period_start);
  const endDate = new Date(parameters.reporting_period_end);
  
  return startDate <= endDate;
};

export const generateReportQuery = (
  reportType: ReportType,
  parameters: Record<string, any>
): string => {
  // This would contain SQL query generation logic for each report type
  // Simplified placeholder implementation
  switch (reportType) {
    case REPORT_TYPES.BALANCE_SHEET:
      return `
        SELECT 
          a.code,
          a.name,
          a.account_type,
          COALESCE(SUM(jel.debit_amount) - SUM(jel.credit_amount), 0) as balance
        FROM accounts a
        LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
        LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
        WHERE a.organization_id = $1
        AND je.entry_date <= $2
        GROUP BY a.id, a.code, a.name, a.account_type
        ORDER BY a.code
      `;
      
    case REPORT_TYPES.INCOME_STATEMENT:
      return `
        SELECT 
          a.code,
          a.name,
          a.account_type,
          COALESCE(SUM(jel.credit_amount) - SUM(jel.debit_amount), 0) as balance
        FROM accounts a
        LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
        LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
        WHERE a.organization_id = $1
        AND a.account_type IN ('revenue', 'expense')
        AND je.entry_date BETWEEN $2 AND $3
        GROUP BY a.id, a.code, a.name, a.account_type
        ORDER BY a.code
      `;
      
    default:
      return '';
  }
};

// Validation helpers
export const validateFinancialReport = (data: unknown): FinancialReport => {
  return financialReportSchema.parse(data);
};

export const validateCreateFinancialReport = (data: unknown): CreateFinancialReportInput => {
  return createFinancialReportSchema.parse(data);
};

export const validateReportTemplate = (data: unknown): ReportTemplate => {
  return reportTemplateSchema.parse(data);
};

export const validateReportSchedule = (data: unknown): ReportSchedule => {
  return reportScheduleSchema.parse(data);
};

// Default report configurations
export const DEFAULT_BALANCE_SHEET_TEMPLATE: Partial<CreateReportTemplateInput> = {
  report_type: REPORT_TYPES.BALANCE_SHEET,
  template_name: 'Standard Balance Sheet',
  column_definitions: [
    { key: 'account_code', label: 'Account Code', type: 'text', alignment: 'left' },
    { key: 'account_name', label: 'Account Name', type: 'text', alignment: 'left' },
    { key: 'current_balance', label: 'Balance', type: 'currency', alignment: 'right' }
  ],
  row_definitions: [
    { key: 'assets_header', label: 'ASSETS', is_header: true, is_total: false, indent_level: 0 },
    { key: 'current_assets', label: 'Current Assets', account_types: ['asset'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'non_current_assets', label: 'Non-Current Assets', account_types: ['asset'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'total_assets', label: 'Total Assets', is_total: true, is_header: false, indent_level: 0 },
    { key: 'liabilities_header', label: 'LIABILITIES', is_header: true, is_total: false, indent_level: 0 },
    { key: 'current_liabilities', label: 'Current Liabilities', account_types: ['liability'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'non_current_liabilities', label: 'Non-Current Liabilities', account_types: ['liability'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'total_liabilities', label: 'Total Liabilities', is_total: true, is_header: false, indent_level: 0 },
    { key: 'equity_header', label: 'EQUITY', is_header: true, is_total: false, indent_level: 0 },
    { key: 'equity_accounts', label: 'Equity', account_types: ['equity'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'total_equity', label: 'Total Equity', is_total: true, is_header: false, indent_level: 0 }
  ]
};

export const DEFAULT_INCOME_STATEMENT_TEMPLATE: Partial<CreateReportTemplateInput> = {
  report_type: REPORT_TYPES.INCOME_STATEMENT,
  template_name: 'Standard Income Statement',
  column_definitions: [
    { key: 'account_code', label: 'Account Code', type: 'text', alignment: 'left' },
    { key: 'account_name', label: 'Account Name', type: 'text', alignment: 'left' },
    { key: 'current_period', label: 'Current Period', type: 'currency', alignment: 'right' }
  ],
  row_definitions: [
    { key: 'revenue_header', label: 'REVENUE', is_header: true, is_total: false, indent_level: 0 },
    { key: 'revenue_accounts', label: 'Revenue', account_types: ['revenue'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'total_revenue', label: 'Total Revenue', is_total: true, is_header: false, indent_level: 0 },
    { key: 'expenses_header', label: 'EXPENSES', is_header: true, is_total: false, indent_level: 0 },
    { key: 'expense_accounts', label: 'Expenses', account_types: ['expense'], is_header: false, is_total: false, indent_level: 1 },
    { key: 'total_expenses', label: 'Total Expenses', is_total: true, is_header: false, indent_level: 0 },
    { key: 'net_income', label: 'Net Income', is_total: true, is_header: false, indent_level: 0, calculation: 'total_revenue - total_expenses' }
  ]
};

export const DEFAULT_REPORT_CONFIG: Partial<CreateFinancialReportInput> = {
  currency: 'USD',
  language: 'en',
  include_zero_balances: false,
  include_inactive_accounts: false,
  show_account_codes: true,
  decimal_places: 2,
  format: REPORT_FORMATS.PDF,
  sort_by: 'code',
  sort_order: 'asc'
};