-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-23

-- Migration: Get active memberships for current user via SECURITY DEFINER
-- Purpose: Provide a reliable way for the client to fetch its own active memberships
--          immediately after membership ensure, avoiding transient RLS timing issues.

CREATE OR REPLACE FUNCTION public.get_active_user_memberships()
RETURNS TABLE (
  organization_id UUID,
  role TEXT,
  is_primary BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    uo.organization_id,
    uo.role::text,
    COALESCE(uo.is_primary, false) AS is_primary
  FROM public.user_organizations uo
  WHERE uo.user_id = auth.uid()
    AND uo.is_active = true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_user_memberships TO authenticated;

COMMENT ON FUNCTION public.get_active_user_memberships IS 'Returns active memberships for the current authenticated user (SECURITY DEFINER, restricted to auth.uid()).';
