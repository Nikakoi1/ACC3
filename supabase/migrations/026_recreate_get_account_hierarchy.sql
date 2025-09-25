-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["double-entry-integrity", "data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "rls-policies"]
-- @last-updated: 2025-09-23

-- Migration: Recreate get_account_hierarchy function (if missing)
-- Purpose: Ensure the RPC public.get_account_hierarchy(organization_id UUID) exists
-- so the app can fetch hierarchical accounts via PostgREST.

-- Safety: Drop existing function if present to avoid conflicts
DROP FUNCTION IF EXISTS public.get_account_hierarchy(UUID);

-- Create function to get account hierarchy
CREATE OR REPLACE FUNCTION public.get_account_hierarchy(organization_id UUID)
RETURNS TABLE (
    id UUID,
    code TEXT,
    name TEXT,
    name_ka TEXT,
    account_type public.account_type,
    parent_id UUID,
    level INTEGER,
    path TEXT,
    has_children BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH RECURSIVE account_tree AS (
        -- Root accounts (no parent)
        SELECT 
            a.id,
            a.code,
            a.name,
            a.name_ka,
            a.account_type,
            a.parent_id,
            0 as level,
            a.code as path,
            EXISTS(SELECT 1 FROM public.accounts children WHERE children.parent_id = a.id) as has_children
        FROM public.accounts a
        WHERE a.parent_id IS NULL 
          AND a.organization_id = get_account_hierarchy.organization_id
          AND a.is_active = true
        
        UNION ALL
        
        -- Child accounts
        SELECT 
            a.id,
            a.code,
            a.name,
            a.name_ka,
            a.account_type,
            a.parent_id,
            at.level + 1,
            at.path || '-' || a.code as path,
            EXISTS(SELECT 1 FROM public.accounts children WHERE children.parent_id = a.id) as has_children
        FROM public.accounts a
        JOIN account_tree at ON a.parent_id = at.id
        WHERE a.is_active = true
    )
    SELECT * FROM account_tree ORDER BY path;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.get_account_hierarchy(UUID) TO authenticated;

-- Documentation
COMMENT ON FUNCTION public.get_account_hierarchy(UUID) IS 'Returns hierarchical account structure for an organization (by organization_id)';
