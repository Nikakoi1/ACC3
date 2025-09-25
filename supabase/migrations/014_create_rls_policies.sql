-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["security-access-control", "data-reliability"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create comprehensive RLS policies
-- Organization-based access control for all tables
-- Ensures users can only access data from their organizations

-- Create helper function for organization membership check
CREATE OR REPLACE FUNCTION public.user_in_organization(
    user_id UUID,
    organization_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.user_organizations
        WHERE user_organizations.user_id = user_in_organization.user_id
        AND user_organizations.organization_id = user_in_organization.organization_id
        AND is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create helper function for role-based permission check
CREATE OR REPLACE FUNCTION public.user_has_org_role(
    user_id UUID,
    organization_id UUID,
    required_roles TEXT[]
)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.user_organizations
        WHERE user_organizations.user_id = user_has_org_role.user_id
        AND user_organizations.organization_id = user_has_org_role.organization_id
        AND role = ANY(required_roles)
        AND is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- SALARY_RECORDS TABLE RLS POLICIES
-- =====================================

-- Create salary_records table first (simplified version for RLS)
CREATE TABLE IF NOT EXISTS public.salary_records (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL CHECK (period_end >= period_start),
    base_salary DECIMAL(15,2) NOT NULL CHECK (base_salary >= 0),
    allowances DECIMAL(15,2) DEFAULT 0 CHECK (allowances >= 0),
    deductions DECIMAL(15,2) DEFAULT 0 CHECK (deductions >= 0),
    net_salary DECIMAL(15,2) GENERATED ALWAYS AS (base_salary + allowances - deductions) STORED,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'calculated', 'paid')) NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "salary_records_select_organization" ON public.salary_records
    FOR SELECT
    USING (public.user_in_organization(auth.uid(), organization_id));

CREATE POLICY "salary_records_insert_accountant" ON public.salary_records
    FOR INSERT
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']));

CREATE POLICY "salary_records_update_accountant" ON public.salary_records
    FOR UPDATE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']))
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']));

CREATE POLICY "salary_records_delete_admin" ON public.salary_records
    FOR DELETE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- =====================================
-- ASSETS TABLE RLS POLICIES
-- =====================================

CREATE TABLE IF NOT EXISTS public.assets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    asset_code TEXT NOT NULL CHECK (length(asset_code) >= 1 AND length(asset_code) <= 20),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    category TEXT CHECK (category IS NULL OR length(category) <= 100),
    purchase_date DATE NOT NULL,
    purchase_cost DECIMAL(15,2) NOT NULL CHECK (purchase_cost >= 0),
    useful_life_years INTEGER CHECK (useful_life_years IS NULL OR useful_life_years > 0),
    salvage_value DECIMAL(15,2) DEFAULT 0 CHECK (salvage_value >= 0),
    depreciation_method TEXT DEFAULT 'straight_line' CHECK (depreciation_method IN ('straight_line', 'declining_balance', 'sum_of_years')),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT assets_code_org_unique UNIQUE (asset_code, organization_id)
);

ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assets_select_organization" ON public.assets
    FOR SELECT
    USING (public.user_in_organization(auth.uid(), organization_id));

CREATE POLICY "assets_insert_accountant" ON public.assets
    FOR INSERT
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']));

CREATE POLICY "assets_update_accountant" ON public.assets
    FOR UPDATE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']))
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin', 'accountant']));

CREATE POLICY "assets_delete_admin" ON public.assets
    FOR DELETE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- =====================================
-- TRANSLATIONS TABLE RLS POLICIES
-- =====================================

CREATE TABLE IF NOT EXISTS public.translations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    term_key TEXT NOT NULL CHECK (length(term_key) >= 1 AND length(term_key) <= 100),
    context TEXT CHECK (context IS NULL OR length(context) <= 100),
    english_text TEXT NOT NULL CHECK (length(english_text) >= 1 AND length(english_text) <= 500),
    georgian_text TEXT CHECK (georgian_text IS NULL OR length(georgian_text) <= 500),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT translations_key_context_org_unique UNIQUE (term_key, context, organization_id)
);

ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "translations_select_organization" ON public.translations
    FOR SELECT
    USING (public.user_in_organization(auth.uid(), organization_id));

CREATE POLICY "translations_insert_admin" ON public.translations
    FOR INSERT
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "translations_update_admin" ON public.translations
    FOR UPDATE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']))
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "translations_delete_admin" ON public.translations
    FOR DELETE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- =====================================
-- CURRENCIES TABLE RLS POLICIES
-- =====================================

CREATE TABLE IF NOT EXISTS public.currencies (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL CHECK (length(code) = 3 AND code ~ '^[A-Z]+$'),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 100),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 100),
    symbol TEXT NOT NULL CHECK (length(symbol) <= 5),
    exchange_rate DECIMAL(10,4) CHECK (exchange_rate IS NULL OR exchange_rate > 0),
    is_base_currency BOOLEAN DEFAULT false NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT currencies_code_org_unique UNIQUE (code, organization_id)
);

ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "currencies_select_organization" ON public.currencies
    FOR SELECT
    USING (public.user_in_organization(auth.uid(), organization_id));

CREATE POLICY "currencies_insert_admin" ON public.currencies
    FOR INSERT
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "currencies_update_admin" ON public.currencies
    FOR UPDATE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']))
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "currencies_delete_admin" ON public.currencies
    FOR DELETE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- =====================================
-- REPORTING_PERIODS TABLE RLS POLICIES
-- =====================================

CREATE TABLE IF NOT EXISTS public.reporting_periods (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 100),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 100),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL CHECK (end_date >= start_date),
    is_closed BOOLEAN DEFAULT false NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Prevent overlapping periods
    CONSTRAINT reporting_periods_no_overlap EXCLUDE USING gist (
        organization_id WITH =,
        daterange(start_date, end_date, '[]') WITH &&
    )
);

ALTER TABLE public.reporting_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reporting_periods_select_organization" ON public.reporting_periods
    FOR SELECT
    USING (public.user_in_organization(auth.uid(), organization_id));

CREATE POLICY "reporting_periods_insert_admin" ON public.reporting_periods
    FOR INSERT
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "reporting_periods_update_admin" ON public.reporting_periods
    FOR UPDATE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']))
    WITH CHECK (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

CREATE POLICY "reporting_periods_delete_admin" ON public.reporting_periods
    FOR DELETE
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- =====================================
-- AUDIT_LOGS TABLE (for transparency)
-- =====================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
    old_values JSONB,
    new_values JSONB,
    user_id UUID REFERENCES public.profiles(id),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT
    USING (public.user_has_org_role(auth.uid(), organization_id, ARRAY['admin']));

-- System can insert audit logs
CREATE POLICY "audit_logs_insert_system" ON public.audit_logs
    FOR INSERT
    WITH CHECK (true);

-- No updates or deletes on audit logs
-- (Audit logs are immutable)

-- =====================================
-- INDEXES FOR PERFORMANCE
-- =====================================

-- Salary records indexes
CREATE INDEX IF NOT EXISTS salary_records_organization_id_idx ON public.salary_records(organization_id);
CREATE INDEX IF NOT EXISTS salary_records_employee_id_idx ON public.salary_records(employee_id);
CREATE INDEX IF NOT EXISTS salary_records_period_idx ON public.salary_records(period_start, period_end);

-- Assets indexes
CREATE INDEX IF NOT EXISTS assets_organization_id_idx ON public.assets(organization_id);
CREATE INDEX IF NOT EXISTS assets_asset_code_idx ON public.assets(asset_code);
CREATE INDEX IF NOT EXISTS assets_category_idx ON public.assets(category) WHERE category IS NOT NULL;

-- Translations indexes
CREATE INDEX IF NOT EXISTS translations_organization_id_idx ON public.translations(organization_id);
CREATE INDEX IF NOT EXISTS translations_term_key_idx ON public.translations(term_key);

-- Currencies indexes
CREATE INDEX IF NOT EXISTS currencies_organization_id_idx ON public.currencies(organization_id);
CREATE INDEX IF NOT EXISTS currencies_code_idx ON public.currencies(code);

-- Reporting periods indexes
CREATE INDEX IF NOT EXISTS reporting_periods_organization_id_idx ON public.reporting_periods(organization_id);
CREATE INDEX IF NOT EXISTS reporting_periods_date_range_idx ON public.reporting_periods(start_date, end_date);

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS audit_logs_organization_id_idx ON public.audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS audit_logs_table_record_idx ON public.audit_logs(table_name, record_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON public.audit_logs(created_at);

-- =====================================
-- UPDATE TRIGGERS
-- =====================================

-- Add update triggers for all new tables
CREATE TRIGGER update_salary_records_updated_at
    BEFORE UPDATE ON public.salary_records
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_assets_updated_at
    BEFORE UPDATE ON public.assets
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_translations_updated_at
    BEFORE UPDATE ON public.translations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_currencies_updated_at
    BEFORE UPDATE ON public.currencies
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_reporting_periods_updated_at
    BEFORE UPDATE ON public.reporting_periods
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================
-- GRANT PERMISSIONS
-- =====================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.salary_records TO authenticated;
GRANT ALL ON public.assets TO authenticated;
GRANT ALL ON public.translations TO authenticated;
GRANT ALL ON public.currencies TO authenticated;
GRANT ALL ON public.reporting_periods TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_in_organization TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_org_role TO authenticated;

-- =====================================
-- COMMENTS FOR DOCUMENTATION
-- =====================================

COMMENT ON FUNCTION public.user_in_organization IS 'Checks if user is active member of organization';
COMMENT ON FUNCTION public.user_has_org_role IS 'Checks if user has required role in organization';
COMMENT ON TABLE public.salary_records IS 'Employee salary records with calculation tracking';
COMMENT ON TABLE public.assets IS 'Asset register for depreciation and management';
COMMENT ON TABLE public.translations IS 'Dynamic term storage for multilingual support';
COMMENT ON TABLE public.currencies IS 'Currency definitions with exchange rates';
COMMENT ON TABLE public.reporting_periods IS 'Financial reporting periods with closure tracking';
COMMENT ON TABLE public.audit_logs IS 'Immutable audit trail for all data changes';