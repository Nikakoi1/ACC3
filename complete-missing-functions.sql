-- Complete fix: Create tables and functions for onboarding

-- Create translations table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.translations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    term_key TEXT NOT NULL CHECK (length(term_key) >= 1 AND length(term_key) <= 255),
    context TEXT CHECK (context IS NULL OR length(context) <= 100),
    english_text TEXT NOT NULL CHECK (length(english_text) >= 1),
    georgian_text TEXT CHECK (georgian_text IS NULL OR length(georgian_text) >= 1),
    description TEXT CHECK (description IS NULL OR length(description) <= 500),
    category TEXT DEFAULT 'general' CHECK (category IN (
        'general', 'accounting', 'navigation', 'forms', 'reports', 
        'errors', 'buttons', 'labels', 'messages', 'help'
    )),
    usage_count INTEGER DEFAULT 0 CHECK (usage_count >= 0),
    last_used_at TIMESTAMPTZ,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'pending', 'deprecated', 'archived')),
    is_system_term BOOLEAN DEFAULT false NOT NULL,
    requires_translation BOOLEAN DEFAULT true NOT NULL,
    version INTEGER DEFAULT 1 NOT NULL CHECK (version > 0),
    previous_version_id UUID REFERENCES public.translations(id) ON DELETE SET NULL,
    tags TEXT[],
    custom_data JSONB DEFAULT '{}' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Create financial_reports table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.financial_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    report_type TEXT NOT NULL CHECK (report_type IN (
        'balance_sheet', 'income_statement', 'cash_flow', 'trial_balance',
        'general_ledger', 'accounts_receivable', 'accounts_payable', 'custom'
    )),
    template_config JSONB DEFAULT '{}' NOT NULL,
    is_system_report BOOLEAN DEFAULT false NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Create indexes
CREATE INDEX IF NOT EXISTS translations_org_key_idx ON public.translations(organization_id, term_key);
CREATE INDEX IF NOT EXISTS translations_category_idx ON public.translations(category);
CREATE INDEX IF NOT EXISTS financial_reports_org_type_idx ON public.financial_reports(organization_id, report_type);

-- Function: create_default_translations
CREATE OR REPLACE FUNCTION public.create_default_translations(
    organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    translations_created INTEGER := 0;
BEGIN
    -- Insert default English/Georgian translations for accounting terms
    INSERT INTO public.translations (
        organization_id,
        term_key,
        context,
        english_text,
        georgian_text,
        category,
        is_system_term,
        requires_translation
    ) VALUES
    -- Navigation Terms
    (organization_id, 'nav.dashboard', 'navigation', 'Dashboard', 'დასაქბორდო', 'navigation', true, false),
    (organization_id, 'nav.accounts', 'navigation', 'Chart of Accounts', 'ანგარიშთა გეგმა', 'navigation', true, false),
    (organization_id, 'nav.journal_entries', 'navigation', 'Journal Entries', 'ჟურნალის ჩანაწერები', 'navigation', true, false),
    (organization_id, 'nav.trial_balance', 'navigation', 'Trial Balance', 'საცდელი ბალანსი', 'navigation', true, false),
    (organization_id, 'nav.reports', 'navigation', 'Financial Reports', 'ფინანსური ანგარიშგებები', 'navigation', true, false),
    
    -- Account Types
    (organization_id, 'account_type.asset', 'accounting', 'Asset', 'აქტივი', 'accounting', true, false),
    (organization_id, 'account_type.liability', 'accounting', 'Liability', 'ვალდებულება', 'accounting', true, false),
    (organization_id, 'account_type.equity', 'accounting', 'Equity', 'კაპიტალი', 'accounting', true, false),
    (organization_id, 'account_type.revenue', 'accounting', 'Revenue', 'შემოსავალი', 'accounting', true, false),
    (organization_id, 'account_type.expense', 'accounting', 'Expense', 'ხარჯი', 'accounting', true, false),
    
    -- Common Actions
    (organization_id, 'action.save', 'buttons', 'Save', 'შენახვა', 'buttons', true, false),
    (organization_id, 'action.cancel', 'buttons', 'Cancel', 'გაუქმება', 'buttons', true, false),
    (organization_id, 'action.edit', 'buttons', 'Edit', 'რედაქტირება', 'buttons', true, false),
    (organization_id, 'action.delete', 'buttons', 'Delete', 'წაშლა', 'buttons', true, false),
    (organization_id, 'action.create', 'buttons', 'Create', 'შექმნა', 'buttons', true, false),
    
    -- Form Labels
    (organization_id, 'label.name', 'forms', 'Name', 'სახელი', 'forms', true, false),
    (organization_id, 'label.description', 'forms', 'Description', 'აღწერა', 'forms', true, false),
    (organization_id, 'label.amount', 'forms', 'Amount', 'თანხა', 'forms', true, false),
    (organization_id, 'label.date', 'forms', 'Date', 'თარიღი', 'forms', true, false),
    (organization_id, 'label.currency', 'forms', 'Currency', 'ვალუტა', 'forms', true, false),
    
    -- Status Terms
    (organization_id, 'status.active', 'general', 'Active', 'აქტიური', 'general', true, false),
    (organization_id, 'status.inactive', 'general', 'Inactive', 'არააქტიური', 'general', true, false),
    (organization_id, 'status.pending', 'general', 'Pending', 'მომლოდინე', 'general', true, false),
    (organization_id, 'status.completed', 'general', 'Completed', 'დასრულებული', 'general', true, false),
    
    -- Report Terms
    (organization_id, 'report.balance_sheet', 'reports', 'Balance Sheet', 'ბალანსი', 'reports', true, false),
    (organization_id, 'report.income_statement', 'reports', 'Income Statement', 'შემოსავლისა და ხარჯების შესახებ ანგარიში', 'reports', true, false),
    (organization_id, 'report.cash_flow', 'reports', 'Cash Flow Statement', 'ფულადი ნაკადების ანგარიში', 'reports', true, false),
    
    -- Error Messages
    (organization_id, 'error.required_field', 'errors', 'This field is required', 'ეს ველი სავალდებულოა', 'errors', true, false),
    (organization_id, 'error.invalid_amount', 'errors', 'Invalid amount format', 'თანხის არასწორი ფორმატი', 'errors', true, false),
    (organization_id, 'error.save_failed', 'errors', 'Failed to save changes', 'ცვლილებების შენახვა ვერ მოხერხდა', 'errors', true, false);

    GET DIAGNOSTICS translations_created = ROW_COUNT;
    RETURN translations_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: create_standard_financial_reports  
CREATE OR REPLACE FUNCTION public.create_standard_financial_reports(
    organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    reports_created INTEGER := 0;
BEGIN
    -- Insert standard financial report configurations
    INSERT INTO public.financial_reports (
        organization_id,
        name,
        name_ka,
        report_type,
        template_config,
        is_system_report,
        is_active
    ) VALUES
    (
        organization_id,
        'Balance Sheet',
        'ბალანსი',
        'balance_sheet',
        jsonb_build_object(
            'sections', jsonb_build_array(
                jsonb_build_object('name', 'Assets', 'name_ka', 'აქტივები', 'account_types', jsonb_build_array('asset')),
                jsonb_build_object('name', 'Liabilities', 'name_ka', 'ვალდებულებები', 'account_types', jsonb_build_array('liability')),
                jsonb_build_object('name', 'Equity', 'name_ka', 'კაპიტალი', 'account_types', jsonb_build_array('equity'))
            ),
            'date_range', 'as_of_date',
            'group_by_account_type', true
        ),
        true,
        true
    ),
    (
        organization_id,
        'Income Statement',
        'შემოსავლისა და ხარჯების შესახებ ანგარიში',
        'income_statement',
        jsonb_build_object(
            'sections', jsonb_build_array(
                jsonb_build_object('name', 'Revenue', 'name_ka', 'შემოსავლები', 'account_types', jsonb_build_array('revenue')),
                jsonb_build_object('name', 'Expenses', 'name_ka', 'ხარჯები', 'account_types', jsonb_build_array('expense'))
            ),
            'date_range', 'period',
            'calculate_net_income', true,
            'group_by_account_type', true
        ),
        true,
        true
    ),
    (
        organization_id,
        'Trial Balance',
        'საცდელი ბალანსი',
        'trial_balance',
        jsonb_build_object(
            'include_zero_balances', false,
            'group_by_account_type', true,
            'show_account_codes', true,
            'date_range', 'as_of_date'
        ),
        true,
        true
    );

    GET DIAGNOSTICS reports_created = ROW_COUNT;
    RETURN reports_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.create_default_translations TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_standard_financial_reports TO authenticated;

-- RLS policies
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY translations_organization_policy ON public.translations
  USING (organization_id IN (
    SELECT organization_id FROM user_organizations 
    WHERE user_id = auth.uid()
  ));

CREATE POLICY financial_reports_organization_policy ON public.financial_reports
  USING (organization_id IN (
    SELECT organization_id FROM user_organizations 
    WHERE user_id = auth.uid()
  ));

-- Comments
COMMENT ON FUNCTION public.create_default_translations IS 'Creates default English/Georgian translations for an organization';
COMMENT ON FUNCTION public.create_standard_financial_reports IS 'Creates standard financial reports for an organization';