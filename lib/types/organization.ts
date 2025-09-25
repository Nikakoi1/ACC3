/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Data Reliability, Security & Access Control
 * @standards: Multi-tenancy support, Organization settings management
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Organization settings and configuration
export const FUNCTIONAL_CURRENCIES = {
  USD: 'USD',
  EUR: 'EUR', 
  GBP: 'GBP',
  GEL: 'GEL',
  RUB: 'RUB'
} as const;

export const ORGANIZATION_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended'
} as const;

export const ACCOUNTING_METHODS = {
  ACCRUAL: 'accrual',
  CASH: 'cash'
} as const;

export const REPORTING_PERIODS = {
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly', 
  ANNUALLY: 'annually'
} as const;

// Zod schema for organization validation
export const organizationSchema = z.object({
  id: z.string().uuid('Invalid organization ID format'),
  name: z.string()
    .min(1, 'Organization name is required')
    .max(255, 'Organization name too long'),
  functional_currency: z.enum([
    FUNCTIONAL_CURRENCIES.USD,
    FUNCTIONAL_CURRENCIES.EUR,
    FUNCTIONAL_CURRENCIES.GBP,
    FUNCTIONAL_CURRENCIES.GEL,
    FUNCTIONAL_CURRENCIES.RUB
  ]).default(FUNCTIONAL_CURRENCIES.USD),
  reporting_period_start: z.date('Invalid reporting period start date'),
  reporting_period_end: z.date('Invalid reporting period end date'),
  accounting_method: z.enum([
    ACCOUNTING_METHODS.ACCRUAL,
    ACCOUNTING_METHODS.CASH
  ]).default(ACCOUNTING_METHODS.ACCRUAL),
  reporting_frequency: z.enum([
    REPORTING_PERIODS.MONTHLY,
    REPORTING_PERIODS.QUARTERLY,
    REPORTING_PERIODS.ANNUALLY
  ]).default(REPORTING_PERIODS.MONTHLY),
  status: z.enum([
    ORGANIZATION_STATUS.ACTIVE,
    ORGANIZATION_STATUS.INACTIVE,
    ORGANIZATION_STATUS.SUSPENDED
  ]).default(ORGANIZATION_STATUS.ACTIVE),
  created_by: z.string().uuid('Invalid creator user ID'),
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  
  // Optional organization settings
  tax_id: z.string().max(50, 'Tax ID too long').optional(),
  address: z.string().max(500, 'Address too long').optional(),
  phone: z.string().max(20, 'Phone number too long').optional(),
  website: z.string().url('Invalid website URL').optional(),
  logo_url: z.string().url('Invalid logo URL').optional(),
  
  // Accounting configuration
  decimal_places: z.number()
    .int('Decimal places must be integer')
    .min(0, 'Decimal places cannot be negative')
    .max(4, 'Maximum 4 decimal places')
    .default(2),
  negative_number_format: z.enum(['parentheses', 'minus']).default('minus'),
  date_format: z.enum(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']).default('YYYY-MM-DD'),
  
  // Multi-language settings
  default_language: z.enum(['en', 'ka']).default('en'),
  enabled_languages: z.array(z.enum(['en', 'ka'])).default(['en']),
  
  // Feature flags
  features: z.object({
    ai_assistant: z.boolean().default(true),
    multi_currency: z.boolean().default(false),
    advanced_reporting: z.boolean().default(true),
    asset_management: z.boolean().default(true),
    payroll: z.boolean().default(true),
    project_accounting: z.boolean().default(false),
    inventory: z.boolean().default(false)
  }).default({
    ai_assistant: true,
    multi_currency: false,
    advanced_reporting: true,
    asset_management: true,
    payroll: true,
    project_accounting: false,
    inventory: false
  })
});

// Create organization input schema
export const createOrganizationSchema = organizationSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  status: true
}).extend({
  // Validate reporting period dates
}).refine(
  (data) => data.reporting_period_end > data.reporting_period_start,
  {
    message: 'Reporting period end date must be after start date',
    path: ['reporting_period_end']
  }
);

// Update organization input schema
export const updateOrganizationSchema = organizationSchema.partial().omit({
  id: true,
  created_by: true,
  created_at: true
}).extend({
  updated_at: z.date().default(() => new Date())
}).refine(
  (data) => {
    if (data.reporting_period_start && data.reporting_period_end) {
      return data.reporting_period_end > data.reporting_period_start;
    }
    return true;
  },
  {
    message: 'Reporting period end date must be after start date',
    path: ['reporting_period_end']
  }
);

// Organization with user relationship schema
export const organizationWithUserSchema = organizationSchema.extend({
  user_role: z.enum(['admin', 'accountant', 'user']),
  joined_at: z.date(),
  is_default: z.boolean().default(false)
});

// Type definitions derived from Zod schemas
export type Organization = z.infer<typeof organizationSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type OrganizationWithUser = z.infer<typeof organizationWithUserSchema>;

// Organization types
export type FunctionalCurrency = typeof FUNCTIONAL_CURRENCIES[keyof typeof FUNCTIONAL_CURRENCIES];
export type OrganizationStatus = typeof ORGANIZATION_STATUS[keyof typeof ORGANIZATION_STATUS];
export type AccountingMethod = typeof ACCOUNTING_METHODS[keyof typeof ACCOUNTING_METHODS];
export type ReportingPeriod = typeof REPORTING_PERIODS[keyof typeof REPORTING_PERIODS];

// Organization settings helper types
export type OrganizationFeatures = Organization['features'];
export type OrganizationSettings = Pick<Organization, 
  'decimal_places' | 'negative_number_format' | 'date_format' | 'default_language' | 'enabled_languages'>;

// Helper functions for organization management
export const isActiveOrganization = (organization: Organization): boolean => {
  return organization.status === ORGANIZATION_STATUS.ACTIVE;
};

export const isWithinReportingPeriod = (
  organization: Organization, 
  date: Date
): boolean => {
  return date >= organization.reporting_period_start && 
         date <= organization.reporting_period_end;
};

export const getReportingPeriodDays = (organization: Organization): number => {
  const startTime = organization.reporting_period_start.getTime();
  const endTime = organization.reporting_period_end.getTime();
  return Math.ceil((endTime - startTime) / (1000 * 60 * 60 * 24));
};

export const formatCurrency = (
  amount: number, 
  organization: Organization
): string => {
  const currency = organization.functional_currency;
  const decimals = organization.decimal_places;
  
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Math.abs(amount));
  
  if (amount < 0) {
    return organization.negative_number_format === 'parentheses' 
      ? `(${formatted.replace('-', '')})`
      : `-${formatted.replace('-', '')}`;
  }
  
  return formatted;
};

export const formatDate = (
  date: Date,
  organization: Organization
): string => {
  const { date_format } = organization;
  
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear().toString();
  
  switch (date_format) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'YYYY-MM-DD':
    default:
      return `${year}-${month}-${day}`;
  }
};

export const isFeatureEnabled = (
  organization: Organization,
  feature: keyof OrganizationFeatures
): boolean => {
  return organization.features[feature] || false;
};

// Validation helper functions
export const validateOrganization = (data: unknown): Organization => {
  return organizationSchema.parse(data);
};

export const validateCreateOrganization = (data: unknown): CreateOrganizationInput => {
  return createOrganizationSchema.parse(data);
};

export const validateUpdateOrganization = (data: unknown): UpdateOrganizationInput => {
  return updateOrganizationSchema.parse(data);
};

// Default organization settings for new organizations
export const DEFAULT_ORGANIZATION_SETTINGS: Partial<CreateOrganizationInput> = {
  functional_currency: FUNCTIONAL_CURRENCIES.USD,
  accounting_method: ACCOUNTING_METHODS.ACCRUAL,
  reporting_frequency: REPORTING_PERIODS.MONTHLY,
  decimal_places: 2,
  negative_number_format: 'minus',
  date_format: 'YYYY-MM-DD',
  default_language: 'en',
  enabled_languages: ['en'],
  features: {
    ai_assistant: true,
    multi_currency: false,
    advanced_reporting: true,
    asset_management: true,
    payroll: true,
    project_accounting: false,
    inventory: false
  }
};