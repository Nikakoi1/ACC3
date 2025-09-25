/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend|api
 * @principles: Security & Access Control, Data Reliability
 * @standards: Authentication validation, Organization access control
 * @last-updated: 2025-09-24
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabaseClient } from '@/lib/supabase/client';
import { z } from 'zod';

const setupUserSchema = z.object({
  organizationName: z.string().min(1).optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { organizationName } = setupUserSchema.parse(body);

    // Check if user already has organizations
    const { data: existingOrgs, error: orgsError } = await supabaseClient
      .from('user_organizations')
      .select('organization_id, role')
      .eq('user_id', user.id);

    if (orgsError) {
      return NextResponse.json(
        { error: 'Failed to check existing organizations' },
        { status: 500 }
      );
    }

    if (existingOrgs && existingOrgs.length > 0) {
      // Get organization details
      const orgIds = existingOrgs.map((uo: any) => uo.organization_id);
      const { data: organizations, error: orgsDetailsError } = await supabaseClient
        .from('organizations')
        .select('id, name, business_id')
        .in('id', orgIds);

      if (orgsDetailsError) {
        return NextResponse.json(
          { error: 'Failed to fetch organization details' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        message: 'User already has organization access',
        organizations: organizations || []
      });
    }

    // Create a default organization for the user
    const defaultOrgName = organizationName || `${user.email?.split('@')[0]}'s Organization`;
    
    const { data: newOrg, error: createOrgError } = await supabaseClient
      .from('organizations')
      .insert({
        name: defaultOrgName,
        business_id: `ORG-${Date.now()}`,
        business_type: 'LLC',
        address: '',
        city: '',
        country: 'Georgia',
        created_by: user.id
      })
      .select()
      .single();

    if (createOrgError || !newOrg) {
      return NextResponse.json(
        { error: 'Failed to create organization', details: createOrgError?.message || 'No organization returned' },
        { status: 500 }
      );
    }

    // Link user to organization
    const { error: linkError } = await supabaseClient
      .from('user_organizations')
      .insert({
        user_id: user.id,
        organization_id: (newOrg as any).id,
        role: 'admin'
      });

    if (linkError) {
      return NextResponse.json(
        { error: 'Failed to link user to organization', details: linkError.message },
        { status: 500 }
      );
    }

    // Create basic chart of accounts
    const basicAccounts = [
      { code: '1001', name: 'Cash on hand', account_type: 'asset' },
      { code: '1002', name: 'Cash in bank', account_type: 'asset' },
      { code: '4001', name: 'Service Revenue', account_type: 'revenue' },
      { code: '5001', name: 'Office Expenses', account_type: 'expense' }
    ];

    const accountPromises = basicAccounts.map(account => 
      supabaseClient
        .from('accounts')
        .insert({
          ...account,
          organization_id: (newOrg as any).id,
          balance_sheet_category: account.account_type === 'asset' ? 'current_assets' : null,
          income_statement_category: account.account_type === 'revenue' ? 'operating_revenue' : 
                                   account.account_type === 'expense' ? 'operating_expenses' : null,
          normal_balance: ['asset', 'expense'].includes(account.account_type) ? 'debit' : 'credit',
          is_active: true,
          created_by: user.id
        })
    );

    await Promise.all(accountPromises);

    return NextResponse.json({
      message: 'User setup completed successfully',
      organization: {
        id: (newOrg as any).id,
        name: (newOrg as any).name,
        business_id: (newOrg as any).business_id
      }
    });

  } catch (error) {
    console.error('Setup user error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}