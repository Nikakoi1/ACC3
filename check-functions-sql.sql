-- Query to check if the functions exist in the database
-- Run this in Supabase SQL Editor

-- Check if create_standard_financial_reports function exists
SELECT 
    proname as function_name,
    pg_get_function_identity_arguments(oid) as arguments,
    prorettype::regtype as return_type
FROM pg_proc 
WHERE proname = 'create_standard_financial_reports' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Check if create_default_translations function exists  
SELECT 
    proname as function_name,
    pg_get_function_identity_arguments(oid) as arguments,
    prorettype::regtype as return_type
FROM pg_proc 
WHERE proname = 'create_default_translations'
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Check all create functions in public schema
SELECT 
    proname as function_name,
    pg_get_function_identity_arguments(oid) as arguments
FROM pg_proc 
WHERE proname LIKE '%create%' 
    AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
ORDER BY proname;

-- Check if the required columns exist in tables
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns 
WHERE table_name IN ('translations', 'financial_reports')
    AND column_name IN ('is_system_term', 'requires_translation', 'template_config', 'is_system_report', 'is_active')
ORDER BY table_name, column_name;