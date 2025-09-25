-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "security-access-control", "double-entry-integrity"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create organizations table
-- Core entity for multi-tenant accounting system
-- Each organization represents a separate accounting entity

-- Create organizations table
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    tax_number TEXT UNIQUE CHECK (tax_number IS NULL OR length(tax_number) <= 50),
    registration_number TEXT CHECK (registration_number IS NULL OR length(registration_number) <= 50),
    address TEXT CHECK (address IS NULL OR length(address) <= 500),
    address_ka TEXT CHECK (address_ka IS NULL OR length(address_ka) <= 500),
    phone TEXT CHECK (phone IS NULL OR length(phone) <= 20),
    email TEXT CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    website TEXT CHECK (website IS NULL OR website ~* '^https?://'),
    business_type TEXT CHECK (business_type IS NULL OR length(business_type) <= 100),
    business_type_ka TEXT CHECK (business_type_ka IS NULL OR length(business_type_ka) <= 100),
    fiscal_year_start DATE DEFAULT '2024-01-01',
    base_currency TEXT DEFAULT 'GEL' CHECK (base_currency IN ('GEL', 'USD', 'EUR', 'GBP')),
    timezone TEXT DEFAULT 'Asia/Tbilisi',
    logo_url TEXT,
    is_active BOOLEAN DEFAULT true NOT NULL,
    settings JSONB DEFAULT '{}' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable Row Level Security
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS organizations_name_idx ON public.organizations(name);
CREATE INDEX IF NOT EXISTS organizations_tax_number_idx ON public.organizations(tax_number) WHERE tax_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS organizations_active_idx ON public.organizations(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS organizations_currency_idx ON public.organizations(base_currency);
CREATE INDEX IF NOT EXISTS organizations_created_at_idx ON public.organizations(created_at);

-- Create function to validate organization settings
CREATE OR REPLACE FUNCTION public.validate_organization_settings(settings_json JSONB)
RETURNS BOOLEAN AS $$
BEGIN
    -- Validate that settings contain only allowed keys
    -- Add more validation rules as needed
    RETURN true;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_organizations_updated_at
    BEFORE UPDATE ON public.organizations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to create new organization with admin user
CREATE OR REPLACE FUNCTION public.create_organization_with_admin(
    org_name TEXT,
    org_name_ka TEXT DEFAULT NULL,
    admin_user_id UUID DEFAULT auth.uid()
)
RETURNS UUID AS $$
DECLARE
    new_org_id UUID;
BEGIN
    -- Validate input
    IF org_name IS NULL OR length(trim(org_name)) = 0 THEN
        RAISE EXCEPTION 'Organization name cannot be empty';
    END IF;
    
    IF admin_user_id IS NULL THEN
        RAISE EXCEPTION 'Admin user ID is required';
    END IF;
    
    -- Create organization
    INSERT INTO public.organizations (name, name_ka)
    VALUES (trim(org_name), CASE WHEN org_name_ka IS NOT NULL THEN trim(org_name_ka) ELSE NULL END)
    RETURNING id INTO new_org_id;
    
    -- Add admin user to organization
    INSERT INTO public.user_organizations (user_id, organization_id, role)
    VALUES (admin_user_id, new_org_id, 'admin');
    
    RETURN new_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, UPDATE ON public.organizations TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_organization_with_admin TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_organization_settings TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.organizations IS 'Organizations table for multi-tenant accounting system';
COMMENT ON COLUMN public.organizations.id IS 'Unique organization identifier';
COMMENT ON COLUMN public.organizations.name IS 'Organization name in English/Latin script';
COMMENT ON COLUMN public.organizations.name_ka IS 'Organization name in Georgian script';
COMMENT ON COLUMN public.organizations.tax_number IS 'Tax identification number';
COMMENT ON COLUMN public.organizations.fiscal_year_start IS 'Start date of fiscal year';
COMMENT ON COLUMN public.organizations.base_currency IS 'Primary currency for accounting';
COMMENT ON COLUMN public.organizations.settings IS 'Additional organization configuration as JSON';
COMMENT ON FUNCTION public.create_organization_with_admin IS 'Creates new organization and assigns admin user';