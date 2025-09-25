-- Fix missing columns in existing tables

-- Add missing columns to translations table
DO $$ 
BEGIN
    -- Add is_system_term column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'translations' 
                   AND column_name = 'is_system_term') THEN
        ALTER TABLE public.translations ADD COLUMN is_system_term BOOLEAN DEFAULT false NOT NULL;
    END IF;
    
    -- Add requires_translation column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'translations' 
                   AND column_name = 'requires_translation') THEN
        ALTER TABLE public.translations ADD COLUMN requires_translation BOOLEAN DEFAULT true NOT NULL;
    END IF;
END $$;

-- Add missing columns to financial_reports table
DO $$ 
BEGIN
    -- Add template_config column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'financial_reports' 
                   AND column_name = 'template_config') THEN
        ALTER TABLE public.financial_reports ADD COLUMN template_config JSONB DEFAULT '{}' NOT NULL;
    END IF;
    
    -- Add is_system_report column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'financial_reports' 
                   AND column_name = 'is_system_report') THEN
        ALTER TABLE public.financial_reports ADD COLUMN is_system_report BOOLEAN DEFAULT false NOT NULL;
    END IF;
    
    -- Add is_active column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'financial_reports' 
                   AND column_name = 'is_active') THEN
        ALTER TABLE public.financial_reports ADD COLUMN is_active BOOLEAN DEFAULT true NOT NULL;
    END IF;
END $$;

-- Recreate the functions now that columns exist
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