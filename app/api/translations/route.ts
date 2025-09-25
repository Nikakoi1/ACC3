/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { translationService } from '@/lib/services/translationService';
import { Translation, CreateTranslationInput, UpdateTranslationInput } from '@/lib/types/translation';
import { z } from 'zod';

const getTranslationsSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  context: z.string().optional(),
  language: z.enum(['en', 'ka']).optional(),
  term_key: z.string().optional(),
  limit: z.coerce.number().min(1).max(1000).optional().default(100),
  offset: z.coerce.number().min(0).optional().default(0),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      context: url.searchParams.get('context'),
      language: url.searchParams.get('language'),
      term_key: url.searchParams.get('term_key'),
      limit: url.searchParams.get('limit'),
      offset: url.searchParams.get('offset'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getTranslationsSchema.parse(filteredParams);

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

    // Get translations - filter out undefined values for service call
    const filters: any = {};
    if (validatedParams.context) filters.context = validatedParams.context;
    if (validatedParams.term_key) filters.termKey = validatedParams.term_key;
    if (validatedParams.limit) filters.limit = validatedParams.limit;
    if (validatedParams.offset) filters.offset = validatedParams.offset;

    const { data: translations, error } = await translationService.getTranslations(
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

    // Filter by language if specified
    let filteredTranslations = translations;
    if (validatedParams.language) {
      // For simplicity, we return all translations but could filter client-side
      // The Translation type should contain both English and Georgian text
    }

    const response = {
      translations: filteredTranslations.map((translation: Translation) => ({
        id: translation.id,
        organization_id: translation.organization_id,
        term_key: translation.term_key,
        context: translation.context,
        english_text: translation.english_text,
        georgian_text: translation.georgian_text,
        category: translation.category,
        status: translation.status,
        is_system_default: translation.is_system_default,
        version: translation.version,
        created_at: translation.created_at,
        updated_at: translation.updated_at,
      })),
      pagination: {
        limit: validatedParams.limit,
        offset: validatedParams.offset,
        total: filteredTranslations.length,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'public, max-age=1800', // 30 minutes
      },
    });
  } catch (error) {
    console.error('Get translations error:', error);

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

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    // Update translation
    const { data: translation, error } = await translationService.updateTranslation(
      body.id,
      body as UpdateTranslationInput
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

    if (!translation) {
      return NextResponse.json(
        {
          error: {
            code: 'UPDATE_FAILED',
            message: 'Failed to update translation',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      translation: {
        id: translation.id,
        organization_id: translation.organization_id,
        term_key: translation.term_key,
        context: translation.context,
        english_text: translation.english_text,
        georgian_text: translation.georgian_text,
        category: translation.category,
        status: translation.status,
        is_system_default: translation.is_system_default,
        version: translation.version,
        updated_at: translation.updated_at,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
      },
    });
  } catch (error) {
    console.error('Update translation error:', error);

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

    // Create translation
    const { data: translation, error } = await translationService.createTranslation(
      body as CreateTranslationInput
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

    if (!translation) {
      return NextResponse.json(
        {
          error: {
            code: 'CREATION_FAILED',
            message: 'Failed to create translation',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      translation: {
        id: translation.id,
        organization_id: translation.organization_id,
        term_key: translation.term_key,
        context: translation.context,
        english_text: translation.english_text,
        georgian_text: translation.georgian_text,
        category: translation.category,
        status: translation.status,
        is_system_default: translation.is_system_default,
        version: translation.version,
        created_at: translation.created_at,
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
    console.error('Create translation error:', error);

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