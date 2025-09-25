/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Data Reliability, Security & Access Control
 * @standards: Employee data protection, Salary calculation accuracy
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Employee status definitions
export const EMPLOYEE_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  TERMINATED: 'terminated',
  ON_LEAVE: 'on_leave'
} as const;

// Employment types
export const EMPLOYMENT_TYPES = {
  FULL_TIME: 'full_time',
  PART_TIME: 'part_time',
  CONTRACT: 'contract',
  INTERN: 'intern'
} as const;

// Payment frequencies
export const PAYMENT_FREQUENCIES = {
  WEEKLY: 'weekly',
  BIWEEKLY: 'biweekly',
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  ANNUALLY: 'annually'
} as const;

// Salary calculation methods
export const SALARY_CALCULATION_METHODS = {
  HOURLY: 'hourly',
  MONTHLY: 'monthly',
  ANNUAL: 'annual',
  PIECE_RATE: 'piece_rate'
} as const;

// Employee schema
export const employeeSchema = z.object({
  id: z.string().uuid('Invalid employee ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  employee_number: z.string()
    .min(1, 'Employee number is required')
    .max(20, 'Employee number too long'),
  first_name: z.string()
    .min(1, 'First name is required')
    .max(100, 'First name too long'),
  last_name: z.string()
    .min(1, 'Last name is required')
    .max(100, 'Last name too long'),
  email: z.string()
    .email('Invalid email format')
    .max(255, 'Email too long')
    .optional(),
  phone: z.string()
    .max(20, 'Phone number too long')
    .optional(),
  
  // Employment details
  hire_date: z.date('Invalid hire date'),
  termination_date: z.date().optional(),
  employment_type: z.enum([
    EMPLOYMENT_TYPES.FULL_TIME,
    EMPLOYMENT_TYPES.PART_TIME,
    EMPLOYMENT_TYPES.CONTRACT,
    EMPLOYMENT_TYPES.INTERN
  ]),
  status: z.enum([
    EMPLOYEE_STATUS.ACTIVE,
    EMPLOYEE_STATUS.INACTIVE,
    EMPLOYEE_STATUS.TERMINATED,
    EMPLOYEE_STATUS.ON_LEAVE
  ]).default(EMPLOYEE_STATUS.ACTIVE),
  
  // Position and department
  position: z.string()
    .min(1, 'Position is required')
    .max(100, 'Position too long'),
  department: z.string()
    .max(100, 'Department too long')
    .optional(),
  manager_id: z.string().uuid().optional(),
  
  // Salary information
  base_salary: z.number()
    .min(0, 'Base salary cannot be negative')
    .multipleOf(0.01, 'Base salary must have maximum 2 decimal places'),
  salary_calculation_method: z.enum([
    SALARY_CALCULATION_METHODS.HOURLY,
    SALARY_CALCULATION_METHODS.MONTHLY,
    SALARY_CALCULATION_METHODS.ANNUAL,
    SALARY_CALCULATION_METHODS.PIECE_RATE
  ]),
  payment_frequency: z.enum([
    PAYMENT_FREQUENCIES.WEEKLY,
    PAYMENT_FREQUENCIES.BIWEEKLY,
    PAYMENT_FREQUENCIES.MONTHLY,
    PAYMENT_FREQUENCIES.QUARTERLY,
    PAYMENT_FREQUENCIES.ANNUALLY
  ]),
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters'),
  
  // Additional compensation
  hourly_rate: z.number()
    .min(0, 'Hourly rate cannot be negative')
    .multipleOf(0.01, 'Hourly rate must have maximum 2 decimal places')
    .optional(),
  overtime_rate: z.number()
    .min(0, 'Overtime rate cannot be negative')
    .multipleOf(0.01, 'Overtime rate must have maximum 2 decimal places')
    .optional(),
  
  // Benefits and deductions
  has_benefits: z.boolean().default(false),
  tax_exemptions: z.number().int().min(0).default(0),
  
  // Address information
  address: z.string().max(500, 'Address too long').optional(),
  city: z.string().max(100, 'City too long').optional(),
  state_province: z.string().max(100, 'State/Province too long').optional(),
  postal_code: z.string().max(20, 'Postal code too long').optional(),
  country: z.string().max(100, 'Country too long').optional(),
  
  // Emergency contact
  emergency_contact_name: z.string().max(200, 'Emergency contact name too long').optional(),
  emergency_contact_phone: z.string().max(20, 'Emergency contact phone too long').optional(),
  emergency_contact_relationship: z.string().max(100, 'Emergency contact relationship too long').optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID')
});

// Salary record schema
export const salaryRecordSchema = z.object({
  id: z.string().uuid('Invalid salary record ID format'),
  employee_id: z.string().uuid('Invalid employee ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Pay period
  pay_period_start: z.date('Invalid pay period start date'),
  pay_period_end: z.date('Invalid pay period end date'),
  pay_date: z.date('Invalid pay date'),
  
  // Hours and rates
  regular_hours: z.number()
    .min(0, 'Regular hours cannot be negative')
    .multipleOf(0.01, 'Regular hours must have maximum 2 decimal places')
    .default(0),
  overtime_hours: z.number()
    .min(0, 'Overtime hours cannot be negative')
    .multipleOf(0.01, 'Overtime hours must have maximum 2 decimal places')
    .default(0),
  regular_rate: z.number()
    .min(0, 'Regular rate cannot be negative')
    .multipleOf(0.01, 'Regular rate must have maximum 2 decimal places'),
  overtime_rate: z.number()
    .min(0, 'Overtime rate cannot be negative')
    .multipleOf(0.01, 'Overtime rate must have maximum 2 decimal places')
    .default(0),
  
  // Earnings
  base_pay: z.number()
    .min(0, 'Base pay cannot be negative')
    .multipleOf(0.01, 'Base pay must have maximum 2 decimal places'),
  overtime_pay: z.number()
    .min(0, 'Overtime pay cannot be negative')
    .multipleOf(0.01, 'Overtime pay must have maximum 2 decimal places')
    .default(0),
  bonus: z.number()
    .min(0, 'Bonus cannot be negative')
    .multipleOf(0.01, 'Bonus must have maximum 2 decimal places')
    .default(0),
  commission: z.number()
    .min(0, 'Commission cannot be negative')
    .multipleOf(0.01, 'Commission must have maximum 2 decimal places')
    .default(0),
  other_earnings: z.number()
    .min(0, 'Other earnings cannot be negative')
    .multipleOf(0.01, 'Other earnings must have maximum 2 decimal places')
    .default(0),
  gross_pay: z.number()
    .min(0, 'Gross pay cannot be negative')
    .multipleOf(0.01, 'Gross pay must have maximum 2 decimal places'),
  
  // Deductions
  income_tax: z.number()
    .min(0, 'Income tax cannot be negative')
    .multipleOf(0.01, 'Income tax must have maximum 2 decimal places')
    .default(0),
  social_security: z.number()
    .min(0, 'Social security cannot be negative')
    .multipleOf(0.01, 'Social security must have maximum 2 decimal places')
    .default(0),
  health_insurance: z.number()
    .min(0, 'Health insurance cannot be negative')
    .multipleOf(0.01, 'Health insurance must have maximum 2 decimal places')
    .default(0),
  retirement_contribution: z.number()
    .min(0, 'Retirement contribution cannot be negative')
    .multipleOf(0.01, 'Retirement contribution must have maximum 2 decimal places')
    .default(0),
  other_deductions: z.number()
    .min(0, 'Other deductions cannot be negative')
    .multipleOf(0.01, 'Other deductions must have maximum 2 decimal places')
    .default(0),
  total_deductions: z.number()
    .min(0, 'Total deductions cannot be negative')
    .multipleOf(0.01, 'Total deductions must have maximum 2 decimal places'),
  
  // Net pay
  net_pay: z.number()
    .multipleOf(0.01, 'Net pay must have maximum 2 decimal places'),
  
  // Currency and status
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters'),
  status: z.enum(['draft', 'calculated', 'paid', 'voided']).default('draft'),
  
  // Notes and references
  notes: z.string().max(1000, 'Notes too long').optional(),
  journal_entry_id: z.string().uuid().optional(),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  created_by: z.string().uuid('Invalid creator user ID'),
  calculated_at: z.date().optional(),
  paid_at: z.date().optional()
}).refine(
  (data) => data.pay_period_end >= data.pay_period_start,
  {
    message: 'Pay period end date must be after or equal to start date',
    path: ['pay_period_end']
  }
).refine(
  (data) => {
    // Gross pay should equal sum of all earnings
    const totalEarnings = data.base_pay + data.overtime_pay + data.bonus + data.commission + data.other_earnings;
    return Math.abs(data.gross_pay - totalEarnings) < 0.01;
  },
  {
    message: 'Gross pay must equal sum of all earnings',
    path: ['gross_pay']
  }
).refine(
  (data) => {
    // Total deductions should equal sum of all deduction components
    const sumDeductions = data.income_tax + data.social_security + data.health_insurance + 
                         data.retirement_contribution + data.other_deductions;
    return Math.abs(data.total_deductions - sumDeductions) < 0.01;
  },
  {
    message: 'Total deductions must equal sum of all deduction components',
    path: ['total_deductions']
  }
).refine(
  (data) => {
    // Net pay should equal gross pay minus total deductions
    const calculatedNetPay = data.gross_pay - data.total_deductions;
    return Math.abs(data.net_pay - calculatedNetPay) < 0.01;
  },
  {
    message: 'Net pay must equal gross pay minus total deductions',
    path: ['net_pay']
  }
);

// Create schemas
export const createEmployeeSchema = employeeSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
});

export const updateEmployeeSchema = employeeSchema.partial().omit({
  id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

export const createSalaryRecordSchema = salaryRecordSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  calculated_at: true,
  paid_at: true
});

export const updateSalaryRecordSchema = salaryRecordSchema.partial().omit({
  id: true,
  employee_id: true,
  organization_id: true,
  created_at: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// Type definitions
export type Employee = z.infer<typeof employeeSchema>;
export type SalaryRecord = z.infer<typeof salaryRecordSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type CreateSalaryRecordInput = z.infer<typeof createSalaryRecordSchema>;
export type UpdateSalaryRecordInput = z.infer<typeof updateSalaryRecordSchema>;

// Employee types
export type EmployeeStatus = typeof EMPLOYEE_STATUS[keyof typeof EMPLOYEE_STATUS];
export type EmploymentType = typeof EMPLOYMENT_TYPES[keyof typeof EMPLOYMENT_TYPES];
export type PaymentFrequency = typeof PAYMENT_FREQUENCIES[keyof typeof PAYMENT_FREQUENCIES];
export type SalaryCalculationMethod = typeof SALARY_CALCULATION_METHODS[keyof typeof SALARY_CALCULATION_METHODS];

// Helper functions
export const isActiveEmployee = (employee: Employee): boolean => {
  return employee.status === EMPLOYEE_STATUS.ACTIVE;
};

export const isTerminatedEmployee = (employee: Employee): boolean => {
  return employee.status === EMPLOYEE_STATUS.TERMINATED;
};

export const getFullName = (employee: Employee): string => {
  return `${employee.first_name} ${employee.last_name}`;
};

export const calculateYearsOfService = (employee: Employee): number => {
  const endDate = employee.termination_date || new Date();
  const years = (endDate.getTime() - employee.hire_date.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  return Math.max(0, Math.floor(years * 100) / 100);
};

export const getHourlyRate = (employee: Employee): number => {
  if (employee.salary_calculation_method === SALARY_CALCULATION_METHODS.HOURLY) {
    return employee.hourly_rate || 0;
  }
  
  if (employee.salary_calculation_method === SALARY_CALCULATION_METHODS.ANNUAL) {
    // Assume 2080 hours per year (40 hours/week * 52 weeks)
    return employee.base_salary / 2080;
  }
  
  if (employee.salary_calculation_method === SALARY_CALCULATION_METHODS.MONTHLY) {
    // Assume 173.33 hours per month (2080 hours / 12 months)
    return employee.base_salary / 173.33;
  }
  
  return 0;
};

export const calculateBasePay = (
  employee: Employee,
  regularHours: number,
  payPeriodDays: number
): number => {
  switch (employee.salary_calculation_method) {
    case SALARY_CALCULATION_METHODS.HOURLY:
      return regularHours * (employee.hourly_rate || 0);
    
    case SALARY_CALCULATION_METHODS.MONTHLY:
      return (employee.base_salary / 30) * payPeriodDays;
    
    case SALARY_CALCULATION_METHODS.ANNUAL:
      return (employee.base_salary / 365) * payPeriodDays;
    
    default:
      return 0;
  }
};

export const calculateOvertimePay = (
  employee: Employee,
  overtimeHours: number
): number => {
  const overtimeRate = employee.overtime_rate || (getHourlyRate(employee) * 1.5);
  return overtimeHours * overtimeRate;
};

export const generateEmployeeNumber = (organizationId: string): string => {
  const timestamp = Date.now().toString().slice(-6);
  return `EMP-${timestamp}`;
};

// Validation helpers
export const validateEmployee = (data: unknown): Employee => {
  return employeeSchema.parse(data);
};

export const validateCreateEmployee = (data: unknown): CreateEmployeeInput => {
  return createEmployeeSchema.parse(data);
};

export const validateSalaryRecord = (data: unknown): SalaryRecord => {
  return salaryRecordSchema.parse(data);
};

export const validateCreateSalaryRecord = (data: unknown): CreateSalaryRecordInput => {
  return createSalaryRecordSchema.parse(data);
};

// Default configurations
export const DEFAULT_EMPLOYEE_CONFIG: Partial<CreateEmployeeInput> = {
  employment_type: EMPLOYMENT_TYPES.FULL_TIME,
  status: EMPLOYEE_STATUS.ACTIVE,
  salary_calculation_method: SALARY_CALCULATION_METHODS.MONTHLY,
  payment_frequency: PAYMENT_FREQUENCIES.MONTHLY,
  currency: 'USD',
  has_benefits: false,
  tax_exemptions: 0
};