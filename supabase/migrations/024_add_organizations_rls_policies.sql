-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["rls-policies", "comprehensive-error-handling"]
-- @last-updated: 2025-09-23

-- Migration: Add RLS policy for organizations SELECT
-- Purpose: Allow authenticated users to SELECT organizations where they have an active membership.

-- Ensure RLS is enabled (it already is in 002, but safe to ensure)
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Replace existing select policy if present
DROP POLICY IF EXISTS organizations_select_member ON public.organizations;
CREATE POLICY organizations_select_member ON public.organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_organizations uo
      WHERE uo.user_id = auth.uid()
        AND uo.organization_id = id
        AND uo.is_active = true
    )
  );

-- Grants are already present; with RLS this policy governs visibility
GRANT SELECT ON public.organizations TO authenticated;

COMMENT ON POLICY organizations_select_member ON public.organizations IS 'Users can read organizations where they are active members.';
