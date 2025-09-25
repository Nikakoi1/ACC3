--
-- Migration 029: NBG rates security and observability
-- Ensures EXECUTE privileges and introduces exchange_rate_jobs for basic run tracking
--

-- Grant EXECUTE on insert helper to authenticated (idempotent grant)
GRANT EXECUTE ON FUNCTION public.insert_exchange_rates(jsonb, date, text, uuid) TO authenticated;

-- Optional utilities grants (best-effort)
DO $$
BEGIN
  BEGIN
    GRANT EXECUTE ON FUNCTION public.get_used_currencies(uuid) TO authenticated;
  EXCEPTION WHEN undefined_function THEN
    -- ignore if not present yet
    NULL;
  END;
  BEGIN
    GRANT EXECUTE ON FUNCTION public.purge_old_nbg_exchange_rates(date, uuid) TO authenticated;
  EXCEPTION WHEN undefined_function THEN
    NULL;
  END;
END$$;

-- Observability table to track function runs
CREATE TABLE IF NOT EXISTS public.exchange_rate_jobs (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('success','error')),
  message TEXT,
  rate_date DATE,
  organizations_processed INTEGER,
  inserted_total INTEGER,
  attempts JSONB,
  function_version TEXT,
  source TEXT NOT NULL DEFAULT 'nbg'
);

COMMENT ON TABLE public.exchange_rate_jobs IS 'Tracks NBG exchange rates ingestion runs for observability and troubleshooting.';

ALTER TABLE public.exchange_rate_jobs ENABLE ROW LEVEL SECURITY;

-- Read-only access for authenticated users to view job runs
-- Some Postgres versions do not support CREATE POLICY IF NOT EXISTS;
-- use DROP IF EXISTS followed by CREATE to keep behavior idempotent.
DROP POLICY IF EXISTS exchange_rate_jobs_select_policy ON public.exchange_rate_jobs;
CREATE POLICY exchange_rate_jobs_select_policy ON public.exchange_rate_jobs
  FOR SELECT
  TO authenticated
  USING (true);
