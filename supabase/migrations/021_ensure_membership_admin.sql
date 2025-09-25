-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-23

-- Migration: Ensure user membership admin + align roles
-- Purpose: Guarantee the creating user has a membership row (role 'admin') for new orgs
--          and align the create_organization_with_details function with existing enum roles.

CREATE OR REPLACE FUNCTION public.ensure_user_membership_admin(
    p_organization_id UUID,
    p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_exists BOOLEAN;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'User not authenticated';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.user_organizations uo
        WHERE uo.user_id = p_user_id AND uo.organization_id = p_organization_id
    ) INTO v_exists;

    IF NOT v_exists THEN
        INSERT INTO public.user_organizations (
            user_id, organization_id, role, is_active, is_primary
        ) VALUES (
            p_user_id, p_organization_id, 'admin', true, true
        );
    ELSE
        -- Ensure active and set as primary
        UPDATE public.user_organizations
        SET is_active = true, is_primary = true, role = 'admin'
        WHERE user_id = p_user_id AND organization_id = p_organization_id;
    END IF;

    RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_user_membership_admin(UUID, UUID) TO authenticated;

-- Align organization creation function to use 'admin' instead of 'owner'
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
    normalized_tax_number TEXT;
BEGIN
    IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Organization name cannot be empty';
        RETURN;
    END IF;
    IF p_admin_user_id IS NULL THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Admin user ID is required';
        RETURN;
    END IF;
    IF p_business_type NOT IN ('sole_proprietorship', 'partnership', 'llc', 'corporation', 'nonprofit', 'other') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid business type';
        RETURN;
    END IF;
    IF p_default_currency NOT IN ('GEL', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'TRY') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid currency';
        RETURN;
    END IF;
    IF p_language_preference NOT IN ('en', 'ka') THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Invalid language preference';
        RETURN;
    END IF;
    IF p_fiscal_year_start < 1 OR p_fiscal_year_start > 12 THEN
        RETURN QUERY SELECT NULL::UUID, false, 'Fiscal year start must be between 1 and 12';
        RETURN;
    END IF;

    normalized_tax_number := CASE 
        WHEN p_tax_number IS NULL OR trim(p_tax_number) = '' THEN NULL 
        ELSE trim(p_tax_number) 
    END;

    IF normalized_tax_number IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.organizations WHERE tax_number = normalized_tax_number) THEN
            RETURN QUERY SELECT NULL::UUID, false, 'Tax number already exists. Please use a different tax number or leave it empty.';
            RETURN;
        END IF;
    END IF;

    BEGIN
        INSERT INTO public.organizations (
            name, name_ka, legal_name, tax_number, business_type, fiscal_year_start,
            default_currency, timezone, language_preference, contact_info, created_by
        ) VALUES (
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
        ) RETURNING id INTO new_org_id;

        -- Ensure membership as admin
        PERFORM public.ensure_user_membership_admin(new_org_id, p_admin_user_id);

        RETURN QUERY SELECT new_org_id, true, 'Organization created successfully';
    EXCEPTION
        WHEN unique_violation THEN
            IF SQLERRM LIKE '%tax_number%' THEN
                RETURN QUERY SELECT NULL::UUID, false, 'Tax number already exists. Please use a different tax number or leave it empty.';
            ELSE
                RETURN QUERY SELECT NULL::UUID, false, 'Duplicate data error: ' || SQLERRM;
            END IF;
        WHEN OTHERS THEN
            RETURN QUERY SELECT NULL::UUID, false, 'Error creating organization: ' || SQLERRM;
    END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.create_organization_with_details TO authenticated;

COMMENT ON FUNCTION public.ensure_user_membership_admin IS 'Ensures the current user is a member (admin) of the given organization and sets it primary.';
COMMENT ON FUNCTION public.create_organization_with_details IS 'Creates organization and ensures creator membership as admin. Security definer.';
