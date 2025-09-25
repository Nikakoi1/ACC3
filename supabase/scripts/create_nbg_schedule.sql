-- @constitution-meta
-- @version: 1.0.0
-- @context: [database|backend]
-- @principles: [security, clarity]
-- @standards: [safe, idempotent]
-- @last-updated: 2025-09-23

-- Script: create_nbg_schedule.sql
-- Purpose: Two safe options to schedule the `nbg_rates` edge function daily at 06:00 Asia/Tbilisi
-- Note: This file is documentation + SQL templates. Do NOT run the pg_cron section unless pg_cron & pg_net are installed.

-- ===== Option A: Supabase Studio or external scheduler (recommended)
-- 1) Create an HTTP schedule in Supabase Studio (or any external scheduler).
-- 2) Method: POST
-- 3) URL: https://<PROJECT>.functions.supabase.co/nbg_rates
-- 4) Headers: Content-Type: application/json
--    If you set CRON_SECRET env var in the function, include:
--      x-cron-secret: <CRON_SECRET_VALUE>
-- 5) Body: {} (empty JSON or omit)
-- 6) Timezone: Asia/Tbilisi
-- 7) Cron expression: 0 6 * * *
-- This approach keeps scheduling in the dashboard, no DB extensions required.

-- ===== Option B: SQL-based scheduling using pg_cron + pg_net (server-side, secret-less for service-role)
-- Pre-reqs:
--   - pg_cron extension installed in the project (not available in vanilla Supabase DB unless enabled by hosting provider)
--   - pg_net installed for outbound HTTP calls (optional if using pg_cron to call HTTP wrapper)
-- Security note:
--   - We avoid placing service_role keys in DB. Use the CRON_SECRET approach: set CRON_SECRET in the Edge Function environment and pass same value from pg_net HTTP call.
--   - Alternatively, create a secrets table with strict RLS and a SECURITY DEFINER wrapper; not covered here.

-- Example: create a secure HTTP call via pg_net to invoke the function with the x-cron-secret header.
-- Replace placeholders: <PROJECT>, <REGION> (if needed), <CRON_SECRET>

-- DO NOT RUN unless you have pg_net and pg_cron available and understand the security implications.

-- SELECT cron.schedule('nbg_rates_daily', '0 6 * * *', $$
--   SELECT net.http_post(
--     'https://<PROJECT>.functions.supabase.co/nbg_rates',
--     '{"content-type":"application/json","x-cron-secret":"<CRON_SECRET>"}',
--     '{}'::jsonb
--   );
-- $$, flags := 'timezone=Asia/Tbilisi');

-- Alternate pattern using pg_net.fetch (if available) and pg_cron:
-- SELECT cron.schedule('nbg_rates_daily', '0 6 * * *', $$
--   SELECT (pg_sleep(0), NULL) FROM (
--     SELECT 1 WHERE (SELECT net.http_post(
--       'https://<PROJECT>.functions.supabase.co/nbg_rates',
--       jsonb_build_object('x-cron-secret','<CRON_SECRET>')::text,
--       '{}'::text
--     )) IS NOT NULL
--   ) t;
-- $$, flags := 'timezone=Asia/Tbilisi');

-- ===== Manual SQL to create a lightweight wrapper job table + insert (safe)
-- This creates a tiny table to record that the schedule exists (for audit), but does NOT call the function.
-- Use this when you prefer to manage the schedule outside DB but still track expected schedules.

CREATE TABLE IF NOT EXISTS public.scheduled_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  cron_expr text NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  last_scheduled_at timestamptz NULL,
  created_at timestamptz DEFAULT now()
);

INSERT INTO public.scheduled_jobs (name, cron_expr, timezone)
SELECT 'nbg_rates_daily', '0 6 * * *', 'Asia/Tbilisi'
WHERE NOT EXISTS (
  SELECT 1 FROM public.scheduled_jobs WHERE name = 'nbg_rates_daily'
);

-- ===== Quick test invocation (psql) to POST with header
-- Using pg_net.fetch (if present) - just an example. Replace placeholders and run in a safe environment.
-- SELECT net.http_post('https://<PROJECT>.functions.supabase.co/nbg_rates',
--   jsonb_build_object('x-cron-secret','<CRON_SECRET>')::text, '{}');

-- ===== Quick manual curl test (run locally):
-- curl -X POST "https://<PROJECT>.functions.supabase.co/nbg_rates" -H "Content-Type: application/json" -H "x-cron-secret: <CRON_SECRET>" -d '{}'

-- ===== Cleanup note
-- If you later remove the schedule, delete the row from public.scheduled_jobs and remove pg_cron job via cron.unschedule('nbg_rates_daily')

-- End of file
