/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: database
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["query-optimization", "comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

-- Migration: Create Figma Templates Table
-- Stores design template references for UI components and screens
-- Links functional modules to their corresponding Figma design templates

-- ===== Create Figma Templates Table =====

CREATE TABLE IF NOT EXISTS public.figma_templates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    template_name TEXT NOT NULL CHECK (length(template_name) >= 1 AND length(template_name) <= 255),
    module_name TEXT NOT NULL CHECK (length(module_name) >= 1 AND length(module_name) <= 100),
    function_name TEXT NOT NULL CHECK (length(function_name) >= 1 AND length(function_name) <= 100),
    figma_url TEXT NOT NULL CHECK (figma_url ~* '^https?://'),
    description TEXT CHECK (description IS NULL OR length(description) <= 1000),
    version TEXT DEFAULT '1.0.0' CHECK (version ~* '^\d+\.\d+\.\d+$'),
    is_active BOOLEAN DEFAULT true NOT NULL,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Constraints
    CONSTRAINT figma_templates_module_function_unique UNIQUE (module_name, function_name)
);

-- Enable RLS
ALTER TABLE public.figma_templates ENABLE ROW LEVEL SECURITY;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS figma_templates_module_name_idx ON public.figma_templates(module_name);
CREATE INDEX IF NOT EXISTS figma_templates_function_name_idx ON public.figma_templates(function_name);
CREATE INDEX IF NOT EXISTS figma_templates_is_active_idx ON public.figma_templates(is_active) WHERE is_active = true;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_figma_templates_updated_at ON public.figma_templates;
CREATE TRIGGER update_figma_templates_updated_at
    BEFORE UPDATE ON public.figma_templates
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== RLS Policies =====

-- Anyone can view active templates (for development reference)
CREATE POLICY "figma_templates_select_active" ON public.figma_templates
    FOR SELECT
    USING (is_active = true);

-- Only authenticated users can manage templates
CREATE POLICY "figma_templates_insert_authenticated" ON public.figma_templates
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "figma_templates_update_authenticated" ON public.figma_templates
    FOR UPDATE
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "figma_templates_delete_authenticated" ON public.figma_templates
    FOR DELETE
    TO authenticated
    USING (auth.uid() IS NOT NULL);

-- ===== Insert Default Figma Templates =====

INSERT INTO public.figma_templates (template_name, module_name, function_name, figma_url, description) VALUES
-- Authentication Module
('Login Page', 'auth', 'login', 'https://figma.com/auth/login-template', 'User login interface with email/password and social auth options'),
('Register Page', 'auth', 'register', 'https://figma.com/auth/register-template', 'User registration form with validation'),
('Forgot Password', 'auth', 'forgot_password', 'https://figma.com/auth/forgot-password-template', 'Password reset request interface'),
('Reset Password', 'auth', 'reset_password', 'https://figma.com/auth/reset-password-template', 'New password entry form'),

-- Dashboard Module
('Dashboard Overview', 'dashboard', 'overview', 'https://figma.com/dashboard/overview-template', 'Main dashboard with KPIs, charts, and quick actions'),
('Dashboard Layout', 'dashboard', 'layout', 'https://figma.com/dashboard/layout-template', 'Three-panel dashboard layout structure'),

-- Onboarding Module
('Organization Setup', 'onboarding', 'organization_setup', 'https://figma.com/onboarding/org-setup-template', 'Initial organization configuration wizard'),
('Profile Setup', 'onboarding', 'profile_setup', 'https://figma.com/onboarding/profile-setup-template', 'User profile completion form'),

-- Bookkeeping Module
('Chart of Accounts', 'bookkeeping', 'chart_of_accounts', 'https://figma.com/bookkeeping/accounts-template', 'Hierarchical account structure management'),
('Journal Entries', 'bookkeeping', 'journal_entries', 'https://figma.com/bookkeeping/journal-template', 'Double-entry transaction recording'),
('Journal Entry Form', 'bookkeeping', 'journal_entry_form', 'https://figma.com/bookkeeping/journal-form-template', 'New/edit journal entry interface'),
('Trial Balance', 'bookkeeping', 'trial_balance', 'https://figma.com/bookkeeping/trial-balance-template', 'Account balances verification report'),
('General Ledger', 'bookkeeping', 'general_ledger', 'https://figma.com/bookkeeping/ledger-template', 'Account-wise transaction history'),

-- Operations Module
('Employee Management', 'operations', 'employees', 'https://figma.com/operations/employees-template', 'Employee CRUD operations'),
('Salary Processing', 'operations', 'salary_processing', 'https://figma.com/operations/salary-template', 'Payroll calculation and management'),
('Asset Management', 'operations', 'assets', 'https://figma.com/operations/assets-template', 'Fixed asset tracking and depreciation'),
('Depreciation Schedule', 'operations', 'depreciation', 'https://figma.com/operations/depreciation-template', 'Asset depreciation calculations'),

-- Reporting Module
('Balance Sheet', 'reporting', 'balance_sheet', 'https://figma.com/reporting/balance-sheet-template', 'Financial position statement'),
('Income Statement', 'reporting', 'income_statement', 'https://figma.com/reporting/income-statement-template', 'Profit and loss statement'),
('Cash Flow Statement', 'reporting', 'cash_flow', 'https://figma.com/reporting/cash-flow-template', 'Cash movement analysis'),
('Financial Reports List', 'reporting', 'reports_list', 'https://figma.com/reporting/reports-list-template', 'Available reports overview'),
('Report Builder', 'reporting', 'report_builder', 'https://figma.com/reporting/builder-template', 'Custom report creation interface'),

-- Settings Module
('User Management', 'settings', 'users', 'https://figma.com/settings/users-template', 'Organization user administration'),
('Accounting Policies', 'settings', 'policies', 'https://figma.com/settings/policies-template', 'Accounting rules configuration'),
('Currency Settings', 'settings', 'currencies', 'https://figma.com/settings/currencies-template', 'Multi-currency setup'),
('Translation Management', 'settings', 'translations', 'https://figma.com/settings/translations-template', 'Georgian/English text management'),
('System Preferences', 'settings', 'preferences', 'https://figma.com/settings/preferences-template', 'Organization-wide settings'),

-- AI Assistant Module
('AI Chat Interface', 'ai', 'chat', 'https://figma.com/ai/chat-template', 'Conversational AI assistance panel'),
('AI Analytics', 'ai', 'analytics', 'https://figma.com/ai/analytics-template', 'AI-powered insights and suggestions'),

-- Shared Components
('Navigation Menu', 'shared', 'navigation', 'https://figma.com/shared/navigation-template', 'Main application navigation'),
('Data Tables', 'shared', 'data_tables', 'https://figma.com/shared/tables-template', 'Reusable data table components'),
('Form Components', 'shared', 'forms', 'https://figma.com/shared/forms-template', 'Standard form inputs and validation'),
('Modal Dialogs', 'shared', 'modals', 'https://figma.com/shared/modals-template', 'Popup windows and confirmations'),
('Loading States', 'shared', 'loading', 'https://figma.com/shared/loading-template', 'Loading indicators and skeletons'),
('Error States', 'shared', 'errors', 'https://figma.com/shared/errors-template', 'Error message displays')

ON CONFLICT (module_name, function_name) 
DO UPDATE SET
    template_name = EXCLUDED.template_name,
    figma_url = EXCLUDED.figma_url,
    description = EXCLUDED.description,
    updated_at = NOW();

-- ===== Grant Permissions =====

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT ON public.figma_templates TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.figma_templates TO authenticated;

-- ===== Comments for Documentation =====

COMMENT ON TABLE public.figma_templates IS 'Design template references linking application functions to Figma designs';
COMMENT ON COLUMN public.figma_templates.template_name IS 'Human-readable name of the design template';
COMMENT ON COLUMN public.figma_templates.module_name IS 'Application module (auth, dashboard, bookkeeping, etc.)';
COMMENT ON COLUMN public.figma_templates.function_name IS 'Specific function within the module';
COMMENT ON COLUMN public.figma_templates.figma_url IS 'Direct link to the Figma design template';
COMMENT ON COLUMN public.figma_templates.version IS 'Template version using semantic versioning';

-- ===== Success Message =====
SELECT 'Figma templates table created successfully with design references!' AS status;