/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Double-Entry Integrity, Data Reliability, Security & Access Control
 * @standards: Double-entry bookkeeping, Journal entry validation, Audit trail
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Journal entry status definitions (matching database constraint)
export const JOURNAL_ENTRY_STATUS = {
  DRAFT: 'draft',
  POSTED: 'posted',
  REVERSED: 'reversed'
} as const;

// Journal entry types (matching database constraint)
export const JOURNAL_ENTRY_TYPES = {
  MANUAL: 'manual',
  AUTOMATIC: 'automatic',
  ADJUSTMENT: 'adjustment',
  CLOSING: 'closing'
} as const;

// Journal entry line validation schema
// Base line schema without refinements (safe to extend)
export const baseJournalEntryLineSchema = z.object({
  id: z.string().uuid('Invalid journal entry line ID format'),
  journal_entry_id: z.string().uuid('Invalid journal entry ID'),
  account_id: z.string().uuid('Invalid account ID'),
  description: z.string()
    .min(1, 'Line description is required')
    .max(500, 'Line description too long'),
  debit_amount: z.number()
    .min(0, 'Debit amount cannot be negative')
    .multipleOf(0.01, 'Debit amount must have maximum 2 decimal places')
    .default(0),
  credit_amount: z.number()
    .min(0, 'Credit amount cannot be negative')
    .multipleOf(0.01, 'Credit amount must have maximum 2 decimal places')
    .default(0),
  line_number: z.number().int().min(1, 'Line number must be positive').default(1),
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date())
});

// The refined line schema enforces mutually-exclusive debit/credit amounts
export const journalEntryLineSchema = baseJournalEntryLineSchema.refine(
  (data) => {
    // Either debit or credit must be > 0, but not both
    const hasDebit = data.debit_amount > 0;
    const hasCredit = data.credit_amount > 0;
    return (hasDebit && !hasCredit) || (!hasDebit && hasCredit);
  },
  {
    message: 'Each line must have either a debit amount or credit amount, but not both',
    path: ['debit_amount', 'credit_amount']
  }
);

// Journal entry main schema
export const journalEntrySchema = z.object({
  id: z.string().uuid('Invalid journal entry ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  entry_number: z.string()
    .min(1, 'Entry number is required')
    .max(50, 'Entry number too long'),
  description: z.string()
    .min(1, 'Journal entry description is required')
    .max(1000, 'Journal entry description too long'),
  entry_date: z.union([z.date(), z.string().transform((str) => new Date(str))]),
  reference_number: z.string()
    .max(100, 'Reference too long')
    .optional(),
  entry_type: z.string().optional().transform((val) => {
    if (!val || val === '') return JOURNAL_ENTRY_TYPES.MANUAL;
    if (Object.values(JOURNAL_ENTRY_TYPES).includes(val as any)) return val;
    return JOURNAL_ENTRY_TYPES.MANUAL; // Default for invalid values
  }),
  status: z.union([
    z.enum([
      JOURNAL_ENTRY_STATUS.DRAFT,
      JOURNAL_ENTRY_STATUS.POSTED,
      JOURNAL_ENTRY_STATUS.REVERSED
    ]),
    z.string().refine((val) => 
      Object.values(JOURNAL_ENTRY_STATUS).includes(val as any),
      'Invalid status'
    )
  ]).default(JOURNAL_ENTRY_STATUS.DRAFT),
  currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters')
    .optional(),
  total_amount: z.number()
    .min(0, 'Total amount cannot be negative')
    .multipleOf(0.01, 'Total amount must have maximum 2 decimal places'),
  created_by: z.string().uuid('Invalid creator user ID'),
  created_at: z.union([z.date(), z.string().transform((str) => new Date(str))]).optional(),
  updated_at: z.union([z.date(), z.string().transform((str) => new Date(str))]).optional(),
  posted_by: z.string().uuid().nullable().optional(),
  posted_at: z.date().optional(),
  voided_by: z.string().uuid().optional(),
  voided_at: z.date().optional(),
  void_reason: z.string().max(500, 'Void reason too long').optional(),
  
  // Associated lines (optional for database responses)
  lines: z.array(journalEntryLineSchema).optional()
});

// Create journal entry input schema
export const createJournalEntrySchema = journalEntrySchema.omit({
  id: true,
  entry_number: true, // Auto-generated
  status: true,
  created_by: true, // Handled by service authentication
  created_at: true,
  updated_at: true,
  posted_by: true,
  posted_at: true,
  voided_by: true,
  voided_at: true,
  void_reason: true
}).extend({
  lines: z.array(journalEntryLineSchema.omit({
    id: true,
    journal_entry_id: true,
    created_at: true,
    updated_at: true
  })).min(2, 'Journal entry must have at least 2 lines'),
  post_immediately: z.boolean().default(false).optional() // Option to post immediately after creation
}).refine(
  (data) => {
    // Validate double-entry balance: total debits must equal total credits
    const totalDebits = data.lines.reduce((sum, line) => sum + line.debit_amount, 0);
    const totalCredits = data.lines.reduce((sum, line) => sum + line.credit_amount, 0);
    return Math.abs(totalDebits - totalCredits) < 0.01; // Allow for minor floating point differences
  },
  {
    message: 'Total debits must equal total credits (double-entry principle)',
    path: ['lines']
  }
).refine(
  (data) => {
    // Validate that total_amount matches sum of debits (or credits)
    const totalDebits = data.lines.reduce((sum, line) => sum + line.debit_amount, 0);
    return Math.abs(data.total_amount - totalDebits) < 0.01;
  },
  {
    message: 'Total amount must equal sum of debit amounts',
    path: ['total_amount']
  }
);

// Update journal entry input schema (only for draft entries)
export const updateJournalEntrySchema = createJournalEntrySchema.partial().omit({
  organization_id: true,
  created_by: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// Post journal entry schema
export const postJournalEntrySchema = z.object({
  posted_by: z.string().uuid('Invalid user ID'),
  posted_at: z.date().default(() => new Date())
});

// Void journal entry schema
export const voidJournalEntrySchema = z.object({
  void_reason: z.string()
    .min(1, 'Void reason is required')
    .max(500, 'Void reason too long'),
  voided_by: z.string().uuid('Invalid user ID'),
  voided_at: z.date().default(() => new Date())
});

// Journal entry with account details
// For extensions that add account metadata to lines, extend the base schema (not the refined one)
export const journalEntryWithAccountsSchema = journalEntrySchema.extend({
  lines: z.array(baseJournalEntryLineSchema.extend({
    account_code: z.string(),
    account_name: z.string(),
    account_type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense'])
  }))
});

// Journal entry filter schema
export const journalEntryFilterSchema = z.object({
  organization_id: z.string().uuid(),
  status: z.union([
    z.enum([
      JOURNAL_ENTRY_STATUS.DRAFT,
      JOURNAL_ENTRY_STATUS.POSTED,
      JOURNAL_ENTRY_STATUS.REVERSED
    ]),
    z.string().refine((val) => 
      Object.values(JOURNAL_ENTRY_STATUS).includes(val as any),
      'Invalid status'
    )
  ]).optional(),
  entry_type: z.string().optional().transform((val) => {
    if (!val || val === '') return undefined;
    if (Object.values(JOURNAL_ENTRY_TYPES).includes(val as any)) return val;
    return undefined; // Filter out invalid values
  }),
  date_from: z.date().optional(),
  date_to: z.date().optional(),
  account_id: z.string().uuid().optional(),
  created_by: z.string().uuid().optional(),
  search: z.string().max(100).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20)
}).refine(
  (data) => {
    if (data.date_from && data.date_to) {
      return data.date_to >= data.date_from;
    }
    return true;
  },
  {
    message: 'End date must be after or equal to start date',
    path: ['date_to']
  }
);

// Type definitions derived from Zod schemas
export type JournalEntry = z.infer<typeof journalEntrySchema>;
export type JournalEntryLine = z.infer<typeof journalEntryLineSchema>;
export type CreateJournalEntryInput = z.infer<typeof createJournalEntrySchema>;
export type UpdateJournalEntryInput = z.infer<typeof updateJournalEntrySchema>;
export type PostJournalEntryInput = z.infer<typeof postJournalEntrySchema>;
export type VoidJournalEntryInput = z.infer<typeof voidJournalEntrySchema>;
export type JournalEntryWithAccounts = z.infer<typeof journalEntryWithAccountsSchema>;
export type JournalEntryFilter = z.infer<typeof journalEntryFilterSchema>;

// Journal entry types
export type JournalEntryStatus = typeof JOURNAL_ENTRY_STATUS[keyof typeof JOURNAL_ENTRY_STATUS];
export type JournalEntryType = typeof JOURNAL_ENTRY_TYPES[keyof typeof JOURNAL_ENTRY_TYPES];

// Helper functions for journal entry management
export const isDraftEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.DRAFT;
};

export const isPostedEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.POSTED;
};

export const isReversedEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.REVERSED;
};

export const canEditEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.DRAFT;
};

export const canPostEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.DRAFT;
};

export const canVoidEntry = (entry: JournalEntry): boolean => {
  return entry.status === JOURNAL_ENTRY_STATUS.POSTED;
};

export const calculateEntryBalance = (lines: JournalEntryLine[]): {
  totalDebits: number;
  totalCredits: number;
  isBalanced: boolean;
} => {
  const totalDebits = lines.reduce((sum, line) => sum + line.debit_amount, 0);
  const totalCredits = lines.reduce((sum, line) => sum + line.credit_amount, 0);
  const isBalanced = Math.abs(totalDebits - totalCredits) < 0.01;
  
  return {
    totalDebits: Math.round(totalDebits * 100) / 100,
    totalCredits: Math.round(totalCredits * 100) / 100,
    isBalanced
  };
};

export const generateEntryNumber = (organizationId: string, entryDate: Date): string => {
  const year = entryDate.getFullYear();
  const month = (entryDate.getMonth() + 1).toString().padStart(2, '0');
  const timestamp = Date.now().toString().slice(-6);
  return `JE-${year}${month}-${timestamp}`;
};

export const validateDoubleEntry = (lines: JournalEntryLine[]): boolean => {
  const balance = calculateEntryBalance(lines);
  return balance.isBalanced;
};

export const sortLinesByOrder = (lines: JournalEntryLine[]): JournalEntryLine[] => {
  return lines.sort((a, b) => a.line_number - b.line_number);
};

export const getTotalAmount = (lines: JournalEntryLine[]): number => {
  const totalDebits = lines.reduce((sum, line) => sum + line.debit_amount, 0);
  return Math.round(totalDebits * 100) / 100;
};

// Validation helper functions
export const validateJournalEntry = (data: unknown): JournalEntry => {
  return journalEntrySchema.parse(data);
};

export const validateCreateJournalEntry = (data: unknown): CreateJournalEntryInput => {
  return createJournalEntrySchema.parse(data);
};

export const validateUpdateJournalEntry = (data: unknown): UpdateJournalEntryInput => {
  return updateJournalEntrySchema.parse(data);
};

export const validateJournalEntryFilter = (data: unknown): JournalEntryFilter => {
  return journalEntryFilterSchema.parse(data);
};

// Default journal entry configuration
export const DEFAULT_JOURNAL_ENTRY: Partial<CreateJournalEntryInput> = {
  entry_type: JOURNAL_ENTRY_TYPES.MANUAL,
  currency: 'USD',
  lines: []
};