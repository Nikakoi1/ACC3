/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { assetService } from '@/lib/services/assetService';
import { DepreciationSchedule } from '@/lib/types/asset';
import { z } from 'zod';

const getDepreciationSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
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
    const { id: assetId } = await params;

    if (!assetId) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Asset ID is required',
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
      year: url.searchParams.get('year'),
      limit: url.searchParams.get('limit'),
      offset: url.searchParams.get('offset'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getDepreciationSchema.parse(filteredParams);

    // Get asset depreciation records  
    const { data: assetWithDepreciation, error } = await assetService.getAssetWithDepreciation(assetId);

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

    if (!assetWithDepreciation) {
      return NextResponse.json(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Asset not found',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 404 }
      );
    }

    // Apply filters to depreciation records
    let filteredRecords = assetWithDepreciation.depreciation_records;

    if (validatedParams.year) {
      filteredRecords = filteredRecords.filter((record: any) => 
        new Date(record.depreciation_date).getFullYear() === validatedParams.year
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
      asset_id: assetWithDepreciation.id,
      depreciation_records: filteredRecords.map((record: any) => ({
        id: record.id,
        asset_id: record.asset_id,
        depreciation_date: record.depreciation_date,
        depreciation_expense: record.depreciation_expense,
        accumulated_depreciation: record.accumulated_depreciation,
        book_value_after: record.book_value_after,
        period_months: record.period_months,
        journal_entry_id: record.journal_entry_id,
      })),
      summary: {
        total_depreciation: assetWithDepreciation.total_depreciation,
        accumulated_depreciation: assetWithDepreciation.accumulated_depreciation,
        current_book_value: assetWithDepreciation.current_book_value,
        last_depreciation_date: assetWithDepreciation.last_depreciation_date,
      }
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
    console.error('Get asset depreciation error:', error);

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