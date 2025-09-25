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

const getAccountsSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  parent_id: z.string().uuid().optional(),
  account_type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']).optional(),
  is_active: z.coerce.boolean().optional(),
  include_balances: z.coerce.boolean().optional(),
});

const createAccountSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  code: z.string().min(1, 'Account code is required').max(20),
  name: z.string().min(1, 'Account name is required').max(255),
  name_ka: z.string().max(255).optional(),
  account_type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']),
  parent_id: z.string().uuid().optional(),
  description: z.string().max(500).optional(),
  description_ka: z.string().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const queryParams = {
      organization_id: url.searchParams.get('organization_id'),
      parent_id: url.searchParams.get('parent_id'),
      account_type: url.searchParams.get('account_type'),
      is_active: url.searchParams.get('is_active'),
      include_balances: url.searchParams.get('include_balances'),
    };

    // Remove null values
    const filteredParams = Object.fromEntries(
      Object.entries(queryParams).filter(([_, value]) => value !== null)
    );

    const validatedParams = getAccountsSchema.parse(filteredParams);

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

    // Get all accounts for organization (simpler approach for now)
    const { data: accounts, error } = await accountService.getChartOfAccounts(validatedParams.organization_id);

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

    // Filter by account type if specified
    const filteredAccounts = validatedParams.account_type
      ? accounts.filter(account => account.account_type === validatedParams.account_type)
      : accounts;

    // Filter by active status if specified
    const finalAccounts = validatedParams.is_active !== undefined
      ? filteredAccounts.filter(account => account.is_active === validatedParams.is_active)
      : filteredAccounts;

    // Build response with optional balances
    const response = {
      accounts: finalAccounts.map(account => ({
        id: account.id,
        code: account.code,
        name: account.name,
        name_ka: account.name_ka,
        account_type: account.account_type,
        parent_id: account.parent_id,
        is_active: account.is_active,
        ...(validatedParams.include_balances && {
          balance: {
            debit: account.current_balance || 0,
            credit: 0, // TODO: Implement proper debit/credit balance calculation
            net: account.current_balance || 0,
          }
        })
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
    console.error('Get accounts error:', error);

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
    const validatedData = createAccountSchema.parse(body);
    
    // Create account with defaults
    const normalBalance = validatedData.account_type === 'asset' || validatedData.account_type === 'expense' ? 'debit' : 'credit';
    
    const { data: account, error } = await accountService.createAccount({
      ...validatedData,
      normal_balance: normalBalance,
      currency: 'GEL', // Default currency, should be from organization settings
      is_active: true,
      tax_category: 'taxable',
      sort_order: 0,
      balance_sheet_category: 'current_assets',
      income_statement_category: 'operating_revenue',
      allow_manual_entries: true,
      require_reconciliation: false
    });

    if (error || !account) {
      return NextResponse.json(
        {
          error: {
            code: 'BUSINESS_RULE_VIOLATION',
            message: error || 'Failed to create account',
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
      status: 201,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'no-cache, no-store',
      },
    });
  } catch (error) {
    console.error('Create account error:', error);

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