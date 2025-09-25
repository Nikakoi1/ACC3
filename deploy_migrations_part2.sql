-- Combined Migration Script Part 2 for Supabase Deployment
-- Execute this after deploy_migrations_part1.sql

-- ===== Migration 005: Create Journal Entries =====

-- Journal Entries table
CREATE TABLE IF NOT EXISTS public.journal_entries (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    entry_number TEXT NOT NULL,
    description TEXT NOT NULL CHECK (length(description) >= 1),
    description_ka TEXT,
    
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    posted_date DATE,
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    
    reference_number TEXT,
    source_document TEXT,
    entry_type TEXT DEFAULT 'manual' CHECK (entry_type IN ('manual', 'automatic', 'adjustment', 'closing')),
    
    total_amount DECIMAL(15,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'posted', 'reversed')),
    
    tags TEXT[],
    attachments JSONB DEFAULT '[]' NOT NULL,
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    posted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT journal_entries_number_org_unique UNIQUE (entry_number, organization_id)
);

-- Enable RLS
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS journal_entries_organization_id_idx ON public.journal_entries(organization_id);
CREATE INDEX IF NOT EXISTS journal_entries_date_idx ON public.journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS journal_entries_period_idx ON public.journal_entries(period_year, period_month);
CREATE INDEX IF NOT EXISTS journal_entries_status_idx ON public.journal_entries(status);
CREATE INDEX IF NOT EXISTS journal_entries_type_idx ON public.journal_entries(entry_type);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_journal_entries_updated_at ON public.journal_entries;
CREATE TRIGGER update_journal_entries_updated_at
    BEFORE UPDATE ON public.journal_entries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 006: Create Journal Entry Lines =====

-- Journal Entry Lines table
CREATE TABLE IF NOT EXISTS public.journal_entry_lines (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    journal_entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
    
    line_number INTEGER NOT NULL CHECK (line_number > 0),
    description TEXT,
    description_ka TEXT,
    
    debit_amount DECIMAL(15,2) DEFAULT 0 CHECK (debit_amount >= 0),
    credit_amount DECIMAL(15,2) DEFAULT 0 CHECK (credit_amount >= 0),
    
    quantity DECIMAL(15,4),
    unit_price DECIMAL(15,4),
    reference_id UUID,
    reference_type TEXT,
    
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT journal_entry_lines_unique UNIQUE (journal_entry_id, line_number),
    CONSTRAINT journal_entry_lines_amount_check CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR 
        (debit_amount = 0 AND credit_amount > 0)
    )
);

-- Enable RLS
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS journal_entry_lines_entry_id_idx ON public.journal_entry_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS journal_entry_lines_account_id_idx ON public.journal_entry_lines(account_id);
CREATE INDEX IF NOT EXISTS journal_entry_lines_reference_idx ON public.journal_entry_lines(reference_id, reference_type);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_journal_entry_lines_updated_at ON public.journal_entry_lines;
CREATE TRIGGER update_journal_entry_lines_updated_at
    BEFORE UPDATE ON public.journal_entry_lines
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 007: Create Employees =====

-- Employees table
CREATE TABLE IF NOT EXISTS public.employees (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    employee_number TEXT NOT NULL,
    first_name TEXT NOT NULL CHECK (length(first_name) >= 1 AND length(first_name) <= 255),
    last_name TEXT NOT NULL CHECK (length(last_name) >= 1 AND length(last_name) <= 255),
    first_name_ka TEXT CHECK (first_name_ka IS NULL OR length(first_name_ka) <= 255),
    last_name_ka TEXT CHECK (last_name_ka IS NULL OR length(last_name_ka) <= 255),
    
    email TEXT CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    phone TEXT,
    personal_id TEXT,
    
    hire_date DATE NOT NULL,
    termination_date DATE,
    employment_status TEXT DEFAULT 'active' CHECK (employment_status IN ('active', 'inactive', 'terminated')),
    
    department TEXT,
    position TEXT,
    position_ka TEXT,
    
    base_salary DECIMAL(15,2) CHECK (base_salary IS NULL OR base_salary >= 0),
    salary_currency CHAR(3) DEFAULT 'USD',
    salary_frequency TEXT DEFAULT 'monthly' CHECK (salary_frequency IN ('hourly', 'daily', 'weekly', 'monthly', 'yearly')),
    
    address JSONB DEFAULT '{}' NOT NULL,
    emergency_contact JSONB DEFAULT '{}' NOT NULL,
    tax_info JSONB DEFAULT '{}' NOT NULL,
    benefits JSONB DEFAULT '{}' NOT NULL,
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT employees_number_org_unique UNIQUE (employee_number, organization_id),
    CONSTRAINT employees_termination_check CHECK (termination_date IS NULL OR termination_date >= hire_date)
);

-- Enable RLS
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS employees_organization_id_idx ON public.employees(organization_id);
CREATE INDEX IF NOT EXISTS employees_number_idx ON public.employees(employee_number);
CREATE INDEX IF NOT EXISTS employees_status_idx ON public.employees(employment_status);
CREATE INDEX IF NOT EXISTS employees_name_idx ON public.employees(last_name, first_name);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_employees_updated_at ON public.employees;
CREATE TRIGGER update_employees_updated_at
    BEFORE UPDATE ON public.employees
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Continue to Part 3 for remaining migrations =====