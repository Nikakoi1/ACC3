# NBG Exchange Rates Edge Function

This Supabase Edge Function ingests daily exchange rates from the National Bank of Georgia (NBG) and stores them in `public.exchange_rates` for organizations using this app.

## Summary
- Runs daily at 06:00 Asia/Tbilisi (schedule configured in Supabase)
- Inserts rates only for currencies actually used by each organization (accounts + org base currency)
- Keeps 1 year of `source='nbg'` data (older entries are purged)
- Idempotent upserts via `public.insert_exchange_rates`
- Uses NBG response `date` as authoritative `rate_date` (to be applied in ingestion step)

## Source API
- JSON endpoint: https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/ka/json
- The response contains a `date` field such as `"2025-09-24T00:00:00.000Z"` which should be used as `rate_date` for all inserted rows.

Note: The function may use English endpoints for structural stability, but the authoritative `rate_date` must come from the response’s `date` value when available.

## Environment Variables
- `SUPABASE_URL` — your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — service role key for privileged access from the Edge Function
- `NBG_RATES_ENDPOINT` (optional) — override the NBG source URL. Recommended: `https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json`
- `NBG_RATES_LANG` (optional) — preferred language for built-in endpoints fallback, `en` (default) or `ka`.

## Manual Invocation
You can manually invoke the function and optionally specify a date:
- `GET /functions/v1/nbg_rates?date=YYYY-MM-DD`
- If `date` is omitted, today’s date is used.

Notes:
- When a `date` is provided, the function now tries both `.../json?date=YYYY-MM-DD` and plain `.../json` in case the API ignores or rejects the `date` parameter.
- If `NBG_RATES_ENDPOINT` is set, that URL is tried first (with and without `date` if present).

## Scheduling
Configure a daily schedule in Supabase at 06:00 Asia/Tbilisi.
- Cron example: `0 6 * * *`
- Ensure the schedule uses the Asia/Tbilisi timezone (set the function schedule timezone accordingly in Supabase dashboard).

Studio schedule step-by-step (recommended):

1) Open Supabase -> Functions -> Schedules (or "Edge Function" -> "Create schedule").
2) Click "New schedule" and set the name to `nbg_rates_daily`.
3) Set the cron expression to `0 6 * * *` and the timezone to `Asia/Tbilisi`.
4) Method: POST
5) URL: `https://<PROJECT>.functions.supabase.co/nbg_rates` (replace `<PROJECT>`)
6) Headers:
	- Content-Type: application/json
	- If you set CRON_SECRET in the function environment, add: `x-cron-secret: <CRON_SECRET_VALUE>`
7) Body: `{}` (or leave empty)
8) Save and enable the schedule. Monitor runs via `public.exchange_rate_jobs` table.

## Database Helpers
- Upsert helper: `public.insert_exchange_rates(rates jsonb, rate_date date, source text, org_id uuid)`
- Used currencies (added in migration 028): `public.get_used_currencies(org_id uuid)`
 - Retention: `public.purge_old_nbg_exchange_rates(cutoff_date date default current_date - interval '365 days', org_id uuid default null)`

## Security & RLS
- The Edge Function should use the `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS appropriately for ingestion.
- Ensure `GRANT EXECUTE` is granted for the required functions (insert and utilities) to `authenticated` if needed for testing. Migration 029 applies grants for `insert_exchange_rates` and tries for utility helpers.

## Observability
- Table `public.exchange_rate_jobs` (added in Migration 029) tracks function runs with status, counts, and attempted URLs. The function inserts a row on success and tries to log on error.

## Developer Tooling
- To avoid Deno imports breaking Next.js TS checks, we exclude `supabase/functions/**` in `tsconfig.json`.

## Organization toggle (optional)
- Column `organizations.auto_exchange_rates` (Migration 030) allows disabling automatic rates per org. The function skips orgs where this is `false`. Surface this as a toggle in Settings > Currencies if desired.

## Troubleshooting
- 404/500 from function: The function now reports all attempted NBG URLs and HTTP statuses in the error payload. Set `NBG_RATES_ENDPOINT` to the working URL `https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json`.
- 406/409 errors: verify function arguments and unique constraints `(from_currency, to_currency, rate_date, organization_id)`
- RLS issues: confirm service role usage and function grants
- Empty inserts: verify used currencies for the organization and the NBG response contents

Last updated: 2025-09-24

## Next Steps (Implementation Plan)
- Parse the response-level `date` from NBG and use it as `rate_date`
- Normalize units (e.g., quantity 100 → divide rate by 100)
- Insert direct pairs X→GEL; GEL→X will be derived via inverse when needed
