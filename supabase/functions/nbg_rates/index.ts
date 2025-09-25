/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [data-reliability, security-access-control, clarity-over-complexity]
 * @standards: [comprehensive-error-handling, query-optimization]
 * @last-updated: 2025-09-24
 */

// Supabase Edge Function (Deno) to fetch daily exchange rates from NBG and persist them
// Requirements:
// - Run daily at 06:00 Asia/Tbilisi
// - Keep only last 1 year of NBG-sourced rows (older rows purged)
// - Insert only currency pairs actually used by each organization

// Notes:
// - Uses insert_exchange_rates(rates JSONB, rate_date DATE, source_name TEXT, org_id UUID)
// - Stores direct pairs as <from = GEL, to = FOREIGN>, aligning with seed data pattern
// - Allows manual backfill by passing ?date=YYYY-MM-DD

// Deno runtime import for Supabase client
// deno-lint-ignore no-explicit-any
// @ts-ignore - Remote Deno import isn't resolvable by Node's tsc, but works in Edge runtime
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno';

// Minimal Deno global declaration for type-checking outside Edge runtime
// This avoids TS errors in Node-based tooling while being a no-op at runtime
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve?: (handler: (req: Request) => Response | Promise<Response>) => void;
} | undefined;

function getEnv(name: string): string | undefined {
  try {
    if (typeof Deno !== 'undefined' && Deno?.env?.get) return Deno.env.get(name);
    // Fallback for local type-checking environments
    // deno-lint-ignore no-explicit-any
    const proc = (globalThis as any)?.process;
    return proc?.env?.[name];
  } catch {
    return undefined;
  }
}

type NbgRate = {
  code?: string; // ISO 4217 (e.g., 'USD')
  currency?: string; // alt key
  curr?: string; // alt key
  rate?: number; // GEL per 1 unit of foreign currency
  rateFormated?: string; // alt
  quantity?: number; // sometimes provided (units)
  diff?: number;
  date?: string;
};

function envRequired(name: string): string {
  const v = getEnv(name);
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

function parseDateParam(url: URL): string | null {
  const d = url.searchParams.get('date');
  if (!d) return null;
  // Basic YYYY-MM-DD validation
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Invalid date format, expected YYYY-MM-DD');
  return d;
}

// Robust parser to map NBG JSON structures into Map<ISO, gelPerUnit>
function mapNbgRates(json: unknown): { gelPerUnit: Map<string, number>; rateDate: string | null } {
  const gelPerUnit = new Map<string, number>();
  let foundDate: string | null = null;
  const tryAdd = (code?: string | null, rate?: number | null, quantity?: number | null) => {
    if (!code) return;
    const c = code.toUpperCase();
    if (!/^[A-Z]{3}$/.test(c)) return;
    let r = typeof rate === 'number' ? rate : NaN;
    if (Number.isNaN(r)) return;
    // If quantity provided (e.g., 100 JPY), normalize to 1 unit
    const q = typeof quantity === 'number' && quantity > 0 ? quantity : 1;
    r = r / q;
    gelPerUnit.set(c, r);
  };

  // Case 1: Array response
  if (Array.isArray(json)) {
    // Sub-case A: Array of wrapper objects like { date, currencies: [...] }
    const first = json[0] as Record<string, unknown> | undefined;
    const looksWrapped = first && typeof first === 'object' && Array.isArray((first as any).currencies);
    if (looksWrapped) {
      for (const wrapper of json as Array<{ date?: string; currencies?: NbgRate[] }>) {
        if (!foundDate && typeof wrapper?.date === 'string') foundDate = wrapper.date;
        const arr = Array.isArray(wrapper?.currencies) ? (wrapper!.currencies as NbgRate[]) : [];
        for (const item of arr) {
          tryAdd(item.code ?? item.currency ?? item.curr ?? null, item.rate ?? null, item.quantity ?? null);
          // item.date may be a timestamp for the individual quote; prefer top-level date if present
        }
      }
      return { gelPerUnit, rateDate: toDateOnly(foundDate) };
    }
    // Sub-case B: Array of items directly with code/rate
    for (const item of json as NbgRate[]) {
      tryAdd(item.code ?? item.currency ?? item.curr ?? null, item.rate ?? null, item.quantity ?? null);
      if (!foundDate && typeof item?.date === 'string') foundDate = item.date;
    }
    return { gelPerUnit, rateDate: toDateOnly(foundDate) };
  }

  // Case 2: Array wrapped under known keys
  if (json && typeof json === 'object') {
    const obj = json as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (Array.isArray(val)) {
        for (const item of val as NbgRate[]) {
          tryAdd(item.code ?? item.currency ?? item.curr ?? null, item.rate ?? null, item.quantity ?? null);
          if (!foundDate && typeof (item as NbgRate)?.date === 'string') foundDate = ((item as NbgRate).date ?? null);
        }
      }
    }
  }

  return { gelPerUnit, rateDate: toDateOnly(foundDate) };
}

function toDateOnly(dateTime: string | null): string | null {
  if (!dateTime) return null;
  const m = dateTime.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

async function fetchNbgRates(requestedDate?: string): Promise<{ gelToForeign: Map<string, number>; rateDate: string | null; attempts: Array<{ url: string; status?: number }> }> {
  // Allow overriding endpoint via env for resiliency
  const overrideEndpoint = getEnv('NBG_RATES_ENDPOINT') || '';
  const preferLang = (getEnv('NBG_RATES_LANG') || 'en').toLowerCase(); // 'en' or 'ka'

  const addDate = (base: string) => {
    if (!requestedDate) return base;
    // If URL already contains a query string, append with &; otherwise use ?
    return base.includes('?') ? `${base}&date=${requestedDate}` : `${base}?date=${requestedDate}`;
  };

  // Candidate endpoints to try, most likely first
  const endpoints: string[] = [];
  if (overrideEndpoint) {
    endpoints.push(addDate(overrideEndpoint));
    // If override doesn't include 'date=', also try without date (some instances 404 on unknown params)
    if (!overrideEndpoint.includes('date=')) endpoints.push(overrideEndpoint);
  }

  // Known NBG variants (order matters)
  const base = 'https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies';
  const variants = [
    `${base}/${preferLang}/json`,
    `${base}/${preferLang}`,
    `${base}/json`,
    `${base}`,
    // Try language flips as fallbacks
    `${base}/ka/json`,
    `${base}/ka`,
    `${base}/en/json`,
    `${base}/en`,
  ];
  for (const v of variants) {
    // Try with date (if provided) and also without date to avoid 404s on unsupported params
    const withDate = addDate(v);
    if (!endpoints.includes(withDate)) endpoints.push(withDate);
    if (!endpoints.includes(v)) endpoints.push(v);
  }

  let lastError: unknown = null;
  let lastDate: string | null = null;
  const attempts: Array<{ url: string; status?: number; note?: string }> = [];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: {
          'accept': 'application/json',
          'user-agent': 'acc3-nbg-rates/1.0 (+https://example.local)'
        }
      });
      attempts.push({ url, status: res.status });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const { gelPerUnit, rateDate } = mapNbgRates(json);
      if (gelPerUnit.size > 0) {
        const gelToForeign = new Map<string, number>();
        for (const [code, gelPerOne] of gelPerUnit.entries()) {
          if (code === 'GEL') continue;
          if (gelPerOne > 0) gelToForeign.set(code, 1 / gelPerOne);
        }
  return { gelToForeign, rateDate: rateDate ?? lastDate, attempts: attempts.map(({ url, status }) => ({ url, status })) };
      }
      if (rateDate) lastDate = rateDate;
    } catch (err) {
      lastError = err;
    }
  }
  const msg = `Failed to fetch NBG rates. Attempts: ${attempts.map(a => `${a.url}${a.status ? ` [${a.status}]` : ''}`).join(' | ')}. Last error: ${String(lastError)}`;
  throw new Error(msg);
}

type Org = { id: string; default_currency: string | null; auto_exchange_rates?: boolean | null };

async function getOrganizations(supabase: ReturnType<typeof createClient>): Promise<Org[]> {
  const { data, error } = await supabase
    .from('organizations')
    .select('id, default_currency, auto_exchange_rates');
  if (error) throw error;
  return (data || []) as Org[];
}

async function getUsedCurrenciesForOrg(
  supabase: ReturnType<typeof createClient>,
  orgId: string,
  fallbackBase: string | null
): Promise<Set<string>> {
  try {
    const { data, error } = await supabase.rpc('get_used_currencies', { org_id: orgId });
    if (error) throw error;
    const arr = (data as string[] | null) ?? [];
    if (arr.length > 0) return new Set(arr.map((c) => c.toUpperCase()));
  } catch (_) {
    // Fallback to local query if RPC not available
    const set = new Set<string>();
    if (fallbackBase) set.add(fallbackBase.toUpperCase());
    set.add('GEL');
    const { data } = await supabase
      .from('accounts')
      .select('currency')
      .eq('organization_id', orgId)
      .not('currency', 'is', null);
    for (const row of (data as Array<{ currency: string | null }> | null) || []) {
      if (row?.currency) set.add(row.currency.toUpperCase());
    }
    return set;
  }
  // Default set just in case
  const s = new Set<string>();
  if (fallbackBase) s.add(fallbackBase.toUpperCase());
  s.add('GEL');
  return s;
}

async function upsertRatesForOrg(
  supabase: ReturnType<typeof createClient>,
  org: Org,
  rateDate: string,
  gelToForeign: Map<string, number>
) {
  const used = await getUsedCurrenciesForOrg(supabase, org.id, org.default_currency);

  // Build payload for insert_exchange_rates: pairs GEL->X for used X!=GEL with normalized inverted rate
  const ratesPayload: Array<{ from_currency: string; to_currency: string; rate: number }> = [];
  for (const code of used) {
    if (code === 'GEL') continue;
    const rate = gelToForeign.get(code);
    if (typeof rate === 'number' && rate > 0) {
      ratesPayload.push({ from_currency: 'GEL', to_currency: code, rate });
    }
  }

  if (ratesPayload.length === 0) {
    return { inserted: 0 };
  }

  const { data, error } = await supabase.rpc('insert_exchange_rates', {
    rates: ratesPayload as unknown as Record<string, unknown>[],
    rate_date: rateDate,
    source_name: 'nbg',
    org_id: org.id,
  });
  if (error) throw error;
  return { inserted: Number(data ?? 0) };
}

async function purgeOldNbg(supabase: ReturnType<typeof createClient>) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 365);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  // Prefer SQL helper if available for consistency and auditing
  try {
    const { error } = await supabase.rpc('purge_old_nbg_exchange_rates', { cutoff_date: cutoffStr, org_id: null });
    if (error) throw error;
    return;
  } catch (_) {
    // Fallback to direct delete if RPC missing
    const { error } = await supabase
      .from('exchange_rates')
      .delete()
      .lt('rate_date', cutoffStr)
      .eq('source', 'nbg');
    if (error) throw error;
  }
}

async function handler(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);

    // Optional hardening: require a shared secret when configured
    // If CRON_SECRET is set in the function's environment, all requests must include
    // the same value via the "x-cron-secret" header (or "cron_secret" query param).
    // This allows secure scheduling from SQL (pg_cron + pg_net) without storing service keys.
    const cronSecretEnv = getEnv('CRON_SECRET');
    if (cronSecretEnv) {
      const providedSecret = req.headers.get('x-cron-secret') || url.searchParams.get('cron_secret');
      if (providedSecret !== cronSecretEnv) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Unauthorized' }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        );
      }
    }
    const overrideDate = parseDateParam(url);
    const SUPABASE_URL = envRequired('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = envRequired('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

  const { gelToForeign, rateDate, attempts } = await fetchNbgRates(overrideDate ?? undefined);
    const dateStr = overrideDate ?? rateDate ?? new Date().toISOString().slice(0, 10);

    const orgs = await getOrganizations(supabase);
    const results: Array<{ org: string; inserted: number }> = [];
    for (const org of orgs) {
      // Optional org-level toggle: skip if disabled
      if (org.auto_exchange_rates === false) {
        results.push({ org: org.id, inserted: 0 });
        continue;
      }
      try {
        const { inserted } = await upsertRatesForOrg(supabase, org, dateStr, gelToForeign);
        results.push({ org: org.id, inserted });
      } catch (orgErr) {
        results.push({ org: org.id, inserted: 0 });
      }
    }

    // Purge retention
    await purgeOldNbg(supabase);

    // Observability: record success
    try {
      await supabase.from('exchange_rate_jobs').insert({
        status: 'success',
        message: 'nbg_rates completed',
        rate_date: dateStr,
        organizations_processed: results.length,
        inserted_total: results.reduce((a, b) => a + b.inserted, 0),
        attempts: attempts ?? null,
        function_version: '1.0.0',
        source: 'nbg'
      });
    } catch (_) { /* ignore logging errors */ }

    return new Response(
      JSON.stringify({ ok: true, rate_date: dateStr, organizations_processed: results.length, inserted_total: results.reduce((a, b) => a + b.inserted, 0) }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  } catch (error) {
    // Best-effort: attempt to log the error (requires Supabase client; we cannot instantiate here without env)
    try {
      const SUPABASE_URL = getEnv('SUPABASE_URL');
      const SUPABASE_SERVICE_ROLE_KEY = getEnv('SUPABASE_SERVICE_ROLE_KEY');
      if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
        const s = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
        await s.from('exchange_rate_jobs').insert({ status: 'error', message: String(error), source: 'nbg' });
      }
    } catch (_) { /* ignore logging errors */ }

    return new Response(JSON.stringify({ ok: false, error: String(error) }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
}

// Allow both GET (manual) and POST (scheduled) invocations
// In Deno deploy for Supabase Edge Functions, we expose via Deno.serve
// deno-lint-ignore no-explicit-any
export default function serve(req: Request): Promise<Response> | Response {
  return handler(req);
}

// Also support Deno.serve if available
// @ts-ignore - Deno global only exists in Edge runtime
// deno-lint-ignore no-undef
// deno-lint-ignore no-explicit-any
if (typeof Deno !== 'undefined' && (Deno as any).serve) {
  // @ts-ignore
  // deno-lint-ignore no-undef
  (Deno as any).serve((req: Request) => handler(req));
}
