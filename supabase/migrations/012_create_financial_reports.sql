-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "double-entry-integrity", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create financial reports tables
-- Template system for financial reports (Balance Sheet, P&L, etc.)
-- Required for standardized financial reporting and audit trails

-- =====================================
-- FINANCIAL REPORTS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.financial_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Report identification
    report_code TEXT NOT NULL CHECK (length(report_code) >= 1 AND length(report_code) <= 50),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT,
    description_ka TEXT,
    
    -- Report type and category
    report_type TEXT NOT NULL CHECK (report_type IN (
        'balance_sheet', 'income_statement', 'cash_flow', 'trial_balance',
        'general_ledger', 'accounts_receivable', 'accounts_payable',
        'inventory_report', 'custom'
    )),
    category TEXT DEFAULT 'financial' CHECK (category IN (
        'financial', 'management', 'tax', 'audit', 'custom'
    )),
    
    -- Template configuration
    template_config JSONB NOT NULL DEFAULT '{}',
    layout_config JSONB DEFAULT '{}' NOT NULL,
    calculation_rules JSONB DEFAULT '{}' NOT NULL,
    
    -- Period and frequency
    default_frequency TEXT DEFAULT 'monthly' CHECK (default_frequency IN (
        'daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'
    )),
    fiscal_year_dependent BOOLEAN DEFAULT true NOT NULL,
    comparative_periods INTEGER DEFAULT 1 CHECK (comparative_periods >= 0 AND comparative_periods <= 12),
    
    -- Access and visibility
    is_standard_report BOOLEAN DEFAULT false NOT NULL,
    is_public BOOLEAN DEFAULT false NOT NULL,
    access_level TEXT DEFAULT 'organization' CHECK (access_level IN (
        'organization', 'admin_only', 'accountant_only', 'public'
    )),
    
    -- Status and versioning
    status TEXT DEFAULT 'active' CHECK (status IN ('draft', 'active', 'deprecated', 'archived')),
    version INTEGER DEFAULT 1 NOT NULL CHECK (version > 0),
    parent_report_id UUID REFERENCES public.financial_reports(id) ON DELETE SET NULL,
    
    -- Metadata
    tags TEXT[],
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT financial_reports_code_org_unique UNIQUE (report_code, organization_id)
);

-- =====================================
-- REPORT EXECUTIONS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.report_executions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id UUID NOT NULL REFERENCES public.financial_reports(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Execution parameters
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    comparison_period_start DATE,
    comparison_period_end DATE,
    
    -- Execution details
    execution_date TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    parameters JSONB DEFAULT '{}' NOT NULL,
    filters JSONB DEFAULT '{}' NOT NULL,
    
    -- Results and status
    status TEXT NOT NULL DEFAULT 'running' CHECK (status IN (
        'queued', 'running', 'completed', 'failed', 'cancelled'
    )),
    result_data JSONB,
    result_summary JSONB DEFAULT '{}' NOT NULL,
    error_message TEXT,
    
    -- Performance metrics
    execution_time_ms INTEGER CHECK (execution_time_ms IS NULL OR execution_time_ms >= 0),
    data_points_processed INTEGER DEFAULT 0 CHECK (data_points_processed >= 0),
    
    -- Output and sharing
    output_format TEXT DEFAULT 'json' CHECK (output_format IN (
        'json', 'pdf', 'excel', 'csv', 'html'
    )),
    file_path TEXT,
    file_size_bytes INTEGER CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
    is_cached BOOLEAN DEFAULT false NOT NULL,
    cache_expires_at TIMESTAMPTZ,
    
    -- Access tracking
    view_count INTEGER DEFAULT 0 CHECK (view_count >= 0),
    last_viewed_at TIMESTAMPTZ,
    shared_with JSONB DEFAULT '[]' NOT NULL, -- Array of user IDs or roles
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT report_executions_period_valid CHECK (period_start <= period_end),
    CONSTRAINT report_executions_comparison_valid CHECK (
        (comparison_period_start IS NULL AND comparison_period_end IS NULL) OR
        (comparison_period_start IS NOT NULL AND comparison_period_end IS NOT NULL AND comparison_period_start <= comparison_period_end)
    )
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.financial_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_executions ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

-- Financial Reports indexes
CREATE INDEX IF NOT EXISTS financial_reports_organization_id_idx ON public.financial_reports(organization_id);
CREATE INDEX IF NOT EXISTS financial_reports_code_idx ON public.financial_reports(report_code);
CREATE INDEX IF NOT EXISTS financial_reports_type_idx ON public.financial_reports(report_type);
CREATE INDEX IF NOT EXISTS financial_reports_category_idx ON public.financial_reports(category);
CREATE INDEX IF NOT EXISTS financial_reports_status_idx ON public.financial_reports(status);
CREATE INDEX IF NOT EXISTS financial_reports_standard_idx ON public.financial_reports(is_standard_report) WHERE is_standard_report = true;
CREATE INDEX IF NOT EXISTS financial_reports_tags_idx ON public.financial_reports USING GIN(tags) WHERE tags IS NOT NULL;

-- Report Executions indexes
CREATE INDEX IF NOT EXISTS report_executions_report_id_idx ON public.report_executions(report_id);
CREATE INDEX IF NOT EXISTS report_executions_organization_id_idx ON public.report_executions(organization_id);
CREATE INDEX IF NOT EXISTS report_executions_period_idx ON public.report_executions(period_start, period_end);
CREATE INDEX IF NOT EXISTS report_executions_execution_date_idx ON public.report_executions(execution_date);
CREATE INDEX IF NOT EXISTS report_executions_status_idx ON public.report_executions(status);
CREATE INDEX IF NOT EXISTS report_executions_created_by_idx ON public.report_executions(created_by);
CREATE INDEX IF NOT EXISTS report_executions_cached_idx ON public.report_executions(is_cached, cache_expires_at) WHERE is_cached = true;

-- =====================================
-- TRIGGERS
-- =====================================

-- Triggers to automatically update updated_at
CREATE TRIGGER update_financial_reports_updated_at
    BEFORE UPDATE ON public.financial_reports
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_report_executions_updated_at
    BEFORE UPDATE ON public.report_executions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to create standard financial reports
CREATE OR REPLACE FUNCTION public.create_standard_financial_reports(
    p_organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    reports_created INTEGER := 0;
    report_id UUID;
BEGIN
    -- Balance Sheet
    INSERT INTO public.financial_reports (
        organization_id, report_code, name, name_ka, description, description_ka,
        report_type, category, is_standard_report, template_config, created_by
    ) VALUES (
        p_organization_id, 'BS001', 'Balance Sheet', 'ბალანსი',
        'Statement of financial position', 'ფინანსური მდგომარეობის ანგარიში',
        'balance_sheet', 'financial', true,
        jsonb_build_object(
            'sections', jsonb_build_array(
                jsonb_build_object('name', 'Assets', 'name_ka', 'აქტივები', 'account_types', jsonb_build_array('asset')),
                jsonb_build_object('name', 'Liabilities', 'name_ka', 'ვალდებულებები', 'account_types', jsonb_build_array('liability')),
                jsonb_build_object('name', 'Equity', 'name_ka', 'კაპიტალი', 'account_types', jsonb_build_array('equity'))
            ),
            'show_comparatives', true,
            'group_by_account_type', true
        ),
        auth.uid()
    ) RETURNING id INTO report_id;
    reports_created := reports_created + 1;

    -- Income Statement
    INSERT INTO public.financial_reports (
        organization_id, report_code, name, name_ka, description, description_ka,
        report_type, category, is_standard_report, template_config, created_by
    ) VALUES (
        p_organization_id, 'IS001', 'Income Statement', 'მოგება-ზარალის ანგარიში',
        'Statement of profit and loss', 'მოგება-ზარალის შესახებ ანგარიში',
        'income_statement', 'financial', true,
        jsonb_build_object(
            'sections', jsonb_build_array(
                jsonb_build_object('name', 'Revenue', 'name_ka', 'შემოსავლები', 'account_types', jsonb_build_array('revenue')),
                jsonb_build_object('name', 'Expenses', 'name_ka', 'ხარჯები', 'account_types', jsonb_build_array('expense'))
            ),
            'show_comparatives', true,
            'calculate_totals', true,
            'show_percentages', true
        ),
        auth.uid()
    ) RETURNING id INTO report_id;
    reports_created := reports_created + 1;

    -- Trial Balance
    INSERT INTO public.financial_reports (
        organization_id, report_code, name, name_ka, description, description_ka,
        report_type, category, is_standard_report, template_config, created_by
    ) VALUES (
        p_organization_id, 'TB001', 'Trial Balance', 'საცდელი ბალანსი',
        'List of all accounts with debit and credit balances', 'ყველა ანგარიშის დებეტისა და კრედიტის ნაშთები',
        'trial_balance', 'financial', true,
        jsonb_build_object(
            'show_account_codes', true,
            'show_zero_balances', false,
            'group_by_type', true,
            'include_totals', true
        ),
        auth.uid()
    ) RETURNING id INTO report_id;
    reports_created := reports_created + 1;

    -- General Ledger
    INSERT INTO public.financial_reports (
        organization_id, report_code, name, name_ka, description, description_ka,
        report_type, category, is_standard_report, template_config, created_by
    ) VALUES (
        p_organization_id, 'GL001', 'General Ledger', 'მთავარი წიგნი',
        'Detailed account transactions', 'ანგარიშების დეტალური ტრანზაქციები',
        'general_ledger', 'financial', true,
        jsonb_build_object(
            'show_account_details', true,
            'show_running_balance', true,
            'include_journal_references', true,
            'sort_by_date', true
        ),
        auth.uid()
    ) RETURNING id INTO report_id;
    reports_created := reports_created + 1;

    RETURN reports_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to execute a financial report
CREATE OR REPLACE FUNCTION public.execute_financial_report(
    p_report_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_comparison_period_start DATE DEFAULT NULL,
    p_comparison_period_end DATE DEFAULT NULL,
    p_parameters JSONB DEFAULT '{}',
    p_output_format TEXT DEFAULT 'json'
)
RETURNS UUID AS $$
DECLARE
    report_rec RECORD;
    execution_id UUID;
    start_time TIMESTAMPTZ;
    end_time TIMESTAMPTZ;
    execution_time INTEGER;
    result_data JSONB;
BEGIN
    start_time := NOW();
    
    -- Get report details
    SELECT *
    INTO report_rec
    FROM public.financial_reports
    WHERE id = p_report_id AND status = 'active';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Report not found or not active: %', p_report_id;
    END IF;
    
    -- Create execution record
    INSERT INTO public.report_executions (
        report_id,
        organization_id,
        period_start,
        period_end,
        comparison_period_start,
        comparison_period_end,
        parameters,
        output_format,
        status,
        created_by
    ) VALUES (
        p_report_id,
        report_rec.organization_id,
        p_period_start,
        p_period_end,
        p_comparison_period_start,
        p_comparison_period_end,
        p_parameters,
        p_output_format,
        'running',
        auth.uid()
    ) RETURNING id INTO execution_id;
    
    -- Execute report based on type
    BEGIN
        CASE report_rec.report_type
            WHEN 'balance_sheet' THEN
                result_data := public.generate_balance_sheet(
                    report_rec.organization_id,
                    p_period_end,
                    p_comparison_period_end,
                    report_rec.template_config
                );
            WHEN 'income_statement' THEN
                result_data := public.generate_income_statement(
                    report_rec.organization_id,
                    p_period_start,
                    p_period_end,
                    p_comparison_period_start,
                    p_comparison_period_end,
                    report_rec.template_config
                );
            WHEN 'trial_balance' THEN
                result_data := public.generate_trial_balance(
                    report_rec.organization_id,
                    p_period_end,
                    report_rec.template_config
                );
            ELSE
                RAISE EXCEPTION 'Report type not implemented: %', report_rec.report_type;
        END CASE;
        
        end_time := NOW();
        execution_time := EXTRACT(EPOCH FROM (end_time - start_time)) * 1000;
        
        -- Update execution with results
        UPDATE public.report_executions
        SET
            status = 'completed',
            result_data = result_data,
            execution_time_ms = execution_time,
            data_points_processed = jsonb_array_length(COALESCE(result_data->'data', '[]'::jsonb)),
            updated_at = NOW()
        WHERE id = execution_id;
        
    EXCEPTION WHEN OTHERS THEN
        -- Update execution with error
        UPDATE public.report_executions
        SET
            status = 'failed',
            error_message = SQLERRM,
            updated_at = NOW()
        WHERE id = execution_id;
        
        RAISE;
    END;
    
    RETURN execution_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate balance sheet data
CREATE OR REPLACE FUNCTION public.generate_balance_sheet(
    p_organization_id UUID,
    p_as_of_date DATE,
    p_comparison_date DATE DEFAULT NULL,
    p_config JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
DECLARE
    balance_sheet JSONB;
    account_rec RECORD;
    section_data JSONB;
    assets_total DECIMAL(15,2) := 0;
    liabilities_total DECIMAL(15,2) := 0;
    equity_total DECIMAL(15,2) := 0;
BEGIN
    -- Initialize balance sheet structure
    balance_sheet := jsonb_build_object(
        'report_type', 'balance_sheet',
        'organization_id', p_organization_id,
        'as_of_date', p_as_of_date,
        'comparison_date', p_comparison_date,
        'sections', jsonb_build_array()
    );
    
    -- Assets section
    section_data := jsonb_build_object(
        'name', 'Assets',
        'name_ka', 'აქტივები',
        'accounts', jsonb_build_array(),
        'total', 0
    );
    
    FOR account_rec IN
        SELECT a.id, a.code, a.name, a.name_ka, a.account_type,
               public.get_account_balance(a.id, p_as_of_date) as balance
        FROM public.accounts a
        WHERE a.organization_id = p_organization_id
        AND a.account_type = 'asset'
        AND a.is_active = true
        ORDER BY a.code
    LOOP
        section_data := jsonb_set(
            section_data,
            '{accounts}',
            (section_data->'accounts') || jsonb_build_object(
                'id', account_rec.id,
                'code', account_rec.code,
                'name', account_rec.name,
                'name_ka', account_rec.name_ka,
                'balance', account_rec.balance
            )
        );
        assets_total := assets_total + account_rec.balance;
    END LOOP;
    
    section_data := jsonb_set(section_data, '{total}', to_jsonb(assets_total));
    balance_sheet := jsonb_set(
        balance_sheet,
        '{sections}',
        (balance_sheet->'sections') || section_data
    );
    
    -- Liabilities section (similar structure)
    -- Equity section (similar structure)
    
    -- Add totals
    balance_sheet := jsonb_set(balance_sheet, '{assets_total}', to_jsonb(assets_total));
    balance_sheet := jsonb_set(balance_sheet, '{liabilities_equity_total}', to_jsonb(liabilities_total + equity_total));
    
    RETURN balance_sheet;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Placeholder functions for other report types
CREATE OR REPLACE FUNCTION public.generate_income_statement(
    p_organization_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_comparison_start DATE DEFAULT NULL,
    p_comparison_end DATE DEFAULT NULL,
    p_config JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
BEGIN
    -- Implementation for income statement generation
    RETURN jsonb_build_object(
        'report_type', 'income_statement',
        'organization_id', p_organization_id,
        'period_start', p_period_start,
        'period_end', p_period_end,
        'sections', jsonb_build_array()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.generate_trial_balance(
    p_organization_id UUID,
    p_as_of_date DATE,
    p_config JSONB DEFAULT '{}'
)
RETURNS JSONB AS $$
BEGIN
    -- Implementation for trial balance generation
    RETURN jsonb_build_object(
        'report_type', 'trial_balance',
        'organization_id', p_organization_id,
        'as_of_date', p_as_of_date,
        'accounts', jsonb_build_array()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.financial_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.report_executions TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_standard_financial_reports TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_financial_report TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_balance_sheet TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_income_statement TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_trial_balance TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.financial_reports IS 'Template system for financial reports (Balance Sheet, P&L, etc.)';
COMMENT ON TABLE public.report_executions IS 'Tracks execution of financial reports with results and performance metrics';
COMMENT ON COLUMN public.financial_reports.template_config IS 'JSON configuration for report structure and calculations';
COMMENT ON COLUMN public.report_executions.result_data IS 'Generated report data in JSON format';
COMMENT ON FUNCTION public.execute_financial_report IS 'Executes a financial report and stores the results';
COMMENT ON FUNCTION public.create_standard_financial_reports IS 'Creates standard financial reports for an organization';