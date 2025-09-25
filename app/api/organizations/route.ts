/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Security & Access Control, Data Reliability, Double-Entry Integrity]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { organizationService } from '@/lib/services/organizationService';
import { DEFAULT_ORGANIZATION_SETTINGS } from '@/lib/types/organization';
import { z } from 'zod';

const getOrganizationsSchema = z.object({
  user_id: z.string().uuid().optional(),
});

const createOrganizationSchema = z.object({
  name: z.string().min(1, 'Organization name is required').max(255),
  functional_currency: z.enum(['USD', 'EUR', 'GBP', 'GEL', 'RUB']),
  reporting_period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  reporting_period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const userId = url.searchParams.get('user_id');
    
    if (!userId) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'User ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Get user organizations
    const { data: userOrganizations, error } = await organizationService.getUserOrganizations(userId);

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
      organizations: userOrganizations.map(org => ({
        id: org.id,
        name: org.name,
        functional_currency: org.functional_currency,
        reporting_period_start: org.reporting_period_start.toISOString().split('T')[0],
        reporting_period_end: org.reporting_period_end.toISOString().split('T')[0],
        role: org.user_role,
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
    console.error('Get organizations error:', error);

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
    const validatedData = createOrganizationSchema.parse(body);
    
    // TODO: Get user_id from authentication context
    const userId = request.headers.get('x-user-id'); // Temporary - should come from JWT
    
    if (!userId) {
      return NextResponse.json(
        {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 401 }
      );
    }

    // Create organization
    const { data: organization, error } = await organizationService.createOrganization({
      name: validatedData.name,
      functional_currency: validatedData.functional_currency,
      reporting_period_start: new Date(validatedData.reporting_period_start),
      reporting_period_end: new Date(validatedData.reporting_period_end),
      created_by: userId,
      accounting_method: 'accrual',
      reporting_frequency: 'monthly',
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
    });

    if (error || !organization) {
      return NextResponse.json(
        {
          error: {
            code: 'BUSINESS_RULE_VIOLATION',
            message: error || 'Failed to create organization',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const response = {
      organization: {
        id: organization.id,
        name: organization.name,
        functional_currency: organization.functional_currency,
        reporting_period_start: organization.reporting_period_start.toISOString().split('T')[0],
        reporting_period_end: organization.reporting_period_end.toISOString().split('T')[0],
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
    console.error('Create organization error:', error);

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