/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { employeeService } from '@/lib/services/employeeService';
import { SalaryRecord } from '@/lib/types/employee';
import { z } from 'zod';

const getSalaryRecordsSchema = z.object({
  start_date: z.string().datetime().optional(),
  end_date: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
});

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: employeeId } = await params;

    if (!employeeId) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Employee ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    const queryParams = {
      start_date: url.searchParams.get('start_date'),
      end_date: url.searchParams.get('end_date'),
      limit: url.searchParams.get('limit'),
      offset: url.searchParams.get('offset'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getSalaryRecordsSchema.parse(filteredParams);

    // Get salary records
    const { data: salaryRecords, error } = await employeeService.getSalaryHistory(employeeId);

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

    // Apply filters if specified
    let filteredRecords = salaryRecords;
    
    if (validatedParams.start_date) {
      const startDate = new Date(validatedParams.start_date);
      filteredRecords = filteredRecords.filter(record => 
        new Date(record.pay_period_start) >= startDate
      );
    }

    if (validatedParams.end_date) {
      const endDate = new Date(validatedParams.end_date);
      filteredRecords = filteredRecords.filter(record => 
        new Date(record.pay_period_end) <= endDate
      );
    }

    // Apply pagination
    if (validatedParams.offset) {
      filteredRecords = filteredRecords.slice(validatedParams.offset);
    }

    if (validatedParams.limit) {
      filteredRecords = filteredRecords.slice(0, validatedParams.limit);
    }

    const response = {
      salary_records: filteredRecords.map((record: SalaryRecord) => ({
        id: record.id,
        employee_id: record.employee_id,
        pay_period_start: record.pay_period_start,
        pay_period_end: record.pay_period_end,
        gross_pay: record.gross_pay,
        net_pay: record.net_pay,
        total_deductions: record.total_deductions,
        status: record.status,
        pay_date: record.pay_date,
        currency: record.currency,
      })),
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
    console.error('Get salary records error:', error);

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