-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability", "clarity-over-complexity"]
-- @standards: ["comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-23

-- Migration: Bulk import accounts RPC to avoid client-side RLS friction
-- Purpose: Provide a single SECURITY DEFINER entrypoint that validates org membership/role
--          and inserts many accounts safely with clear per-row results.

CREATE OR REPLACE FUNCTION public.bulk_import_accounts(
    p_organization_id UUID,
    p_rows JSONB
)
RETURNS TABLE (
    code TEXT,
    inserted BOOLEAN,
    message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    row JSONB;
    v_code TEXT;
    v_name TEXT;
    v_type public.account_type;
    v_currency TEXT;
    v_normal_balance TEXT;
    v_exists BOOLEAN;
BEGIN
    -- Require valid caller and membership with appropriate role
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'User not authenticated';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.user_organizations uo
        WHERE uo.organization_id = p_organization_id
          AND uo.user_id = auth.uid()
          AND uo.role IN ('owner','admin','accountant')
          AND uo.is_active = true
    ) THEN
        RAISE EXCEPTION 'Insufficient permissions for organization %', p_organization_id;
    END IF;

    IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION 'p_rows must be a JSON array';
    END IF;

    FOR row IN SELECT jsonb_array_elements(p_rows)
    LOOP
        v_code := trim((row->>'code'));
        v_name := trim((row->>'name'));
        v_currency := COALESCE(NULLIF(row->>'currency',''), 'GEL');

        -- Map type from text; allow common synonyms case-insensitively
        v_type := LOWER(COALESCE(row->>'account_type', row->>'accountType'))::public.account_type;

        IF v_code IS NULL OR length(v_code) = 0 THEN
            code := NULL; inserted := false; message := 'Missing code'; RETURN NEXT;
            CONTINUE;
        END IF;
        IF v_name IS NULL OR length(v_name) = 0 THEN
            code := v_code; inserted := false; message := 'Missing name'; RETURN NEXT;
            CONTINUE;
        END IF;
        IF v_type IS NULL THEN
            code := v_code; inserted := false; message := 'Invalid account_type'; RETURN NEXT;
            CONTINUE;
        END IF;

        -- Determine normal balance by type
        v_normal_balance := CASE v_type
            WHEN 'asset' THEN 'debit'
            WHEN 'expense' THEN 'debit'
            ELSE 'credit'
        END;

        -- Check if already exists
        SELECT EXISTS (
            SELECT 1 FROM public.accounts a
            WHERE a.organization_id = p_organization_id AND a.code = v_code
        ) INTO v_exists;

        IF v_exists THEN
            code := v_code; inserted := false; message := 'Already exists'; RETURN NEXT;
            CONTINUE;
        END IF;

        BEGIN
            INSERT INTO public.accounts (
                code, name, account_type, organization_id, is_active, is_system, normal_balance, currency
            ) VALUES (
                v_code, v_name, v_type, p_organization_id, true, false, v_normal_balance, v_currency
            );
            code := v_code; inserted := true; message := 'Inserted'; RETURN NEXT;
        EXCEPTION WHEN OTHERS THEN
            code := v_code; inserted := false; message := 'Error: ' || SQLERRM; RETURN NEXT;
        END;
    END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.bulk_import_accounts(UUID, JSONB) TO authenticated;

COMMENT ON FUNCTION public.bulk_import_accounts IS 'Bulk import accounts with org-role check (owner/admin/accountant). SECURITY DEFINER; returns per-row result.';
