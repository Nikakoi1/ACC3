-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["double-entry-integrity", "data-reliability", "audit-trails"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "90%-test-coverage"]
-- @last-updated: 2025-09-21

-- Migration: Create journal_entries table
-- Core accounting transaction table for double-entry bookkeeping
-- Each journal entry must have balanced debits and credits

-- Create enum for journal entry status
CREATE TYPE public.journal_entry_status AS ENUM ('draft', 'posted', 'reversed');

-- Create journal_entries table
CREATE TABLE IF NOT EXISTS public.journal_entries (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    entry_number TEXT NOT NULL CHECK (length(entry_number) >= 1 AND length(entry_number) <= 50),
    description TEXT NOT NULL CHECK (length(description) >= 1 AND length(description) <= 500),
    description_ka TEXT CHECK (description_ka IS NULL OR length(description_ka) <= 500),
    entry_date DATE NOT NULL,
    posting_date DATE,
    total_amount DECIMAL(15,2) NOT NULL CHECK (total_amount >= 0),
    status public.journal_entry_status DEFAULT 'draft' NOT NULL,
    reference_number TEXT CHECK (reference_number IS NULL OR length(reference_number) <= 100),
    source_document TEXT CHECK (source_document IS NULL OR length(source_document) <= 255),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_by UUID REFERENCES public.profiles(id) NOT NULL,
    posted_by UUID REFERENCES public.profiles(id),
    reversed_by UUID REFERENCES public.profiles(id),
    reversed_at TIMESTAMPTZ,
    reversal_reason TEXT CHECK (reversal_reason IS NULL OR length(reversal_reason) <= 255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure unique entry number within organization
    CONSTRAINT journal_entries_entry_number_org_unique UNIQUE (entry_number, organization_id),
    
    -- Posted entries must have posting_date and posted_by
    CONSTRAINT journal_entries_posted_validation CHECK (
        (status = 'posted' AND posting_date IS NOT NULL AND posted_by IS NOT NULL)
        OR (status != 'posted')
    ),
    
    -- Reversed entries must have reversal info
    CONSTRAINT journal_entries_reversed_validation CHECK (
        (status = 'reversed' AND reversed_by IS NOT NULL AND reversed_at IS NOT NULL)
        OR (status != 'reversed')
    )
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS journal_entries_organization_id_idx ON public.journal_entries(organization_id);
CREATE INDEX IF NOT EXISTS journal_entries_entry_date_idx ON public.journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS journal_entries_status_idx ON public.journal_entries(status);
CREATE INDEX IF NOT EXISTS journal_entries_created_by_idx ON public.journal_entries(created_by);
CREATE INDEX IF NOT EXISTS journal_entries_entry_number_idx ON public.journal_entries(entry_number);
CREATE INDEX IF NOT EXISTS journal_entries_posting_date_idx ON public.journal_entries(posting_date) WHERE posting_date IS NOT NULL;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_journal_entries_updated_at
    BEFORE UPDATE ON public.journal_entries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to generate next entry number
CREATE OR REPLACE FUNCTION public.generate_journal_entry_number(
    organization_id UUID,
    entry_date DATE DEFAULT CURRENT_DATE
)
RETURNS TEXT AS $$
DECLARE
    year_part TEXT;
    sequence_number INTEGER;
    entry_number TEXT;
BEGIN
    -- Extract year from entry date
    year_part := EXTRACT(YEAR FROM entry_date)::TEXT;
    
    -- Get next sequence number for this year and organization
    SELECT COALESCE(MAX(
        CASE 
            WHEN entry_number ~ ('^JE-' || year_part || '-[0-9]+$') 
            THEN SPLIT_PART(entry_number, '-', 3)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1
    INTO sequence_number
    FROM public.journal_entries
    WHERE journal_entries.organization_id = generate_journal_entry_number.organization_id;
    
    -- Format: JE-YYYY-NNNNNN (6-digit sequence)
    entry_number := 'JE-' || year_part || '-' || LPAD(sequence_number::TEXT, 6, '0');
    
    RETURN entry_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to validate journal entry balance
CREATE OR REPLACE FUNCTION public.validate_journal_entry_balance()
RETURNS TRIGGER AS $$
DECLARE
    total_debits DECIMAL(15,2);
    total_credits DECIMAL(15,2);
    balance_difference DECIMAL(15,2);
    line_count INTEGER;
BEGIN
    -- Get totals from journal entry lines
    SELECT 
        COALESCE(SUM(debit_amount), 0),
        COALESCE(SUM(credit_amount), 0),
        COUNT(*)
    INTO total_debits, total_credits, line_count
    FROM public.journal_entry_lines
    WHERE journal_entry_id = COALESCE(NEW.id, OLD.id);
    
    -- Calculate difference
    balance_difference := total_debits - total_credits;
    
    -- For INSERT/UPDATE operations
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        -- Update total_amount in journal entry
        NEW.total_amount := GREATEST(total_debits, total_credits);
        
        -- If trying to post, ensure balance
        IF NEW.status = 'posted' THEN
            IF line_count = 0 THEN
                RAISE EXCEPTION 'Cannot post journal entry without lines';
            END IF;
            
            IF ABS(balance_difference) > 0.01 THEN
                RAISE EXCEPTION 'Journal entry debits (%) must equal credits (%). Difference: %', 
                    total_debits, total_credits, balance_difference;
            END IF;
            
            -- Set posting date and user if not already set
            IF NEW.posting_date IS NULL THEN
                NEW.posting_date := CURRENT_DATE;
            END IF;
            
            IF NEW.posted_by IS NULL THEN
                NEW.posted_by := auth.uid();
            END IF;
        END IF;
        
        RETURN NEW;
    END IF;
    
    -- For DELETE operations, just return OLD
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate balance (will be applied after journal_entry_lines are created)
CREATE TRIGGER validate_journal_entry_balance_trigger
    BEFORE UPDATE ON public.journal_entries
    FOR EACH ROW 
    WHEN (NEW.status = 'posted' AND OLD.status != 'posted')
    EXECUTE FUNCTION public.validate_journal_entry_balance();

-- Create function to post journal entry
CREATE OR REPLACE FUNCTION public.post_journal_entry(
    journal_entry_id UUID,
    posting_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
    entry_status public.journal_entry_status;
    org_id UUID;
BEGIN
    -- Get current status and organization
    SELECT status, organization_id INTO entry_status, org_id
    FROM public.journal_entries
    WHERE id = journal_entry_id;
    
    -- Validate preconditions
    IF entry_status IS NULL THEN
        RAISE EXCEPTION 'Journal entry not found';
    END IF;
    
    IF entry_status != 'draft' THEN
        RAISE EXCEPTION 'Only draft journal entries can be posted';
    END IF;
    
    -- Check user permissions
    IF NOT public.user_has_permission(posting_user_id, org_id, 'write') THEN
        RAISE EXCEPTION 'User does not have permission to post journal entries';
    END IF;
    
    -- Update status to posted (trigger will validate balance)
    UPDATE public.journal_entries
    SET status = 'posted',
        posting_date = CURRENT_DATE,
        posted_by = posting_user_id
    WHERE id = journal_entry_id;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to reverse journal entry
CREATE OR REPLACE FUNCTION public.reverse_journal_entry(
    journal_entry_id UUID,
    reversal_reason TEXT,
    reversing_user_id UUID DEFAULT auth.uid()
)
RETURNS UUID AS $$
DECLARE
    original_entry public.journal_entries%ROWTYPE;
    reversal_entry_id UUID;
    reversal_entry_number TEXT;
BEGIN
    -- Get original entry
    SELECT * INTO original_entry
    FROM public.journal_entries
    WHERE id = journal_entry_id;
    
    -- Validate preconditions
    IF original_entry.id IS NULL THEN
        RAISE EXCEPTION 'Journal entry not found';
    END IF;
    
    IF original_entry.status != 'posted' THEN
        RAISE EXCEPTION 'Only posted journal entries can be reversed';
    END IF;
    
    -- Check user permissions
    IF NOT public.user_has_permission(reversing_user_id, original_entry.organization_id, 'write') THEN
        RAISE EXCEPTION 'User does not have permission to reverse journal entries';
    END IF;
    
    -- Generate reversal entry number
    reversal_entry_number := 'REV-' || original_entry.entry_number;
    
    -- Create reversal entry
    INSERT INTO public.journal_entries (
        entry_number,
        description,
        description_ka,
        entry_date,
        total_amount,
        status,
        reference_number,
        organization_id,
        created_by
    ) VALUES (
        reversal_entry_number,
        'REVERSAL: ' || original_entry.description,
        CASE WHEN original_entry.description_ka IS NOT NULL 
             THEN 'გაუქმება: ' || original_entry.description_ka 
             ELSE NULL END,
        CURRENT_DATE,
        original_entry.total_amount,
        'draft',
        'REVERSAL-' || original_entry.id::TEXT,
        original_entry.organization_id,
        reversing_user_id
    ) RETURNING id INTO reversal_entry_id;
    
    -- Mark original entry as reversed
    UPDATE public.journal_entries
    SET status = 'reversed',
        reversed_by = reversing_user_id,
        reversed_at = NOW(),
        reversal_reason = reverse_journal_entry.reversal_reason
    WHERE id = journal_entry_id;
    
    RETURN reversal_entry_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.journal_entries TO authenticated;
GRANT USAGE ON TYPE public.journal_entry_status TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_journal_entry_number TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_journal_entry TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.journal_entries IS 'Journal entries for double-entry bookkeeping transactions';
COMMENT ON TYPE public.journal_entry_status IS 'Journal entry lifecycle: draft -> posted -> reversed';
COMMENT ON COLUMN public.journal_entries.total_amount IS 'Total debit/credit amount (must be balanced)';
COMMENT ON COLUMN public.journal_entries.entry_number IS 'Unique sequential number within organization';
COMMENT ON FUNCTION public.generate_journal_entry_number IS 'Generates next sequential journal entry number';
COMMENT ON FUNCTION public.post_journal_entry IS 'Posts draft journal entry after validation';
COMMENT ON FUNCTION public.reverse_journal_entry IS 'Creates reversal entry and marks original as reversed';