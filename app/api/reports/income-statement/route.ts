/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Double-Entry Integrity]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { reportService } from '@/lib/services/reportService';
import { z } from 'zod';

const getIncomeStatementSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  start_date: z.string().datetime('Invalid start date format'),
  end_date: z.string().datetime('Invalid end date format'),
  include_zero_balances: z.coerce.boolean().optional().default(false),
  format: z.enum(['detailed', 'summary']).optional().default('detailed'),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      start_date: url.searchParams.get('start_date'),
      end_date: url.searchParams.get('end_date'),
      include_zero_balances: url.searchParams.get('include_zero_balances'),
      format: url.searchParams.get('format'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getIncomeStatementSchema.parse(filteredParams);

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

    if (!validatedParams.start_date || !validatedParams.end_date) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Start date and end date are required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Generate income statement
    const { data: incomeStatement, error } = await reportService.generateIncomeStatement(
      validatedParams.organization_id,
      new Date(validatedParams.start_date),
      new Date(validatedParams.end_date)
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

    if (!incomeStatement) {
      return NextResponse.json(
        {
          error: {
            code: 'GENERATION_FAILED',
            message: 'Failed to generate income statement',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      income_statement: {
        organization_id: incomeStatement.organization_id,
        period: incomeStatement.period,
        revenue: incomeStatement.revenue,
        expenses: incomeStatement.expenses,
        total_revenue: incomeStatement.total_revenue,
        total_expenses: incomeStatement.total_expenses,
        net_income: incomeStatement.net_income,
        gross_profit: incomeStatement.gross_profit,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch (error) {
    console.error('Generate income statement error:', error);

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