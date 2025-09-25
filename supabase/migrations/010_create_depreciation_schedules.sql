-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "double-entry-integrity", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create depreciation schedules table
-- Tracks depreciation calculations and journal entries for assets
-- Required for automated depreciation processing and audit trails

-- =====================================
-- DEPRECIATION SCHEDULES TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.depreciation_schedules (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Period information
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    calculation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Depreciation amounts
    opening_book_value DECIMAL(15,2) NOT NULL CHECK (opening_book_value >= 0),
    depreciation_amount DECIMAL(15,2) NOT NULL CHECK (depreciation_amount >= 0),
    accumulated_depreciation DECIMAL(15,2) NOT NULL CHECK (accumulated_depreciation >= 0),
    closing_book_value DECIMAL(15,2) NOT NULL CHECK (closing_book_value >= 0),
    
    -- Calculation details
    depreciation_method TEXT NOT NULL CHECK (depreciation_method IN (
        'straight_line', 'declining_balance', 'sum_of_years', 'units_of_production'
    )),
    depreciation_rate DECIMAL(5,4) CHECK (depreciation_rate IS NULL OR (depreciation_rate > 0 AND depreciation_rate <= 1)),
    units_produced INTEGER CHECK (units_produced IS NULL OR units_produced >= 0),
    total_units_expected INTEGER CHECK (total_units_expected IS NULL OR total_units_expected > 0),
    
    -- Status and processing
    status TEXT NOT NULL DEFAULT 'calculated' CHECK (status IN (
        'calculated', 'approved', 'posted', 'reversed', 'cancelled'
    )),
    is_year_end BOOLEAN DEFAULT false NOT NULL,
    is_partial_period BOOLEAN DEFAULT false NOT NULL,
    
    -- Journal entry linking
    journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
    reversal_journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
    
    -- Approval workflow
    approved_date TIMESTAMPTZ,
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    posted_date TIMESTAMPTZ,
    posted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Additional metadata
    notes TEXT,
    calculation_details JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT depreciation_schedules_period_valid CHECK (period_start <= period_end),
    CONSTRAINT depreciation_schedules_book_value_valid CHECK (
        opening_book_value = closing_book_value + depreciation_amount
    ),
    CONSTRAINT depreciation_schedules_unique_period UNIQUE (asset_id, period_start, period_end),
    CONSTRAINT depreciation_schedules_units_consistency CHECK (
        (depreciation_method = 'units_of_production' AND units_produced IS NOT NULL AND total_units_expected IS NOT NULL) OR
        (depreciation_method != 'units_of_production')
    )
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.depreciation_schedules ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

CREATE INDEX IF NOT EXISTS depreciation_schedules_asset_id_idx ON public.depreciation_schedules(asset_id);
CREATE INDEX IF NOT EXISTS depreciation_schedules_organization_id_idx ON public.depreciation_schedules(organization_id);
CREATE INDEX IF NOT EXISTS depreciation_schedules_period_idx ON public.depreciation_schedules(period_start, period_end);
CREATE INDEX IF NOT EXISTS depreciation_schedules_status_idx ON public.depreciation_schedules(status);
CREATE INDEX IF NOT EXISTS depreciation_schedules_calculation_date_idx ON public.depreciation_schedules(calculation_date);
CREATE INDEX IF NOT EXISTS depreciation_schedules_journal_entry_idx ON public.depreciation_schedules(journal_entry_id) WHERE journal_entry_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS depreciation_schedules_year_end_idx ON public.depreciation_schedules(is_year_end) WHERE is_year_end = true;

-- =====================================
-- TRIGGERS
-- =====================================

-- Trigger to automatically update updated_at
CREATE TRIGGER update_depreciation_schedules_updated_at
    BEFORE UPDATE ON public.depreciation_schedules
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to generate depreciation schedule for an asset
CREATE OR REPLACE FUNCTION public.generate_depreciation_schedule(
    p_asset_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_units_produced INTEGER DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    asset_rec RECORD;
    opening_value DECIMAL(15,2);
    depreciation_amt DECIMAL(15,2);
    accumulated_amt DECIMAL(15,2);
    closing_value DECIMAL(15,2);
    schedule_id UUID;
    is_partial BOOLEAN;
    period_days INTEGER;
    year_days INTEGER;
BEGIN
    -- Get asset details with accounts
    SELECT a.*, acc.organization_id as org_id
    INTO asset_rec
    FROM public.assets a
    LEFT JOIN public.accounts acc ON a.asset_account_id = acc.id
    WHERE a.id = p_asset_id AND a.status = 'active';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Asset not found or not active: %', p_asset_id;
    END IF;
    
    -- Check if period overlaps with asset ownership
    IF asset_rec.purchase_date > p_period_end THEN
        RAISE EXCEPTION 'Asset purchase date is after the depreciation period';
    END IF;
    
    -- Get opening book value
    opening_value := public.get_asset_book_value(p_asset_id, p_period_start);
    
    -- Calculate depreciation amount based on method
    CASE asset_rec.depreciation_method
        WHEN 'straight_line' THEN
            -- Calculate for partial period if needed
            period_days := p_period_end - p_period_start + 1;
            year_days := CASE 
                WHEN EXTRACT(YEAR FROM p_period_start) = EXTRACT(YEAR FROM p_period_end) THEN
                    (DATE_TRUNC('year', p_period_start) + INTERVAL '1 year' - INTERVAL '1 day')::DATE - DATE_TRUNC('year', p_period_start)::DATE + 1
                ELSE 365
            END;
            
            is_partial := period_days < year_days;
            depreciation_amt := asset_rec.annual_depreciation * (period_days::DECIMAL / year_days::DECIMAL);
            
        WHEN 'declining_balance' THEN
            -- Double declining balance method
            depreciation_amt := opening_value * COALESCE(asset_rec.depreciation_rate, 2.0 / asset_rec.useful_life_years);
            is_partial := EXTRACT(MONTH FROM p_period_end - p_period_start) < 12;
            
        WHEN 'units_of_production' THEN
            IF p_units_produced IS NULL THEN
                RAISE EXCEPTION 'Units produced must be specified for units of production method';
            END IF;
            depreciation_amt := asset_rec.depreciable_amount * (p_units_produced::DECIMAL / asset_rec.custom_fields->>'total_units_expected')::DECIMAL;
            is_partial := false;
            
        ELSE
            RAISE EXCEPTION 'Unsupported depreciation method: %', asset_rec.depreciation_method;
    END CASE;
    
    -- Ensure depreciation doesn't exceed remaining depreciable amount
    depreciation_amt := LEAST(depreciation_amt, opening_value - asset_rec.salvage_value);
    depreciation_amt := GREATEST(depreciation_amt, 0);
    
    -- Calculate accumulated and closing values
    SELECT COALESCE(SUM(depreciation_amount), 0)
    INTO accumulated_amt
    FROM public.depreciation_schedules
    WHERE asset_id = p_asset_id AND status = 'posted' AND period_end <= p_period_end;
    
    accumulated_amt := accumulated_amt + depreciation_amt;
    closing_value := opening_value - depreciation_amt;
    
    -- Insert depreciation schedule
    INSERT INTO public.depreciation_schedules (
        asset_id,
        organization_id,
        period_start,
        period_end,
        opening_book_value,
        depreciation_amount,
        accumulated_depreciation,
        closing_book_value,
        depreciation_method,
        depreciation_rate,
        units_produced,
        total_units_expected,
        is_partial_period,
        is_year_end,
        calculation_details,
        created_by
    ) VALUES (
        p_asset_id,
        asset_rec.organization_id,
        p_period_start,
        p_period_end,
        opening_value,
        depreciation_amt,
        accumulated_amt,
        closing_value,
        asset_rec.depreciation_method,
        asset_rec.depreciation_rate,
        p_units_produced,
        (asset_rec.custom_fields->>'total_units_expected')::INTEGER,
        is_partial,
        EXTRACT(MONTH FROM p_period_end) = 12 AND EXTRACT(DAY FROM p_period_end) = 31,
        jsonb_build_object(
            'calculation_date', CURRENT_DATE,
            'period_days', period_days,
            'year_days', year_days,
            'asset_purchase_date', asset_rec.purchase_date,
            'useful_life_remaining_years', asset_rec.useful_life_years - EXTRACT(YEAR FROM AGE(p_period_end, asset_rec.purchase_date))
        ),
        auth.uid()
    ) RETURNING id INTO schedule_id;
    
    RETURN schedule_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create journal entry for depreciation
CREATE OR REPLACE FUNCTION public.create_depreciation_journal_entry(
    p_schedule_id UUID
)
RETURNS UUID AS $$
DECLARE
    schedule_rec RECORD;
    asset_rec RECORD;
    je_id UUID;
BEGIN
    -- Get schedule and asset details
    SELECT ds.*, a.name, a.asset_code, a.depreciation_expense_account_id, a.accumulated_depreciation_account_id
    INTO schedule_rec
    FROM public.depreciation_schedules ds
    JOIN public.assets a ON ds.asset_id = a.id
    WHERE ds.id = p_schedule_id AND ds.status = 'approved';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Depreciation schedule not found or not approved: %', p_schedule_id;
    END IF;
    
    IF schedule_rec.depreciation_expense_account_id IS NULL OR schedule_rec.accumulated_depreciation_account_id IS NULL THEN
        RAISE EXCEPTION 'Asset must have depreciation expense and accumulated depreciation accounts configured';
    END IF;
    
    -- Skip if no depreciation amount
    IF schedule_rec.depreciation_amount = 0 THEN
        UPDATE public.depreciation_schedules
        SET 
            status = 'posted',
            posted_date = NOW(),
            posted_by = auth.uid(),
            updated_at = NOW()
        WHERE id = p_schedule_id;
        
        RETURN NULL;
    END IF;
    
    -- Create journal entry
    INSERT INTO public.journal_entries (
        organization_id,
        description,
        entry_date,
        total_amount,
        status,
        created_by
    ) VALUES (
        schedule_rec.organization_id,
        format('Depreciation - %s (%s) - %s to %s', 
               schedule_rec.name, 
               schedule_rec.asset_code,
               schedule_rec.period_start::TEXT,
               schedule_rec.period_end::TEXT),
        schedule_rec.period_end,
        schedule_rec.depreciation_amount,
        'draft',
        auth.uid()
    ) RETURNING id INTO je_id;
    
    -- Create journal entry lines
    -- Debit: Depreciation Expense
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        debit_amount,
        credit_amount,
        line_order
    ) VALUES (
        je_id,
        schedule_rec.depreciation_expense_account_id,
        format('Depreciation expense - %s', schedule_rec.name),
        schedule_rec.depreciation_amount,
        0,
        1
    );
    
    -- Credit: Accumulated Depreciation
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        debit_amount,
        credit_amount,
        line_order
    ) VALUES (
        je_id,
        schedule_rec.accumulated_depreciation_account_id,
        format('Accumulated depreciation - %s', schedule_rec.name),
        0,
        schedule_rec.depreciation_amount,
        2
    );
    
    -- Link journal entry to depreciation schedule
    UPDATE public.depreciation_schedules
    SET 
        journal_entry_id = je_id,
        status = 'posted',
        posted_date = NOW(),
        posted_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_schedule_id;
    
    RETURN je_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate depreciation for all assets in a period
CREATE OR REPLACE FUNCTION public.generate_period_depreciation(
    p_organization_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_auto_post BOOLEAN DEFAULT false
)
RETURNS INTEGER AS $$
DECLARE
    asset_rec RECORD;
    schedule_id UUID;
    je_id UUID;
    schedules_created INTEGER := 0;
BEGIN
    -- Loop through all active assets
    FOR asset_rec IN 
        SELECT id, name, asset_code
        FROM public.assets
        WHERE organization_id = p_organization_id 
        AND status = 'active'
        AND purchase_date <= p_period_end
        AND (disposal_date IS NULL OR disposal_date > p_period_start)
    LOOP
        -- Skip if schedule already exists for this period
        IF EXISTS (
            SELECT 1 FROM public.depreciation_schedules
            WHERE asset_id = asset_rec.id
            AND period_start = p_period_start
            AND period_end = p_period_end
        ) THEN
            CONTINUE;
        END IF;
        
        -- Generate depreciation schedule
        BEGIN
            schedule_id := public.generate_depreciation_schedule(
                asset_rec.id,
                p_period_start,
                p_period_end
            );
            
            schedules_created := schedules_created + 1;
            
            -- Auto-approve and post if requested
            IF p_auto_post THEN
                UPDATE public.depreciation_schedules
                SET 
                    status = 'approved',
                    approved_date = NOW(),
                    approved_by = auth.uid()
                WHERE id = schedule_id;
                
                je_id := public.create_depreciation_journal_entry(schedule_id);
                
                -- Post the journal entry
                IF je_id IS NOT NULL THEN
                    PERFORM public.post_journal_entry(je_id);
                END IF;
            END IF;
            
        EXCEPTION WHEN OTHERS THEN
            -- Log error but continue with other assets
            RAISE NOTICE 'Error generating depreciation for asset %: %', asset_rec.asset_code, SQLERRM;
        END;
    END LOOP;
    
    RETURN schedules_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to reverse depreciation schedule
CREATE OR REPLACE FUNCTION public.reverse_depreciation_schedule(
    p_schedule_id UUID,
    p_reason TEXT DEFAULT 'Correction'
)
RETURNS UUID AS $$
DECLARE
    schedule_rec RECORD;
    reversal_je_id UUID;
BEGIN
    -- Get schedule details
    SELECT *
    INTO schedule_rec
    FROM public.depreciation_schedules
    WHERE id = p_schedule_id AND status = 'posted';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Depreciation schedule not found or not posted: %', p_schedule_id;
    END IF;
    
    -- Reverse the journal entry if it exists
    IF schedule_rec.journal_entry_id IS NOT NULL THEN
        reversal_je_id := public.reverse_journal_entry(schedule_rec.journal_entry_id, p_reason);
    END IF;
    
    -- Update schedule status
    UPDATE public.depreciation_schedules
    SET 
        status = 'reversed',
        reversal_journal_entry_id = reversal_je_id,
        updated_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_schedule_id;
    
    RETURN reversal_je_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- VIEWS
-- =====================================

-- View for depreciation summary by period
CREATE OR REPLACE VIEW public.depreciation_summary AS
SELECT 
    ds.organization_id,
    ds.period_start,
    ds.period_end,
    COUNT(*) as asset_count,
    SUM(ds.depreciation_amount) as total_depreciation,
    SUM(ds.opening_book_value) as total_opening_value,
    SUM(ds.closing_book_value) as total_closing_value,
    COUNT(*) FILTER (WHERE ds.status = 'posted') as posted_count,
    COUNT(*) FILTER (WHERE ds.status = 'calculated') as pending_count
FROM public.depreciation_schedules ds
GROUP BY ds.organization_id, ds.period_start, ds.period_end
ORDER BY ds.period_start DESC;

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.depreciation_schedules TO authenticated;
GRANT SELECT ON public.depreciation_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_depreciation_schedule TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_depreciation_journal_entry TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_period_depreciation TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_depreciation_schedule TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.depreciation_schedules IS 'Tracks depreciation calculations and journal entries for assets';
COMMENT ON COLUMN public.depreciation_schedules.is_year_end IS 'Indicates if this is a year-end depreciation calculation';
COMMENT ON COLUMN public.depreciation_schedules.calculation_details IS 'JSON object storing detailed calculation parameters';
COMMENT ON VIEW public.depreciation_summary IS 'Summary of depreciation by period and organization';
COMMENT ON FUNCTION public.generate_depreciation_schedule IS 'Generates depreciation schedule for an asset in a specific period';
COMMENT ON FUNCTION public.generate_period_depreciation IS 'Generates depreciation schedules for all assets in an organization for a period';