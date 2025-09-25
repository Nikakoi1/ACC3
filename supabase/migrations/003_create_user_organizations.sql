-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create user_organizations table
-- Junction table for many-to-many relationship between users and organizations
-- Includes role-based access control for accounting permissions

-- Create enum for user roles
CREATE TYPE public.user_role AS ENUM ('admin', 'accountant', 'viewer');

-- Create user_organizations table
CREATE TABLE IF NOT EXISTS public.user_organizations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    role public.user_role NOT NULL DEFAULT 'viewer',
    permissions JSONB DEFAULT '{}' NOT NULL,
    invited_by UUID REFERENCES public.profiles(id),
    invited_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure unique user-organization combinations
    CONSTRAINT user_organizations_unique UNIQUE (user_id, organization_id)
);

-- Enable Row Level Security
ALTER TABLE public.user_organizations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_organizations
-- Users can view their own organization memberships
CREATE POLICY "user_organizations_select_own" ON public.user_organizations
    FOR SELECT
    USING (user_id = auth.uid());

-- Admins can view all memberships in their organizations
CREATE POLICY "user_organizations_select_admin" ON public.user_organizations
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id 
            FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role = 'admin'
        )
    );

-- Only admins can update user roles (except users can deactivate themselves)
CREATE POLICY "user_organizations_update_admin" ON public.user_organizations
    FOR UPDATE
    USING (
        organization_id IN (
            SELECT organization_id 
            FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role = 'admin'
        )
        OR (user_id = auth.uid() AND OLD.is_active = true AND NEW.is_active = false)
    )
    WITH CHECK (
        organization_id IN (
            SELECT organization_id 
            FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role = 'admin'
        )
        OR (user_id = auth.uid() AND NEW.is_active = false)
    );

-- Only admins can invite new users
CREATE POLICY "user_organizations_insert_admin" ON public.user_organizations
    FOR INSERT
    WITH CHECK (
        organization_id IN (
            SELECT organization_id 
            FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role = 'admin'
        )
    );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS user_organizations_user_id_idx ON public.user_organizations(user_id);
CREATE INDEX IF NOT EXISTS user_organizations_organization_id_idx ON public.user_organizations(organization_id);
CREATE INDEX IF NOT EXISTS user_organizations_role_idx ON public.user_organizations(role);
CREATE INDEX IF NOT EXISTS user_organizations_active_idx ON public.user_organizations(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS user_organizations_joined_at_idx ON public.user_organizations(joined_at);

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_user_organizations_updated_at
    BEFORE UPDATE ON public.user_organizations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to get user role in organization
CREATE OR REPLACE FUNCTION public.get_user_role_in_organization(
    user_id UUID,
    organization_id UUID
)
RETURNS public.user_role AS $$
DECLARE
    user_role_result public.user_role;
BEGIN
    SELECT role INTO user_role_result
    FROM public.user_organizations
    WHERE user_organizations.user_id = get_user_role_in_organization.user_id
    AND user_organizations.organization_id = get_user_role_in_organization.organization_id
    AND is_active = true;
    
    RETURN user_role_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to check if user has permission in organization
CREATE OR REPLACE FUNCTION public.user_has_permission(
    user_id UUID,
    organization_id UUID,
    required_permission TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    user_role_result public.user_role;
    user_permissions JSONB;
BEGIN
    SELECT role, permissions INTO user_role_result, user_permissions
    FROM public.user_organizations
    WHERE user_organizations.user_id = user_has_permission.user_id
    AND user_organizations.organization_id = user_has_permission.organization_id
    AND is_active = true;
    
    -- If no membership found, no permission
    IF user_role_result IS NULL THEN
        RETURN false;
    END IF;
    
    -- Admin has all permissions
    IF user_role_result = 'admin' THEN
        RETURN true;
    END IF;
    
    -- Check role-based permissions
    CASE required_permission
        WHEN 'read' THEN
            RETURN user_role_result IN ('admin', 'accountant', 'viewer');
        WHEN 'write' THEN
            RETURN user_role_result IN ('admin', 'accountant');
        WHEN 'admin' THEN
            RETURN user_role_result = 'admin';
        ELSE
            -- Check custom permissions in JSONB
            RETURN COALESCE(user_permissions->required_permission, 'false')::boolean;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to invite user to organization
CREATE OR REPLACE FUNCTION public.invite_user_to_organization(
    email TEXT,
    organization_id UUID,
    role public.user_role DEFAULT 'viewer',
    inviter_id UUID DEFAULT auth.uid()
)
RETURNS UUID AS $$
DECLARE
    target_user_id UUID;
    new_membership_id UUID;
BEGIN
    -- Validate inviter has admin role
    IF NOT public.user_has_permission(inviter_id, organization_id, 'admin') THEN
        RAISE EXCEPTION 'Only admins can invite users to organizations';
    END IF;
    
    -- Find user by email
    SELECT id INTO target_user_id FROM public.profiles WHERE profiles.email = invite_user_to_organization.email;
    
    IF target_user_id IS NULL THEN
        RAISE EXCEPTION 'User with email % not found', email;
    END IF;
    
    -- Check if user is already a member
    IF EXISTS (
        SELECT 1 FROM public.user_organizations 
        WHERE user_id = target_user_id 
        AND user_organizations.organization_id = invite_user_to_organization.organization_id
    ) THEN
        RAISE EXCEPTION 'User is already a member of this organization';
    END IF;
    
    -- Create membership
    INSERT INTO public.user_organizations (user_id, organization_id, role, invited_by, invited_at)
    VALUES (target_user_id, organization_id, role, inviter_id, NOW())
    RETURNING id INTO new_membership_id;
    
    RETURN new_membership_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.user_organizations TO authenticated;
GRANT USAGE ON TYPE public.user_role TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role_in_organization TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_permission TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_user_to_organization TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.user_organizations IS 'Junction table for user-organization relationships with role-based access control';
COMMENT ON TYPE public.user_role IS 'Enum defining user roles: admin (full access), accountant (read/write), viewer (read-only)';
COMMENT ON COLUMN public.user_organizations.permissions IS 'Additional custom permissions as JSON for fine-grained access control';
COMMENT ON FUNCTION public.get_user_role_in_organization IS 'Returns user role in specific organization';
COMMENT ON FUNCTION public.user_has_permission IS 'Checks if user has specific permission in organization';
COMMENT ON FUNCTION public.invite_user_to_organization IS 'Invites existing user to organization with specified role';