-- Quick verification query - run this in Supabase SQL Editor
-- This will tell us if the functions exist and what the issue might be

-- Check if both functions exist
SELECT 
    'create_standard_financial_reports' as function_name,
    EXISTS(SELECT 1 FROM pg_proc WHERE proname = 'create_standard_financial_reports' AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) as exists
UNION ALL
SELECT 
    'create_default_translations' as function_name,
    EXISTS(SELECT 1 FROM pg_proc WHERE proname = 'create_default_translations' AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) as exists;

-- If functions don't exist, recreate them
-- Run the recreate-functions.sql script again
-- And then run the fix-translations-function.sql script