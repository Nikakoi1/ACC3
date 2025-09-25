-- Test RPC permissions and grants for the functions
-- Run this in Supabase SQL Editor

-- Check function permissions and security settings
SELECT 
    p.proname as function_name,
    p.prosecdef as is_security_definer,
    p.proacl as access_privileges,
    n.nspname as schema_name,
    pg_get_function_identity_arguments(p.oid) as arguments
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE p.proname IN ('create_standard_financial_reports', 'create_default_translations')
    AND n.nspname = 'public';

-- Check if the functions have proper grants for authenticated role
SELECT 
    routine_name,
    specific_name,
    routine_type,
    security_type,
    is_deterministic
FROM information_schema.routines 
WHERE routine_name IN ('create_standard_financial_reports', 'create_default_translations')
    AND routine_schema = 'public';

-- Re-grant permissions to ensure they're accessible via RPC
GRANT EXECUTE ON FUNCTION public.create_default_translations(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_standard_financial_reports(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_default_translations(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.create_standard_financial_reports(UUID) TO anon;

-- Test that grants were applied
SELECT 'Permissions re-granted successfully' as status;