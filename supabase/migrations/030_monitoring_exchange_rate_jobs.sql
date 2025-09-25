-- Migration 030: Monitoring view and alert helper for exchange_rate_jobs
-- Adds a convenient view to inspect the last run per source and a helper
-- function that returns alerts for failed or stale runs.

-- View: public.exchange_rate_job_last_run
-- Columns:
--  source                TEXT
--  last_id               BIGINT
--  last_created_at       TIMESTAMPTZ
--  last_started_at       TIMESTAMPTZ
--  last_finished_at      TIMESTAMPTZ
--  last_status           TEXT
--  last_message          TEXT
--  last_rate_date        DATE
--  last_organizations_processed INTEGER
--  last_inserted_total   INTEGER
--  last_attempts         JSONB
--  last_function_version TEXT
--  runs_since_last_success INTEGER  -- number of runs since the most recent success (0 if last run was success)

-- Wrap creation in a guard to avoid errors when the underlying table does not yet exist
DO $body$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'exchange_rate_jobs'
  ) THEN
    -- Create or replace the view
    EXECUTE $$
    CREATE OR REPLACE VIEW public.exchange_rate_job_last_run AS
    SELECT
      s.source,
      s.id AS last_id,
      s.created_at AS last_created_at,
      s.started_at AS last_started_at,
      s.finished_at AS last_finished_at,
      s.status AS last_status,
      s.message AS last_message,
      s.rate_date AS last_rate_date,
      s.organizations_processed AS last_organizations_processed,
      s.inserted_total AS last_inserted_total,
      s.attempts AS last_attempts,
      s.function_version AS last_function_version,
      COALESCE(recent.runs_since_success, 0) AS runs_since_last_success
    FROM (
      SELECT DISTINCT ON (source) *
      FROM public.exchange_rate_jobs
      ORDER BY source, created_at DESC
    ) s
    LEFT JOIN (
      -- Count runs since last successful run per source
      SELECT
        e.source,
        COUNT(*) - 1 AS runs_since_success
      FROM (
        SELECT *,
          SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) OVER (PARTITION BY source ORDER BY created_at DESC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) as cum_success_desc
        FROM public.exchange_rate_jobs
      ) e
      WHERE e.cum_success_desc = 0
      GROUP BY e.source
    ) recent
    ON recent.source = s.source;
    $$;

    EXECUTE $$
    COMMENT ON VIEW public.exchange_rate_job_last_run IS 'Shows latest exchange_rate_jobs row per source and runs_since_last_success metric.';
    $$;

    -- Create the alert function
    EXECUTE $create_fn$
    CREATE OR REPLACE FUNCTION public.get_exchange_rate_job_alerts(p_hours INT DEFAULT 24)
    RETURNS TABLE(
      source TEXT,
      last_status TEXT,
      last_created_at TIMESTAMPTZ,
      last_message TEXT,
      last_rate_date DATE,
      runs_since_last_success INTEGER,
      hours_since_last_success DOUBLE PRECISION,
      alert_reason TEXT
    ) LANGUAGE sql STABLE AS $fn$
    WITH last AS (
      SELECT * FROM public.exchange_rate_job_last_run
    ), last_success AS (
      SELECT source, MAX(created_at) AS last_success_at
      FROM public.exchange_rate_jobs WHERE status = 'success' GROUP BY source
    )
    SELECT
      l.source,
      l.last_status,
      l.last_created_at,
      l.last_message,
      l.last_rate_date,
      l.runs_since_last_success,
      EXTRACT(EPOCH FROM (now() - COALESCE(ls.last_success_at, l.last_created_at))) / 3600.0 AS hours_since_last_success,
      CASE
        WHEN l.last_status <> 'success' THEN 'last_run_failed'
        WHEN ls.last_success_at IS NULL AND EXTRACT(EPOCH FROM (now() - l.last_created_at))/3600.0 > p_hours THEN 'no_success_and_old'
        WHEN ls.last_success_at IS NOT NULL AND EXTRACT(EPOCH FROM (now() - ls.last_success_at))/3600.0 > p_hours THEN 'stale_success'
        ELSE NULL
      END AS alert_reason
    FROM last l
    LEFT JOIN last_success ls ON ls.source = l.source
    WHERE (
      l.last_status <> 'success'
      OR (ls.last_success_at IS NULL AND EXTRACT(EPOCH FROM (now() - l.last_created_at))/3600.0 > p_hours)
      OR (ls.last_success_at IS NOT NULL AND EXTRACT(EPOCH FROM (now() - ls.last_success_at))/3600.0 > p_hours)
    )
    ORDER BY l.source;
    $fn$;
    $create_fn$;

    EXECUTE $$
    COMMENT ON FUNCTION public.get_exchange_rate_job_alerts IS 'Return exchange rate job alerts for failures or stale successful runs (default 24 hours).';
    $$;

    -- Create optional index
    EXECUTE $$
    CREATE INDEX IF NOT EXISTS idx_exchange_rate_jobs_source_created_at ON public.exchange_rate_jobs (source, created_at DESC);
    $$;
  ELSE
    RAISE NOTICE 'public.exchange_rate_jobs not found; skipping monitoring view and function creation in migration 030.';
  END IF;
END
$body$;
