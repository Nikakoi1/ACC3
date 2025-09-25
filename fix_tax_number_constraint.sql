-- Fix tax_number unique constraint to allow multiple NULL values
-- and handle duplicates gracefully

-- First, drop the existing unique constraint and recreate it properly
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_tax_number_key;

-- Create a partial unique index that excludes NULL values
-- This allows multiple organizations with NULL tax_number but prevents duplicate non-NULL values
CREATE UNIQUE INDEX organizations_tax_number_unique_idx 
ON public.organizations (tax_number) 
WHERE tax_number IS NOT NULL AND tax_number != '';

-- Update the organization creation function to handle tax_number conflicts
CREATE OR REPLACE FUNCTION public.create_organization_with_details(
    p_name TEXT,
    p_name_ka TEXT DEFAULT NULL,
    p_legal_name TEXT DEFAULT NULL,
    p_tax_number TEXT DEFAULT NULL,
    p_business_type TEXT DEFAULT 'other',
    p_fiscal_year_start INTEGER DEFAULT 1,
    p_default_currency TEXT DEFAULT 'GEL',
    p_timezone TEXT DEFAULT 'Asia/Tbilisi',
    p_language_preference TEXT DEFAULT 'en',
    p_contact_info JSONB DEFAULT '{}',
    p_admin_user_id UUID DEFAULT auth.uid()
)
RETURNS TABLE(
    organization_id UUID,
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    new_org_id UUID;
    user_org_id UUID;
    normalized_tax_number TEXT;
BEGIN
    -- Validate input
    IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Organization name cannot be empty';
        RETURN;
    END IF;
    
    IF p_admin_user_id IS NULL THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Admin user ID is required';
        RETURN;
    END IF;
    
    -- Validate business type
    IF p_business_type NOT IN ('sole_proprietorship', 'partnership', 'llc', 'corporation', 'nonprofit', 'other') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid business type';
        RETURN;
    END IF;
    
    -- Validate currency (updated to include all supported currencies)
    IF p_default_currency NOT IN ('GEL', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'TRY') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid currency';
        RETURN;
    END IF;
    
    -- Validate language
    IF p_language_preference NOT IN ('en', 'ka') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid language preference';
        RETURN;
    END IF;
    
    -- Validate fiscal year start (1-12)
    IF p_fiscal_year_start < 1 OR p_fiscal_year_start > 12 THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Fiscal year start must be between 1 and 12';
        RETURN;
    END IF;
    
    -- Normalize tax number: trim and convert empty string to NULL
    normalized_tax_number := CASE 
        WHEN p_tax_number IS NULL OR trim(p_tax_number) = '' THEN NULL 
        ELSE trim(p_tax_number) 
    END;
    
    -- Check for duplicate tax number if provided
    IF normalized_tax_number IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.organizations WHERE tax_number = normalized_tax_number) THEN
            RETURN QUERY SELECT NULL::UUID, false, 'Tax number already exists. Please use a different tax number or leave it empty.';
            RETURN;
        END IF;
    END IF;
    
    BEGIN
        -- Create organization
        INSERT INTO public.organizations (
            name,
            name_ka,
            legal_name,
            tax_number,
            business_type,
            fiscal_year_start,
            default_currency,
            timezone,
            language_preference,
            contact_info,
            created_by
        )
        VALUES (
            trim(p_name),
            CASE WHEN p_name_ka IS NOT NULL THEN trim(p_name_ka) ELSE NULL END,
            CASE WHEN p_legal_name IS NOT NULL THEN trim(p_legal_name) ELSE NULL END,
            normalized_tax_number,
            p_business_type,
            p_fiscal_year_start,
            p_default_currency,
            p_timezone,
            p_language_preference,
            COALESCE(p_contact_info, '{}'),
            p_admin_user_id
        )
        RETURNING id INTO new_org_id;
        
        -- Add admin user to organization as owner
        INSERT INTO public.user_organizations (
            user_id,
            organization_id,
            role,
            is_active,
            is_primary
        )
        VALUES (
            p_admin_user_id,
            new_org_id,
            'owner',
            true,
            true
        );
        
        RETURN QUERY SELECT new_org_id, true, 'Organization created successfully';
        
    EXCEPTION
        WHEN unique_violation THEN
            IF SQLERRM LIKE '%tax_number%' THEN
                RETURN QUERY SELECT NULL::UUID, false, 'Tax number already exists. Please use a different tax number.';
            ELSE
                RETURN QUERY SELECT NULL::UUID, false, 'Duplicate data error: ' || SQLERRM;
            END IF;
        WHEN OTHERS THEN
            RETURN QUERY SELECT NULL::UUID, false, 'Error creating organization: ' || SQLERRM;
    END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.create_organization_with_details TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION public.create_organization_with_details IS 'Creates organization with full details and assigns owner role to user. Handles tax_number uniqueness properly. Uses SECURITY DEFINER to bypass RLS.';