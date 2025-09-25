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
import { GeneralLedgerResponse } from '@/lib/types/accounting';

const generalLedgerSchema = z.object({
  organization_id: z.string().uuid(),
  account_id: z.string().uuid(),
  date_from: z.string().date(),
  date_to: z.string().date(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organization_id, account_id, date_from, date_to } = generalLedgerSchema.parse(body);
    const supabase = createClient();
    const { data, error } = await supabase.rpc('general_ledger_drilldown', {
      org_id: organization_id,
      account_id,
      date_from,
      date_to,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const transactions = (data || []).map((row: any) => ({
      journal_entry_id: row.journal_entry_id,
      entry_date: row.entry_date,
      description: row.description,
      debit: Number(row.debit),
      credit: Number(row.credit),
      balance: Number(row.balance),
    }));
    return NextResponse.json({ transactions } as GeneralLedgerResponse);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
