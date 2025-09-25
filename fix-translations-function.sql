-- Fixed create_default_translations function
-- This addresses the foreign key constraint issue

-- Drop the function if it exists
DROP FUNCTION IF EXISTS public.create_default_translations(UUID);

-- Create the corrected function
CREATE OR REPLACE FUNCTION public.create_default_translations(
    organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    translations_created INTEGER := 0;
    org_exists BOOLEAN := false;
BEGIN
    -- First, verify that the organization exists
    SELECT EXISTS(SELECT 1 FROM public.organizations WHERE id = organization_id) INTO org_exists;
    
    IF NOT org_exists THEN
        RAISE EXCEPTION 'Organization with ID % does not exist', organization_id;
    END IF;

    -- Insert default English/Georgian translations for accounting terms
    INSERT INTO public.translations (
        organization_id,
        term_key,
        context,
        english_text,
        georgian_text,
        category,
        is_system_term,
        requires_translation,
        is_active
    ) VALUES
    -- Navigation Terms
    (organization_id, 'nav.dashboard', 'navigation', 'Dashboard', 'დასაქბორდო', 'navigation', true, false, true),
    (organization_id, 'nav.accounts', 'navigation', 'Chart of Accounts', 'ანგარიშთა გეგმა', 'navigation', true, false, true),
    (organization_id, 'nav.journal_entries', 'navigation', 'Journal Entries', 'ჟურნალის ჩანაწერები', 'navigation', true, false, true),
    (organization_id, 'nav.trial_balance', 'navigation', 'Trial Balance', 'საცდელი ბალანსი', 'navigation', true, false, true),
    (organization_id, 'nav.reports', 'navigation', 'Financial Reports', 'ფინანსური ანგარიშგებები', 'navigation', true, false, true),
    
    -- Account Types
    (organization_id, 'account_type.asset', 'accounting', 'Asset', 'აქტივი', 'accounting', true, false, true),
    (organization_id, 'account_type.liability', 'accounting', 'Liability', 'ვალდებულება', 'accounting', true, false, true),
    (organization_id, 'account_type.equity', 'accounting', 'Equity', 'კაპიტალი', 'accounting', true, false, true),
    (organization_id, 'account_type.revenue', 'accounting', 'Revenue', 'შემოსავალი', 'accounting', true, false, true),
    (organization_id, 'account_type.expense', 'accounting', 'Expense', 'ხარჯი', 'accounting', true, false, true),
    
    -- Common Actions
    (organization_id, 'action.save', 'buttons', 'Save', 'შენახვა', 'buttons', true, false, true),
    (organization_id, 'action.cancel', 'buttons', 'Cancel', 'გაუქმება', 'buttons', true, false, true),
    (organization_id, 'action.edit', 'buttons', 'Edit', 'რედაქტირება', 'buttons', true, false, true),
    (organization_id, 'action.delete', 'buttons', 'Delete', 'წაშლა', 'buttons', true, false, true),
    (organization_id, 'action.create', 'buttons', 'Create', 'შექმნა', 'buttons', true, false, true),
    
    -- Form Labels
    (organization_id, 'label.name', 'forms', 'Name', 'სახელი', 'forms', true, false, true),
    (organization_id, 'label.description', 'forms', 'Description', 'აღწერა', 'forms', true, false, true),
    (organization_id, 'label.amount', 'forms', 'Amount', 'თანხა', 'forms', true, false, true),
    (organization_id, 'label.date', 'forms', 'Date', 'თარიღი', 'forms', true, false, true),
    (organization_id, 'label.currency', 'forms', 'Currency', 'ვალუტა', 'forms', true, false, true),
    
    -- Status Terms
    (organization_id, 'status.active', 'general', 'Active', 'აქტიური', 'general', true, false, true),
    (organization_id, 'status.inactive', 'general', 'Inactive', 'არააქტიური', 'general', true, false, true),
    (organization_id, 'status.pending', 'general', 'Pending', 'მომლოდინე', 'general', true, false, true),
    (organization_id, 'status.completed', 'general', 'Completed', 'დასრულებული', 'general', true, false, true),
    
    -- Report Terms
    (organization_id, 'report.balance_sheet', 'reports', 'Balance Sheet', 'ბალანსი', 'reports', true, false, true),
    (organization_id, 'report.income_statement', 'reports', 'Income Statement', 'შემოსავლისა და ხარჯების შესახებ ანგარიში', 'reports', true, false, true),
    (organization_id, 'report.cash_flow', 'reports', 'Cash Flow Statement', 'ფულადი ნაკადების ანგარიში', 'reports', true, false, true),
    
    -- Error Messages
    (organization_id, 'error.required_field', 'errors', 'This field is required', 'ეს ველი სავალდებულოა', 'errors', true, false, true),
    (organization_id, 'error.invalid_amount', 'errors', 'Invalid amount format', 'თანხის არასწორი ფორმატი', 'errors', true, false, true),
    (organization_id, 'error.save_failed', 'errors', 'Failed to save changes', 'ცვლილებების შენახვა ვერ მოხერხდა', 'errors', true, false, true);

    GET DIAGNOSTICS translations_created = ROW_COUNT;
    RETURN translations_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.create_default_translations TO authenticated;

-- Test that the function exists now
SELECT 'create_default_translations' as function_name, 
       EXISTS(SELECT 1 FROM pg_proc WHERE proname = 'create_default_translations') as exists;