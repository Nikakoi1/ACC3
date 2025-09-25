-- Migration: Remove old create_default_chart_of_accounts function
-- File: 019_remove_old_chart_function.sql

-- Drop the old function that doesn't support currency
DROP FUNCTION IF EXISTS public.create_default_chart_of_accounts(UUID);

-- Add comment for documentation
COMMENT ON FUNCTION public.create_default_chart_of_accounts_with_currency IS 'Creates default chart of accounts with currency support. Replaced old create_default_chart_of_accounts function.';