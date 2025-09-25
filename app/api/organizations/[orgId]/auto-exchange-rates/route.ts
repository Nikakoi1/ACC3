/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Security & Access Control, Data Reliability]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-24
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, validateOrganizationAccess } from '@/lib/supabase/server';

const patchSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ orgId: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const paramsResolved = await params;
    const orgId = paramsResolved.orgId;
    if (!orgId) {
      return NextResponse.json(
        {
          error: { code: 'VALIDATION_ERROR', message: 'Missing organization id' },
          request_id: requestId,
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request body',
            details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          },
          request_id: requestId,
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    // Require at least accountant role for this operation
    const access = await validateOrganizationAccess(orgId, 'accountant');
    if (!access.hasAccess) {
      return NextResponse.json(
        {
          error: { code: 'FORBIDDEN', message: access.error || 'Insufficient permissions' },
          request_id: requestId,
          timestamp: new Date().toISOString(),
        },
        { status: access.error === 'User not authenticated' ? 401 : 403 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('organizations')
      .update({ auto_exchange_rates: parsed.data.enabled })
      .eq('id', orgId)
      .select('id, auto_exchange_rates')
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          error: { code: 'UPDATE_FAILED', message: error?.message || 'Failed to update setting' },
          request_id: requestId,
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const org = data as unknown as { id: string; auto_exchange_rates: boolean };
    return NextResponse.json(
      {
        organization_id: org.id,
        auto_exchange_rates: org.auto_exchange_rates,
        request_id: requestId,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('PATCH /auto-exchange-rates error:', err);
    return NextResponse.json(
      {
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
        request_id: requestId,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
