-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["clarity-over-complexity", "data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "rls-policies"]
-- @last-updated: 2025-09-23

-- Migration 027: Align get_account_hierarchy return type with live schema
-- Problem: RPC public.get_account_hierarchy returned column 5 as TEXT from accounts.account_type
--          while the function signature declared public.account_type, causing 42804:
--          "structure of query does not match function result type".
-- Fix: Return account_type as TEXT (enum-agnostic) and cast within the query for portability.

-- Safety: Drop then recreate the function with the updated return type.
DROP FUNCTION IF EXISTS public.get_account_hierarchy(UUID);

CREATE OR REPLACE FUNCTION public.get_account_hierarchy(organization_id UUID)
RETURNS TABLE (
    id UUID,
    code TEXT,
    name TEXT,
    name_ka TEXT,
    account_type TEXT, -- changed from public.account_type to TEXT to avoid enum dependency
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
            a.account_type::text as account_type,
            a.parent_id,
            0 as level,
            a.code as path,
            EXISTS(SELECT 1 FROM public.accounts children WHERE children.parent_id = a.id) as has_children
        FROM public.accounts a
        WHERE a.parent_id IS NULL 
          AND a.organization_id = get_account_hierarchy.organization_id
          AND COALESCE(a.is_active, true) = true
        
        UNION ALL
        
        -- Child accounts
        SELECT 
            a.id,
            a.code,
            a.name,
            a.name_ka,
            a.account_type::text as account_type,
            a.parent_id,
            at.level + 1,
            at.path || '-' || a.code as path,
            EXISTS(SELECT 1 FROM public.accounts children WHERE children.parent_id = a.id) as has_children
        FROM public.accounts a
        JOIN account_tree at ON a.parent_id = at.id
        WHERE COALESCE(a.is_active, true) = true
    )
    SELECT * FROM account_tree ORDER BY path;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_account_hierarchy(UUID) TO authenticated;

COMMENT ON FUNCTION public.get_account_hierarchy(UUID) IS 'Returns hierarchical account structure for an organization (by organization_id). account_type is returned as TEXT for client portability.';

-- Refresh PostgREST schema cache so the new signature is immediately available
NOTIFY pgrst, 'reload schema';
