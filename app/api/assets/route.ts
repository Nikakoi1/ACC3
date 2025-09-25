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
import { Asset } from '@/lib/types/asset';
import { z } from 'zod';

const getAssetsSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  status: z.enum(['active', 'disposed', 'inactive', 'under_construction', 'fully_depreciated']).optional(),
  category: z.string().optional(),
  location: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      status: url.searchParams.get('status'),
      category: url.searchParams.get('category'),
      location: url.searchParams.get('location'),
      limit: url.searchParams.get('limit'),
      offset: url.searchParams.get('offset'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getAssetsSchema.parse(filteredParams);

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

    // Get assets
    const filters: any = {};
    if (validatedParams.category) filters.category = validatedParams.category;
    if (validatedParams.status) filters.status = validatedParams.status;
    if (validatedParams.location) filters.location = validatedParams.location;
    if (validatedParams.limit) filters.limit = validatedParams.limit;
    if (validatedParams.offset) filters.offset = validatedParams.offset;

    const { data: assets, error } = await assetService.getAssets(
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
      assets: assets.map((asset: Asset) => ({
        id: asset.id,
        asset_number: asset.asset_number,
        name: asset.name,
        description: asset.description,
        category: asset.category,
        acquisition_date: asset.acquisition_date,
        original_cost: asset.original_cost,
        current_book_value: asset.current_book_value,
        accumulated_depreciation: asset.accumulated_depreciation,
        depreciation_method: asset.depreciation_method,
        useful_life_years: asset.useful_life_years,
        salvage_value: asset.salvage_value,
        status: asset.status,
        location: asset.location,
      })),
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Get assets error:', error);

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

    // Create asset
    const { data: asset, error } = await assetService.createAsset(body);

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

    if (!asset) {
      return NextResponse.json(
        {
          error: {
            code: 'CREATION_FAILED',
            message: 'Failed to create asset',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      asset: {
        id: asset.id,
        asset_number: asset.asset_number,
        name: asset.name,
        description: asset.description,
        category: asset.category,
        acquisition_date: asset.acquisition_date,
        original_cost: asset.original_cost,
        current_book_value: asset.current_book_value,
        accumulated_depreciation: asset.accumulated_depreciation,
        depreciation_method: asset.depreciation_method,
        useful_life_years: asset.useful_life_years,
        salvage_value: asset.salvage_value,
        status: asset.status,
        location: asset.location,
      },
    };

    return NextResponse.json(response, {
      status: 201,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
      },
    });
  } catch (error) {
    console.error('Create asset error:', error);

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