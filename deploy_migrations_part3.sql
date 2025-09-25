-- Combined Migration Script Part 3 for Supabase Deployment
-- Execute this after deploy_migrations_part1.sql and deploy_migrations_part2.sql

-- ===== Migration 008: Create Salary Records =====

-- Salary Records table
CREATE TABLE IF NOT EXISTS public.salary_records (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    
    pay_period_start DATE NOT NULL,
    pay_period_end DATE NOT NULL,
    pay_date DATE NOT NULL,
    
    gross_salary DECIMAL(15,2) NOT NULL CHECK (gross_salary >= 0),
    
    -- Deductions
    tax_deductions DECIMAL(15,2) DEFAULT 0 CHECK (tax_deductions >= 0),
    social_security DECIMAL(15,2) DEFAULT 0 CHECK (social_security >= 0),
    other_deductions DECIMAL(15,2) DEFAULT 0 CHECK (other_deductions >= 0),
    
    -- Additional payments
    overtime_hours DECIMAL(8,2) DEFAULT 0 CHECK (overtime_hours >= 0),
    overtime_rate DECIMAL(15,2) DEFAULT 0 CHECK (overtime_rate >= 0),
    bonuses DECIMAL(15,2) DEFAULT 0 CHECK (bonuses >= 0),
    allowances DECIMAL(15,2) DEFAULT 0 CHECK (allowances >= 0),
    
    net_salary DECIMAL(15,2) NOT NULL CHECK (net_salary >= 0),
    currency CHAR(3) DEFAULT 'USD',
    
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'paid', 'cancelled')),
    
    journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
    
    notes TEXT,
    breakdown JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT salary_records_period_check CHECK (pay_period_end >= pay_period_start),
    CONSTRAINT salary_records_employee_period_unique UNIQUE (employee_id, pay_period_start, pay_period_end)
);

-- Enable RLS
ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS salary_records_organization_id_idx ON public.salary_records(organization_id);
CREATE INDEX IF NOT EXISTS salary_records_employee_id_idx ON public.salary_records(employee_id);
CREATE INDEX IF NOT EXISTS salary_records_pay_date_idx ON public.salary_records(pay_date);
CREATE INDEX IF NOT EXISTS salary_records_status_idx ON public.salary_records(status);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_salary_records_updated_at ON public.salary_records;
CREATE TRIGGER update_salary_records_updated_at
    BEFORE UPDATE ON public.salary_records
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 009: Create Assets =====

-- Assets table
CREATE TABLE IF NOT EXISTS public.assets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
    
    asset_number TEXT NOT NULL,
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT,
    description_ka TEXT,
    
    category TEXT NOT NULL,
    subcategory TEXT,
    
    purchase_date DATE NOT NULL,
    purchase_price DECIMAL(15,2) NOT NULL CHECK (purchase_price >= 0),
    currency CHAR(3) DEFAULT 'USD',
    
    useful_life_years INTEGER CHECK (useful_life_years IS NULL OR useful_life_years > 0),
    useful_life_months INTEGER CHECK (useful_life_months IS NULL OR useful_life_months > 0),
    salvage_value DECIMAL(15,2) DEFAULT 0 CHECK (salvage_value >= 0),
    
    depreciation_method TEXT DEFAULT 'straight_line' CHECK (depreciation_method IN ('straight_line', 'declining_balance', 'units_of_production', 'sum_of_years')),
    depreciation_rate DECIMAL(5,4) CHECK (depreciation_rate IS NULL OR (depreciation_rate > 0 AND depreciation_rate <= 1)),
    
    current_book_value DECIMAL(15,2) DEFAULT 0 CHECK (current_book_value >= 0),
    accumulated_depreciation DECIMAL(15,2) DEFAULT 0 CHECK (accumulated_depreciation >= 0),
    
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'disposed', 'sold', 'retired')),
    disposal_date DATE,
    disposal_value DECIMAL(15,2) CHECK (disposal_value IS NULL OR disposal_value >= 0),
    
    location TEXT,
    responsible_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
    
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    maintenance_log JSONB DEFAULT '[]' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT assets_number_org_unique UNIQUE (asset_number, organization_id),
    CONSTRAINT assets_disposal_check CHECK (disposal_date IS NULL OR disposal_date >= purchase_date)
);

-- Enable RLS
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS assets_organization_id_idx ON public.assets(organization_id);
CREATE INDEX IF NOT EXISTS assets_account_id_idx ON public.assets(account_id);
CREATE INDEX IF NOT EXISTS assets_number_idx ON public.assets(asset_number);
CREATE INDEX IF NOT EXISTS assets_category_idx ON public.assets(category);
CREATE INDEX IF NOT EXISTS assets_status_idx ON public.assets(status);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_assets_updated_at ON public.assets;
CREATE TRIGGER update_assets_updated_at
    BEFORE UPDATE ON public.assets
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 010: Create Depreciation Schedules =====

-- Depreciation Schedules table
CREATE TABLE IF NOT EXISTS public.depreciation_schedules (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
    
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    
    opening_book_value DECIMAL(15,2) NOT NULL CHECK (opening_book_value >= 0),
    depreciation_amount DECIMAL(15,2) NOT NULL CHECK (depreciation_amount >= 0),
    accumulated_depreciation DECIMAL(15,2) NOT NULL CHECK (accumulated_depreciation >= 0),
    closing_book_value DECIMAL(15,2) NOT NULL CHECK (closing_book_value >= 0),
    
    is_calculated BOOLEAN DEFAULT false NOT NULL,
    is_posted BOOLEAN DEFAULT false NOT NULL,
    
    journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
    
    notes TEXT,
    calculation_details JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT depreciation_schedules_asset_period_unique UNIQUE (asset_id, period_year, period_month)
);

-- Enable RLS
ALTER TABLE public.depreciation_schedules ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS depreciation_schedules_asset_id_idx ON public.depreciation_schedules(asset_id);
CREATE INDEX IF NOT EXISTS depreciation_schedules_period_idx ON public.depreciation_schedules(period_year, period_month);
CREATE INDEX IF NOT EXISTS depreciation_schedules_posted_idx ON public.depreciation_schedules(is_posted);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_depreciation_schedules_updated_at ON public.depreciation_schedules;
CREATE TRIGGER update_depreciation_schedules_updated_at
    BEFORE UPDATE ON public.depreciation_schedules
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 011: Create Translations =====

-- Translations table
CREATE TABLE IF NOT EXISTS public.translations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    term_key TEXT NOT NULL CHECK (length(term_key) >= 1 AND length(term_key) <= 255),
    context TEXT,
    category TEXT DEFAULT 'general',
    
    english_text TEXT NOT NULL,
    georgian_text TEXT,
    
    is_system BOOLEAN DEFAULT false NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT translations_key_org_context_unique UNIQUE (term_key, organization_id, context)
);

-- Enable RLS
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS translations_organization_id_idx ON public.translations(organization_id);
CREATE INDEX IF NOT EXISTS translations_term_key_idx ON public.translations(term_key);
CREATE INDEX IF NOT EXISTS translations_category_idx ON public.translations(category);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_translations_updated_at ON public.translations;
CREATE TRIGGER update_translations_updated_at
    BEFORE UPDATE ON public.translations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 012: Create Financial Reports =====

-- Financial Reports table
CREATE TABLE IF NOT EXISTS public.financial_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    report_type TEXT NOT NULL CHECK (report_type IN ('balance_sheet', 'income_statement', 'cash_flow', 'trial_balance', 'custom')),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT,
    
    template JSONB NOT NULL DEFAULT '{}',
    settings JSONB DEFAULT '{}' NOT NULL,
    
    is_system BOOLEAN DEFAULT false NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.financial_reports ENABLE ROW LEVEL SECURITY;

-- Report Executions table
CREATE TABLE IF NOT EXISTS public.report_executions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id UUID NOT NULL REFERENCES public.financial_reports(id) ON DELETE CASCADE,
    
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    
    status TEXT DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    result_data JSONB,
    error_message TEXT,
    
    file_path TEXT,
    file_format TEXT CHECK (file_format IN ('json', 'pdf', 'excel', 'csv')),
    
    executed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    completed_at TIMESTAMPTZ,
    executed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT report_executions_period_check CHECK (period_end >= period_start)
);

-- Enable RLS
ALTER TABLE public.report_executions ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS financial_reports_organization_id_idx ON public.financial_reports(organization_id);
CREATE INDEX IF NOT EXISTS financial_reports_type_idx ON public.financial_reports(report_type);
CREATE INDEX IF NOT EXISTS report_executions_report_id_idx ON public.report_executions(report_id);
CREATE INDEX IF NOT EXISTS report_executions_status_idx ON public.report_executions(status);

-- Triggers (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_financial_reports_updated_at ON public.financial_reports;
CREATE TRIGGER update_financial_reports_updated_at
    BEFORE UPDATE ON public.financial_reports
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 013: Create User Sessions =====

-- User Sessions table
CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    session_token TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    
    ip_address INET,
    user_agent TEXT,
    device_info JSONB DEFAULT '{}' NOT NULL,
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    last_activity TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- AI Conversations table
CREATE TABLE IF NOT EXISTS public.ai_conversations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    title TEXT NOT NULL DEFAULT 'New Conversation',
    context_type TEXT DEFAULT 'general' CHECK (context_type IN ('general', 'accounting', 'analysis', 'help')),
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

-- AI Messages table  
CREATE TABLE IF NOT EXISTS public.ai_messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    
    tokens_used INTEGER,
    model_used TEXT,
    response_time_ms INTEGER,
    
    metadata JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

-- Context Memory table
CREATE TABLE IF NOT EXISTS public.context_memory (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    context_key TEXT NOT NULL,
    context_value JSONB NOT NULL,
    context_type TEXT DEFAULT 'preference',
    
    expires_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT context_memory_user_key_unique UNIQUE (user_id, organization_id, context_key)
);

-- Enable RLS
ALTER TABLE public.context_memory ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS user_sessions_user_id_idx ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS user_sessions_token_idx ON public.user_sessions(session_token);
CREATE INDEX IF NOT EXISTS user_sessions_expires_idx ON public.user_sessions(expires_at);

CREATE INDEX IF NOT EXISTS ai_conversations_user_id_idx ON public.ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS ai_messages_conversation_id_idx ON public.ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS context_memory_user_id_idx ON public.context_memory(user_id);

-- Triggers (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_ai_conversations_updated_at ON public.ai_conversations;
CREATE TRIGGER update_ai_conversations_updated_at
    BEFORE UPDATE ON public.ai_conversations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_context_memory_updated_at ON public.context_memory;
CREATE TRIGGER update_context_memory_updated_at
    BEFORE UPDATE ON public.context_memory
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== SUCCESS MESSAGE =====
SELECT 'All database tables have been successfully created and configured!' AS status;