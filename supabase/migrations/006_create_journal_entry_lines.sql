-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["double-entry-integrity", "data-reliability", "audit-trails"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "90%-test-coverage"]
-- @last-updated: 2025-09-21

-- Migration: Create journal_entry_lines table
-- Individual debit and credit lines for journal entries
-- Enforces double-entry bookkeeping rules

-- Create journal_entry_lines table
CREATE TABLE IF NOT EXISTS public.journal_entry_lines (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE CASCADE NOT NULL,
    account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT NOT NULL,
    description TEXT CHECK (description IS NULL OR length(description) <= 255),
    description_ka TEXT CHECK (description_ka IS NULL OR length(description_ka) <= 255),
    debit_amount DECIMAL(15,2) DEFAULT 0 NOT NULL CHECK (debit_amount >= 0),
    credit_amount DECIMAL(15,2) DEFAULT 0 NOT NULL CHECK (credit_amount >= 0),
    line_order INTEGER DEFAULT 1 NOT NULL CHECK (line_order > 0),
    reference TEXT CHECK (reference IS NULL OR length(reference) <= 100),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure exactly one of debit or credit is non-zero
    CONSTRAINT journal_entry_lines_debit_or_credit CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR 
        (debit_amount = 0 AND credit_amount > 0)
    ),
    
    -- Ensure reasonable precision for accounting (max 2 decimal places)
    CONSTRAINT journal_entry_lines_debit_precision CHECK (
        debit_amount = ROUND(debit_amount, 2)
    ),
    CONSTRAINT journal_entry_lines_credit_precision CHECK (
        credit_amount = ROUND(credit_amount, 2)
    ),
    
    -- Unique line order within journal entry
    CONSTRAINT journal_entry_lines_order_unique UNIQUE (journal_entry_id, line_order)
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS journal_entry_lines_journal_entry_id_idx ON public.journal_entry_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS journal_entry_lines_account_id_idx ON public.journal_entry_lines(account_id);
CREATE INDEX IF NOT EXISTS journal_entry_lines_line_order_idx ON public.journal_entry_lines(line_order);
CREATE INDEX IF NOT EXISTS journal_entry_lines_debit_amount_idx ON public.journal_entry_lines(debit_amount) WHERE debit_amount > 0;
CREATE INDEX IF NOT EXISTS journal_entry_lines_credit_amount_idx ON public.journal_entry_lines(credit_amount) WHERE credit_amount > 0;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_journal_entry_lines_updated_at
    BEFORE UPDATE ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to update journal entry totals when lines change
CREATE OR REPLACE FUNCTION public.update_journal_entry_totals()
RETURNS TRIGGER AS $$
DECLARE
    je_id UUID;
    total_debits DECIMAL(15,2);
    total_credits DECIMAL(15,2);
BEGIN
    -- Determine which journal entry to update
    IF TG_OP = 'DELETE' THEN
        je_id := OLD.journal_entry_id;
    ELSE
        je_id := NEW.journal_entry_id;
    END IF;
    
    -- Calculate new totals
    SELECT 
        COALESCE(SUM(debit_amount), 0),
        COALESCE(SUM(credit_amount), 0)
    INTO total_debits, total_credits
    FROM public.journal_entry_lines
    WHERE journal_entry_id = je_id;
    
    -- Update journal entry total_amount (use the larger of debits or credits)
    UPDATE public.journal_entries
    SET total_amount = GREATEST(total_debits, total_credits)
    WHERE id = je_id;
    
    -- Return appropriate record
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Create triggers to update journal entry totals
CREATE TRIGGER update_journal_entry_totals_on_insert
    AFTER INSERT ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.update_journal_entry_totals();

CREATE TRIGGER update_journal_entry_totals_on_update
    AFTER UPDATE ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.update_journal_entry_totals();

CREATE TRIGGER update_journal_entry_totals_on_delete
    AFTER DELETE ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.update_journal_entry_totals();

-- Create function to validate account organization matches journal entry
CREATE OR REPLACE FUNCTION public.validate_account_organization()
RETURNS TRIGGER AS $$
DECLARE
    je_org_id UUID;
    account_org_id UUID;
BEGIN
    -- Get organization IDs
    SELECT organization_id INTO je_org_id
    FROM public.journal_entries
    WHERE id = NEW.journal_entry_id;
    
    SELECT organization_id INTO account_org_id
    FROM public.accounts
    WHERE id = NEW.account_id;
    
    -- Ensure they match
    IF je_org_id != account_org_id THEN
        RAISE EXCEPTION 'Account must belong to the same organization as the journal entry';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate account organization
CREATE TRIGGER validate_account_organization_trigger
    BEFORE INSERT OR UPDATE ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.validate_account_organization();

-- Create function to copy reversed journal entry lines
CREATE OR REPLACE FUNCTION public.copy_journal_entry_lines_for_reversal(
    source_journal_entry_id UUID,
    target_journal_entry_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    lines_copied INTEGER := 0;
    source_line RECORD;
BEGIN
    -- Copy all lines from source to target with amounts flipped
    FOR source_line IN
        SELECT account_id, description, description_ka, debit_amount, credit_amount, line_order, reference
        FROM public.journal_entry_lines
        WHERE journal_entry_id = source_journal_entry_id
        ORDER BY line_order
    LOOP
        INSERT INTO public.journal_entry_lines (
            journal_entry_id,
            account_id,
            description,
            description_ka,
            debit_amount,
            credit_amount,
            line_order,
            reference
        ) VALUES (
            target_journal_entry_id,
            source_line.account_id,
            source_line.description,
            source_line.description_ka,
            source_line.credit_amount, -- Flip: credits become debits
            source_line.debit_amount,  -- Flip: debits become credits
            source_line.line_order,
            source_line.reference
        );
        
        lines_copied := lines_copied + 1;
    END LOOP;
    
    RETURN lines_copied;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to get trial balance
CREATE OR REPLACE FUNCTION public.get_trial_balance(
    organization_id UUID,
    as_of_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    account_id UUID,
    account_code TEXT,
    account_name TEXT,
    account_name_ka TEXT,
    account_type public.account_type,
    debit_balance DECIMAL(15,2),
    credit_balance DECIMAL(15,2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        a.id as account_id,
        a.code as account_code,
        a.name as account_name,
        a.name_ka as account_name_ka,
        a.account_type,
        CASE 
            WHEN a.normal_balance = 'debit' THEN
                COALESCE(SUM(jel.debit_amount) - SUM(jel.credit_amount), 0)
            ELSE 0
        END as debit_balance,
        CASE 
            WHEN a.normal_balance = 'credit' THEN
                COALESCE(SUM(jel.credit_amount) - SUM(jel.debit_amount), 0)
            ELSE 0
        END as credit_balance
    FROM public.accounts a
    LEFT JOIN public.journal_entry_lines jel ON a.id = jel.account_id
    LEFT JOIN public.journal_entries je ON jel.journal_entry_id = je.id
    WHERE a.organization_id = get_trial_balance.organization_id
    AND a.is_active = true
    AND (je.id IS NULL OR (je.status = 'posted' AND je.entry_date <= as_of_date))
    GROUP BY a.id, a.code, a.name, a.name_ka, a.account_type, a.normal_balance
    HAVING COALESCE(SUM(jel.debit_amount), 0) != COALESCE(SUM(jel.credit_amount), 0)
    ORDER BY a.code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to get account transactions
CREATE OR REPLACE FUNCTION public.get_account_transactions(
    account_id UUID,
    start_date DATE DEFAULT NULL,
    end_date DATE DEFAULT NULL,
    limit_rows INTEGER DEFAULT 100
)
RETURNS TABLE (
    journal_entry_id UUID,
    entry_number TEXT,
    entry_date DATE,
    description TEXT,
    debit_amount DECIMAL(15,2),
    credit_amount DECIMAL(15,2),
    running_balance DECIMAL(15,2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        je.id as journal_entry_id,
        je.entry_number,
        je.entry_date,
        COALESCE(jel.description, je.description) as description,
        jel.debit_amount,
        jel.credit_amount,
        SUM(
            CASE WHEN a.normal_balance = 'debit' 
                 THEN jel.debit_amount - jel.credit_amount
                 ELSE jel.credit_amount - jel.debit_amount
            END
        ) OVER (ORDER BY je.entry_date, je.created_at, jel.line_order) as running_balance
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON jel.journal_entry_id = je.id
    JOIN public.accounts a ON jel.account_id = a.id
    WHERE jel.account_id = get_account_transactions.account_id
    AND je.status = 'posted'
    AND (start_date IS NULL OR je.entry_date >= start_date)
    AND (end_date IS NULL OR je.entry_date <= end_date)
    ORDER BY je.entry_date DESC, je.created_at DESC, jel.line_order
    LIMIT limit_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.journal_entry_lines TO authenticated;
GRANT EXECUTE ON FUNCTION public.copy_journal_entry_lines_for_reversal TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_trial_balance TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_transactions TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.journal_entry_lines IS 'Individual debit/credit lines for journal entries in double-entry bookkeeping';
COMMENT ON COLUMN public.journal_entry_lines.debit_amount IS 'Debit amount (must be 0 if credit_amount > 0)';
COMMENT ON COLUMN public.journal_entry_lines.credit_amount IS 'Credit amount (must be 0 if debit_amount > 0)';
COMMENT ON COLUMN public.journal_entry_lines.line_order IS 'Display order within journal entry';
COMMENT ON FUNCTION public.get_trial_balance IS 'Generates trial balance report for organization';
COMMENT ON FUNCTION public.get_account_transactions IS 'Returns transaction history for specific account';
COMMENT ON FUNCTION public.copy_journal_entry_lines_for_reversal IS 'Copies lines with amounts flipped for reversal entries';