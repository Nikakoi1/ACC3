-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["double-entry-integrity", "data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-21

-- Migration: Create accounts table (Chart of Accounts)
-- Core accounting entity with hierarchical structure
-- Supports standard accounting types and double-entry bookkeeping

-- Create enum for account types
CREATE TYPE public.account_type AS ENUM ('asset', 'liability', 'equity', 'revenue', 'expense');

-- Create accounts table
CREATE TABLE IF NOT EXISTS public.accounts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL CHECK (length(code) >= 1 AND length(code) <= 20 AND code ~ '^[A-Za-z0-9-]+$'),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT CHECK (description IS NULL OR length(description) <= 500),
    description_ka TEXT CHECK (description_ka IS NULL OR length(description_ka) <= 500),
    account_type public.account_type NOT NULL,
    parent_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    is_system BOOLEAN DEFAULT false NOT NULL, -- System accounts cannot be deleted
    balance_sheet_category TEXT CHECK (balance_sheet_category IS NULL OR length(balance_sheet_category) <= 100),
    normal_balance TEXT DEFAULT 'debit' CHECK (normal_balance IN ('debit', 'credit')) NOT NULL,
    tax_category TEXT CHECK (tax_category IS NULL OR length(tax_category) <= 100),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure unique code within organization
    CONSTRAINT accounts_code_org_unique UNIQUE (code, organization_id),
    
    -- Prevent circular references in hierarchy
    CONSTRAINT accounts_no_self_parent CHECK (id != parent_id)
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS accounts_organization_id_idx ON public.accounts(organization_id);
CREATE INDEX IF NOT EXISTS accounts_parent_id_idx ON public.accounts(parent_id);
CREATE INDEX IF NOT EXISTS accounts_code_idx ON public.accounts(code);
CREATE INDEX IF NOT EXISTS accounts_type_idx ON public.accounts(account_type);
CREATE INDEX IF NOT EXISTS accounts_active_idx ON public.accounts(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS accounts_normal_balance_idx ON public.accounts(normal_balance);

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_accounts_updated_at
    BEFORE UPDATE ON public.accounts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to validate account hierarchy
CREATE OR REPLACE FUNCTION public.validate_account_hierarchy()
RETURNS TRIGGER AS $$
BEGIN
    -- Prevent creating circular references
    IF NEW.parent_id IS NOT NULL THEN
        -- Check for circular reference using recursive CTE
        WITH RECURSIVE hierarchy_check AS (
            -- Start with the new parent
            SELECT parent_id, 1 as level
            FROM public.accounts 
            WHERE id = NEW.parent_id
            
            UNION ALL
            
            -- Recursively get parents
            SELECT a.parent_id, hc.level + 1
            FROM public.accounts a
            JOIN hierarchy_check hc ON a.id = hc.parent_id
            WHERE hc.level < 10 -- Prevent infinite loops
        )
        SELECT COUNT(*) INTO hierarchy_depth FROM hierarchy_check WHERE parent_id = NEW.id;
        
        IF hierarchy_depth > 0 THEN
            RAISE EXCEPTION 'Circular reference detected in account hierarchy';
        END IF;
        
        -- Ensure parent is in same organization
        IF NOT EXISTS (
            SELECT 1 FROM public.accounts 
            WHERE id = NEW.parent_id 
            AND organization_id = NEW.organization_id
        ) THEN
            RAISE EXCEPTION 'Parent account must be in the same organization';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate hierarchy
CREATE TRIGGER validate_account_hierarchy_trigger
    BEFORE INSERT OR UPDATE ON public.accounts
    FOR EACH ROW EXECUTE FUNCTION public.validate_account_hierarchy();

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
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to get account balance
CREATE OR REPLACE FUNCTION public.get_account_balance(
    account_id UUID,
    as_of_date DATE DEFAULT CURRENT_DATE
)
RETURNS DECIMAL(15,2) AS $$
DECLARE
    account_normal_balance TEXT;
    debit_total DECIMAL(15,2) := 0;
    credit_total DECIMAL(15,2) := 0;
    balance DECIMAL(15,2);
BEGIN
    -- Get account normal balance
    SELECT normal_balance INTO account_normal_balance
    FROM public.accounts
    WHERE id = account_id;
    
    -- Calculate totals from journal entry lines
    SELECT 
        COALESCE(SUM(debit_amount), 0),
        COALESCE(SUM(credit_amount), 0)
    INTO debit_total, credit_total
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON jel.journal_entry_id = je.id
    WHERE jel.account_id = get_account_balance.account_id
    AND je.entry_date <= as_of_date
    AND je.status = 'posted';
    
    -- Calculate balance based on normal balance
    IF account_normal_balance = 'debit' THEN
        balance := debit_total - credit_total;
    ELSE
        balance := credit_total - debit_total;
    END IF;
    
    RETURN balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.accounts TO authenticated;
GRANT USAGE ON TYPE public.account_type TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_hierarchy TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_balance TO authenticated;

-- Note: create_default_chart_of_accounts function moved to migration 016 with currency support

-- Add comments for documentation
COMMENT ON TABLE public.accounts IS 'Chart of Accounts with hierarchical structure for double-entry bookkeeping';
COMMENT ON TYPE public.account_type IS 'Standard accounting account types following double-entry principles';
COMMENT ON COLUMN public.accounts.normal_balance IS 'Normal balance side for this account type (debit/credit)';
COMMENT ON COLUMN public.accounts.is_system IS 'System accounts cannot be deleted by users';
COMMENT ON FUNCTION public.get_account_hierarchy IS 'Returns hierarchical account structure for an organization';
COMMENT ON FUNCTION public.get_account_balance IS 'Calculates account balance as of specific date';
COMMENT ON FUNCTION public.create_default_chart_of_accounts IS 'Creates standard chart of accounts for new organization';