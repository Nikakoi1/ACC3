/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|backend]
 * @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [type safety, <200ms API response, comprehensive error handling]
 * @last-updated: 2025-09-24
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase';
import { TrialBalanceResponse } from '@/lib/types/accounting';

const trialBalanceSchema = z.object({
  organization_id: z.string().uuid(),
  date_from: z.string().date(),
  date_to: z.string().date(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organization_id, date_from, date_to } = trialBalanceSchema.parse(body);
    const supabase = createClient();
    const { data, error } = await supabase.rpc('trial_balance_period', {
      org_id: organization_id,
      date_from,
      date_to,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const accounts = (data || []).map((row: any) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      account_type: row.account_type,
      parent_id: row.parent_id,
      opening_balance: Number(row.opening_balance),
      period_debits: Number(row.period_debits),
      period_credits: Number(row.period_credits),
      closing_balance: Number(row.closing_balance),
    }));
    return NextResponse.json({ accounts } as TrialBalanceResponse);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
