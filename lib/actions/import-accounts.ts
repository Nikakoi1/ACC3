/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: ["clarity-over-complexity", "data-reliability", "security-access-control"]
 * @standards: ["comprehensive-error-handling", "type-safety"]
 * @last-updated: 2025-09-23
 */

'use server';

import { createServerSupabaseClient } from '@/lib/supabase/server';

type ImportAccountInput = {
  code: string;
  name: string;
  account_type?: string;
  accountType?: string; // legacy key support
  currency?: string;
};

type ImportAccountsResult = {
  success: boolean;
  message: string;
  importedCount: number;
};

export async function importAccountsAction(
  organizationId: string,
  accounts: ImportAccountInput[]
): Promise<ImportAccountsResult> {
  try {
    const supabase = await createServerSupabaseClient();

    let importedCount = 0;
    const errors: string[] = [];

    // Prepare rows
    const rows = accounts.map((a) => ({
      code: a.code,
      name: a.name,
      account_type: (a.account_type ?? a.accountType) as string,
      organization_id: organizationId,
      currency: a.currency || 'GEL',
      is_active: true,
    }));

    // Try RPC first to run under SECURITY DEFINER (bypasses client-side RLS friction)
    try {
      const payload = rows.map(r => ({
        code: r.code,
        name: r.name,
        account_type: r.account_type,
        currency: r.currency,
      }));

      const { data: rpcData, error: rpcError } = await supabase
        .rpc('bulk_import_accounts', {
          p_organization_id: organizationId,
          p_rows: payload as any,
        });

      if (!rpcError && Array.isArray(rpcData)) {
        const inserted = rpcData.filter((r: any) => r.inserted).length;
        const issues = rpcData.filter((r: any) => !r.inserted).map((r: any) => `${r.code ?? ''}: ${r.message}`);
        return {
          success: inserted > 0,
          message: issues.length ? `Imported ${inserted}. Issues: ${issues.join(' | ')}` : `Import successful (${inserted})`,
          importedCount: inserted,
        };
      }
      // If rpcError indicates missing function, fall through to direct insert
    } catch (e) {
      // Ignore and try direct inserts below
    }

    // Chunk inserts to avoid large payloads/timeouts
    const chunkSize = 100;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      try {
        const { data, error } = await supabase
          .from('accounts')
          .insert(chunk)
          .select('code');

        if (error) {
          errors.push(`Batch ${Math.floor(i / chunkSize) + 1}: ${error.message}`);
          continue;
        }
        importedCount += Array.isArray(data) ? data.length : 0;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unknown error';
        errors.push(`Batch ${Math.floor(i / chunkSize) + 1}: ${msg}`);
      }
    }

    return {
      success: importedCount > 0,
      message: errors.length > 0
        ? `Imported ${importedCount}. Issues: ${errors.join(' | ')}`
        : `Import successful (${importedCount})`,
      importedCount,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `Import failed: ${msg}`,
      importedCount: 0,
    };
  }
}