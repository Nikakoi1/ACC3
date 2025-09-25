-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "security-access-control", "clarity-over-complexity"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-23

-- Utility functions to support exchange rate ingestion (NBG)

-- Returns distinct ISO currency codes used by an organization
-- Sources:
--  - Organization default/base currency
--  - Accounts.currency for the organization
-- Always includes 'GEL' baseline
CREATE OR REPLACE FUNCTION public.get_used_currencies(org_id UUID)
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  currencies TEXT[] := ARRAY['GEL'];
  org_curr TEXT;
  acct_currs TEXT[];
BEGIN
  -- Try to read default_currency; fallback to base_currency
  SELECT COALESCE((to_jsonb(o)->>'default_currency'), (to_jsonb(o)->>'base_currency'))
  INTO org_curr
  FROM public.organizations o
  WHERE o.id = org_id;

  IF org_curr IS NOT NULL AND org_curr ~ '^[A-Z]{3}$' THEN
    currencies := array_append(currencies, upper(org_curr));
  END IF;

  -- Append distinct account currencies
  SELECT ARRAY(SELECT DISTINCT upper(a.currency)
               FROM public.accounts a
               WHERE a.organization_id = org_id
                 AND a.currency IS NOT NULL
                 AND a.currency ~ '^[A-Za-z]{3}$')
  INTO acct_currs;

  IF acct_currs IS NOT NULL THEN
    currencies := currencies || acct_currs;
  END IF;

  -- Deduplicate
  SELECT ARRAY(SELECT DISTINCT unnest(currencies)) INTO currencies;

  RETURN currencies;
END;
$$;

COMMENT ON FUNCTION public.get_used_currencies(UUID) IS 'Returns distinct set of ISO currency codes used by an organization (includes GEL baseline and org default/base currency).';

-- Retention helper: purge old NBG exchange rates older than cutoff date
-- Deletes per-organization when org_id provided, otherwise all orgs
CREATE OR REPLACE FUNCTION public.purge_old_nbg_exchange_rates(
  cutoff_date DATE DEFAULT (CURRENT_DATE - INTERVAL '365 days'),
  org_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER := 0;
BEGIN
  IF org_id IS NULL THEN
    DELETE FROM public.exchange_rates
    WHERE source = 'nbg'
      AND rate_date < cutoff_date;
  ELSE
    DELETE FROM public.exchange_rates
    WHERE source = 'nbg'
      AND rate_date < cutoff_date
      AND organization_id = org_id;
  END IF;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.purge_old_nbg_exchange_rates(DATE, UUID) TO authenticated;

COMMENT ON FUNCTION public.purge_old_nbg_exchange_rates(DATE, UUID) IS 'Purges exchange_rates rows with source=nbg older than cutoff_date; optionally scoped to an organization.';
