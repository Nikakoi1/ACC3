--
-- Migration 030: Organization-level toggle for automatic exchange rates
-- Adds a boolean column to organizations and sets default true
--

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS auto_exchange_rates BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_auto_exchange_rates_check CHECK (auto_exchange_rates IN (true, false));

COMMENT ON COLUMN public.organizations.auto_exchange_rates IS 'If false, the nbg_rates function will skip this organization during automatic ingestion.';
