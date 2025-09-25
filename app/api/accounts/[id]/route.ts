/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { accountService } from '@/lib/services/accountService';
import { z } from 'zod';

const updateAccountSchema = z.object({
  name: z.string().min(1, 'Account name is required').max(255).optional(),
  name_ka: z.string().max(255).optional(),
  parent_id: z.string().uuid().optional(),
  description: z.string().max(500).optional(),
  description_ka: z.string().max(500).optional(),
  is_active: z.boolean().optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: accountId } = await params;
    
    if (!accountId || typeof accountId !== 'string') {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Account ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    
    // Validate request data
    const validatedData = updateAccountSchema.parse(body);
    
    // Update account
    const { data: account, error } = await accountService.updateAccount(accountId, {
      ...validatedData,
      updated_at: new Date()
    });

    if (error || !account) {
      return NextResponse.json(
        {
          error: {
            code: 'BUSINESS_RULE_VIOLATION',
            message: error || 'Failed to update account',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const response = {
      account: {
        id: account.id,
        code: account.code,
        name: account.name,
        name_ka: account.name_ka,
        account_type: account.account_type,
        parent_id: account.parent_id,
        is_active: account.is_active,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'no-cache, no-store',
      },
    });
  } catch (error) {
    console.error('Update account error:', error);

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