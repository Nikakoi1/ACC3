-- Check if create_organization_with_details function exists
-- Run this in Supabase SQL Editor

SELECT 
    proname as function_name,
    pg_get_function_identity_arguments(oid) as arguments,
    prorettype::regtype as return_type,
    prosecdef as is_security_definer
FROM pg_proc 
WHERE proname = 'create_organization_with_details' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Also check what organization-related functions exist
SELECT 
    proname as function_name,
    pg_get_function_identity_arguments(oid) as arguments
FROM pg_proc 
WHERE proname LIKE '%organization%' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
ORDER BY proname;