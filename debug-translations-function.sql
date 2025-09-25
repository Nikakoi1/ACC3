-- Debug script to check what's wrong with create_default_translations function
-- Run this in Supabase SQL Editor to identify the issue

-- First, check the exact structure of the translations table
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'translations'
ORDER BY ordinal_position;

-- Try to create a minimal version of the function to see what fails
CREATE OR REPLACE FUNCTION public.test_create_default_translations(
    organization_id UUID
)
RETURNS TEXT AS $$
BEGIN
    -- Try a simple insert to see if the table structure is correct
    INSERT INTO public.translations (
        organization_id,
        term_key,
        context,
        english_text,
        georgian_text,
        category,
        is_system_term,
        requires_translation,
        is_active
    ) VALUES (
        organization_id,
        'test.key',
        'test',
        'Test English',
        'Test Georgian',
        'test',
        true,
        false,
        true
    );
    
    RETURN 'SUCCESS: Test insert worked';
EXCEPTION
    WHEN OTHERS THEN
        RETURN 'ERROR: ' || SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Test the function with a dummy UUID
SELECT test_create_default_translations('00000000-0000-0000-0000-000000000000');

-- Clean up the test
DELETE FROM public.translations WHERE term_key = 'test.key';
DROP FUNCTION IF EXISTS public.test_create_default_translations(UUID);