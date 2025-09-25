-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-23

-- Migration: Tax number availability check
-- Purpose: Provide a simple boolean check to see if a given tax number is available
--          (normalized the same way as creation: trim, empty => NULL). Returns true if available.

CREATE OR REPLACE FUNCTION public.is_tax_number_available(p_tax_number TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  normalized TEXT;
  exists_any BOOLEAN;
BEGIN
  normalized := CASE WHEN p_tax_number IS NULL OR trim(p_tax_number) = '' THEN NULL ELSE trim(p_tax_number) END;

  -- If NULL (empty input), treat as available since we allow null tax_number
  IF normalized IS NULL THEN
    RETURN true;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.organizations WHERE tax_number = normalized
  ) INTO exists_any;

  RETURN NOT exists_any;
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_tax_number_available(TEXT) TO authenticated;

COMMENT ON FUNCTION public.is_tax_number_available IS 'Returns true if provided tax number (trimmed, empty->NULL) is not used by any organization.';
