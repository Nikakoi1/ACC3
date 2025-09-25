/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { journalEntryService } from '@/lib/services/journalEntryService';
import { JOURNAL_ENTRY_STATUS } from '@/lib/types/journal-entry';
import { z } from 'zod';

const getJournalEntriesSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  status: z.enum(['draft', 'posted', 'voided']).optional(),
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  limit: z.coerce.number().min(1).max(1000).optional(),
  offset: z.coerce.number().min(0).optional(),
});

const createJournalEntrySchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  description: z.string().min(1, 'Description is required').max(500),
  description_ka: z.string().max(500).optional(),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  reference_number: z.string().max(50).optional(),
  currency: z.string().length(3, 'Currency must be 3 characters (ISO 4217)'),
  lines: z.array(z.object({
    account_id: z.string().uuid('Invalid account ID'),
    description: z.string().max(500).optional(),
    debit_amount: z.number().min(0).multipleOf(0.01),
    credit_amount: z.number().min(0).multipleOf(0.01),
  })).min(2, 'At least 2 journal entry lines required')
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      status: url.searchParams.get('status'),
      date_from: url.searchParams.get('date_from'),
      date_to: url.searchParams.get('date_to'),
      limit: url.searchParams.get('limit'),
      offset: url.searchParams.get('offset'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getJournalEntriesSchema.parse(filteredParams);

    if (!validatedParams.organization_id) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Organization ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Get journal entries with filters
    const statusMapping = {
      'draft': 'DRAFT' as const,
      'posted': 'POSTED' as const, 
      'voided': 'VOIDED' as const,
    };

    // Build filters object with only defined values
    const filters: any = {
      limit: validatedParams.limit || 50,
      offset: validatedParams.offset || 0,
    };

    if (validatedParams.status) {
      filters.status = statusMapping[validatedParams.status];
    }

    if (validatedParams.date_from) {
      filters.dateFrom = new Date(validatedParams.date_from);
    }

    if (validatedParams.date_to) {
      filters.dateTo = new Date(validatedParams.date_to);
    }

    const { data: journalEntries, error } = await journalEntryService.getJournalEntries(
      validatedParams.organization_id,
      filters
    );

    if (error) {
      return NextResponse.json(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message: error,
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      journal_entries: journalEntries.map(entry => ({
        id: entry.id,
        entry_number: entry.entry_number,
        description: entry.description,
        entry_date: entry.entry_date.toISOString().split('T')[0],
        total_amount: entry.total_amount,
        currency: entry.currency,
        status: entry.status,
        lines: entry.lines?.map(line => ({
          id: line.id,
          account: {
            id: line.account_id,
            code: '', // Would need to fetch from accounts table
            name: '', // Would need to fetch from accounts table
          },
          description: line.description,
          debit_amount: line.debit_amount,
          credit_amount: line.credit_amount,
        })) || [],
      })),
      total_count: journalEntries.length, // TODO: Implement proper count
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'public, max-age=300', // 5 minutes
      },
    });
  } catch (error) {
    console.error('Get journal entries error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request parameters',
            details: error.issues.map(issue => ({ 
              field: issue.path.join('.'), 
              message: issue.message 
            })),
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
        timestamp: new Date().toISOString(),
        request_id: crypto.randomUUID(),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate request data
    const validatedData = createJournalEntrySchema.parse(body);
    
    // Validate that debits equal credits
    const totalDebits = validatedData.lines.reduce((sum, line) => sum + line.debit_amount, 0);
    const totalCredits = validatedData.lines.reduce((sum, line) => sum + line.credit_amount, 0);
    
    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      return NextResponse.json(
        {
          error: {
            code: 'BALANCE_MISMATCH',
            message: 'Journal entry debits must equal credits',
            details: { totalDebits, totalCredits }
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Calculate total amount from lines (sum of debit amounts, which should equal credits)
    const totalAmount = validatedData.lines.reduce((sum, line) => sum + line.debit_amount, 0);

    // Create journal entry
    const { data: journalEntry, error } = await journalEntryService.createJournalEntry({
      ...validatedData,
      entry_date: new Date(validatedData.entry_date),
      entry_type: 'standard' as const,
      total_amount: totalAmount,
      lines: validatedData.lines.map((line, index) => ({
        ...line,
        description: line.description || 'Journal entry line',
        line_number: index + 1,
      })),
    });

    if (error || !journalEntry) {
      return NextResponse.json(
        {
          error: {
            code: 'BUSINESS_RULE_VIOLATION',
            message: error || 'Failed to create journal entry',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const response = {
      journal_entry: {
        id: journalEntry.id,
        entry_number: journalEntry.entry_number,
        description: journalEntry.description,
        entry_date: journalEntry.entry_date.toISOString().split('T')[0],
        total_amount: journalEntry.total_amount,
        status: 'draft',
        lines: journalEntry.lines?.map(line => ({
          id: line.id,
          account_id: line.account_id,
          description: line.description,
          debit_amount: line.debit_amount,
          credit_amount: line.credit_amount,
        })) || [],
      },
    };

    return NextResponse.json(response, {
      status: 201,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'no-cache, no-store',
      },
    });
  } catch (error) {
    console.error('Create journal entry error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.issues.map(issue => ({ 
              field: issue.path.join('.'), 
              message: issue.message 
            })),
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
        timestamp: new Date().toISOString(),
        request_id: crypto.randomUUID(),
      },
      { status: 500 }
    );
  }
}