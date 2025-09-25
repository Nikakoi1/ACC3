-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["clarity-over-complexity", "data-reliability", "security-access-control"]
-- @standards: ["comprehensive-error-handling", "rls-policies", "migration-version-control"]
-- @last-updated: 2025-09-23

-- Purpose: Force PostgREST (Supabase) to reload its schema cache
-- Use this after creating or altering functions/tables to make RPCs available without restarting.

-- Check current search_path for diagnostics
SHOW search_path;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

-- Optionally reassign the schemas PostgREST exposes (usually 'public') and reload
-- SELECT set_config('pgrst.db_schemas', 'public', true);
-- NOTIFY pgrst, 'reload schema';

-- Verification utility: confirm function presence in pg_proc
-- SELECT proname, n.nspname FROM pg_proc p
-- JOIN pg_namespace n ON n.oid = p.pronamespace
-- WHERE proname IN ('get_account_hierarchy', 'get_organizations_for_user');
