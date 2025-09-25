# Verify NBG Migrations and Monitoring View

This document explains how to verify that Migration 029 (exchange_rate_jobs table) is applied before Migration 030 (monitoring view and alert function), and how to re-run or apply guarded migrations safely.

1) Check if the table exists:

-- psql / SQL
SELECT to_regclass('public.exchange_rate_jobs') AS exists;

If result is NULL, migration 029 hasn't been applied. Apply migration 029 before proceeding.

2) Check migration files in your Supabase project's migrations table (if you use the Supabase migration table):

SELECT name, status, applied_at FROM supabase_migrations WHERE name LIKE '%nbg_rates%';

3) If migration 029 is applied but view/function missing, re-run migration 030 or run the guarded DO block directly.

-- Safe re-create for migration 030 (run as service role or DB admin):
-- This script will only create the view/function if the table exists.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'exchange_rate_jobs') THEN
    -- create or replace view and function here (copy contents from supabase/migrations/030_monitoring_exchange_rate_jobs.sql)
    RAISE NOTICE 'exchange_rate_jobs table exists. Please run migration 030 to create view/function.';
  ELSE
    RAISE NOTICE 'exchange_rate_jobs table does NOT exist. Apply migration 029 first.';
  END IF;
END$$;

4) Test the monitoring view/function:

-- Query last-run view
SELECT * FROM public.exchange_rate_job_last_run ORDER BY last_run DESC LIMIT 20;

-- Run alert helper (default last 24h)
SELECT * FROM public.get_exchange_rate_job_alerts();

5) If you see 'No rows returned' in the view, it's normal until the Edge Function runs and inserts rows into `exchange_rate_jobs`.

6) If you need to create a sample row for testing, see `supabase/scripts/nbg_test_invocation.md` for example INSERT and cleanup.

