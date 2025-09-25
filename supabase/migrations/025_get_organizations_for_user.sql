-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["comprehensive-error-handling", "audit-trails", "rls-policies"]
-- @last-updated: 2025-09-23

-- Migration: Get organizations for current user (SECURITY DEFINER)
-- Purpose: Provide a reliable way to fetch organization details for the authenticated user
--          joining memberships and organizations under SECURITY DEFINER to avoid transient RLS gaps.

CREATE OR REPLACE FUNCTION public.get_organizations_for_user()
RETURNS TABLE (
  id UUID,
  name TEXT,
  name_ka TEXT,
  business_type TEXT,
  default_currency TEXT,
  language_preference TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    o.id,
    o.name,
    o.name_ka,
    o.business_type,
    COALESCE(to_jsonb(o)->>'default_currency', to_jsonb(o)->>'base_currency') AS default_currency,
    to_jsonb(o)->>'language_preference' AS language_preference
  FROM public.organizations o
  JOIN public.user_organizations uo ON uo.organization_id = o.id
  WHERE uo.user_id = auth.uid()
    AND uo.is_active = true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_organizations_for_user TO authenticated;

COMMENT ON FUNCTION public.get_organizations_for_user IS 'Returns organizations (id, name, localization and core fields) for the current authenticated user.';
