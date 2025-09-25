# NBG Rates: Test Invocation & Monitoring Helpers

This file contains quick ways to manually invoke the Edge Function and to insert a sample `exchange_rate_jobs` row for monitoring/testing.

## 1) curl (manual HTTP invocation)

Replace placeholders and run locally:

curl -X POST "https://<PROJECT>.functions.supabase.co/nbg_rates" \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: <CRON_SECRET>" \
  -d '{}'

This will trigger the function. Check `public.exchange_rate_jobs` for inserted run records.

## 2) psql / pg_net invocation (if `net` extension available)

-- Example: call the function via net.http_post
-- Replace <PROJECT> and <CRON_SECRET>

-- SELECT net.http_post(
--   'https://<PROJECT>.functions.supabase.co/nbg_rates',
--   jsonb_build_object('x-cron-secret', '<CRON_SECRET>')::text,
--   '{}'::text
-- );

## 3) Insert a fake job row (for monitoring view testing)

-- Use this to create a sample row that the monitoring view will surface.
-- Adjust organization_id to an existing org UUID in your DB.

INSERT INTO public.exchange_rate_jobs (
  created_at, started_at, finished_at, status, message, rate_date,
  organizations_processed, inserted_total, attempts, function_version, source
)
VALUES (
  now() - interval '1 hour',
  now() - interval '59 minutes',
  now() - interval '58 minutes',
  'success',
  'manual test',
  (current_date - 1),
  jsonb_build_array('00000000-0000-0000-0000-000000000000'),
  5,
  jsonb_build_array(jsonb_build_object('url','https://nbg.gov.ge','status',200)),
  'v1',
  'nbg'
);

-- Query the last run view (if migration 030 applied):
-- SELECT * FROM public.exchange_rate_job_last_run ORDER BY last_run DESC LIMIT 10;

## 4) Cleanup test rows

-- DELETE FROM public.exchange_rate_jobs WHERE message = 'manual test';


