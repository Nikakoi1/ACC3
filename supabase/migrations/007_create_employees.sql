-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create employees table
-- Employee management for salary calculations and HR tracking

-- Create employees table
CREATE TABLE IF NOT EXISTS public.employees (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_code TEXT NOT NULL CHECK (length(employee_code) >= 1 AND length(employee_code) <= 20 AND employee_code ~ '^[A-Za-z0-9-]+$'),
    first_name TEXT NOT NULL CHECK (length(first_name) >= 1 AND length(first_name) <= 100),
    last_name TEXT NOT NULL CHECK (length(last_name) >= 1 AND length(last_name) <= 100),
    first_name_ka TEXT CHECK (first_name_ka IS NULL OR length(first_name_ka) <= 100),
    last_name_ka TEXT CHECK (last_name_ka IS NULL OR length(last_name_ka) <= 100),
    position TEXT NOT NULL CHECK (length(position) <= 100),
    position_ka TEXT CHECK (position_ka IS NULL OR length(position_ka) <= 100),
    department TEXT CHECK (department IS NULL OR length(department) <= 100),
    department_ka TEXT CHECK (department_ka IS NULL OR length(department_ka) <= 100),
    hire_date DATE NOT NULL,
    termination_date DATE CHECK (termination_date IS NULL OR termination_date >= hire_date),
    birth_date DATE CHECK (birth_date IS NULL OR birth_date < hire_date),
    national_id TEXT CHECK (national_id IS NULL OR length(national_id) <= 20),
    passport_number TEXT CHECK (passport_number IS NULL OR length(passport_number) <= 20),
    email TEXT CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    phone TEXT CHECK (phone IS NULL OR length(phone) <= 20),
    address TEXT CHECK (address IS NULL OR length(address) <= 500),
    address_ka TEXT CHECK (address_ka IS NULL OR length(address_ka) <= 500),
    emergency_contact_name TEXT CHECK (emergency_contact_name IS NULL OR length(emergency_contact_name) <= 100),
    emergency_contact_phone TEXT CHECK (emergency_contact_phone IS NULL OR length(emergency_contact_phone) <= 20),
    base_salary DECIMAL(15,2) CHECK (base_salary IS NULL OR base_salary >= 0),
    salary_currency TEXT DEFAULT 'GEL' CHECK (salary_currency IN ('GEL', 'USD', 'EUR', 'GBP')),
    employment_type TEXT DEFAULT 'full_time' CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'intern')),
    tax_id TEXT CHECK (tax_id IS NULL OR length(tax_id) <= 20),
    bank_account TEXT CHECK (bank_account IS NULL OR length(bank_account) <= 50),
    bank_name TEXT CHECK (bank_name IS NULL OR length(bank_name) <= 100),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 1000),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure unique employee code within organization
    CONSTRAINT employees_code_org_unique UNIQUE (employee_code, organization_id),
    
    -- Ensure national_id is unique if provided
    CONSTRAINT employees_national_id_unique UNIQUE (national_id) DEFERRABLE INITIALLY DEFERRED
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS employees_organization_id_idx ON public.employees(organization_id);
CREATE INDEX IF NOT EXISTS employees_employee_code_idx ON public.employees(employee_code);
CREATE INDEX IF NOT EXISTS employees_name_idx ON public.employees(first_name, last_name);
CREATE INDEX IF NOT EXISTS employees_hire_date_idx ON public.employees(hire_date);
CREATE INDEX IF NOT EXISTS employees_active_idx ON public.employees(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS employees_department_idx ON public.employees(department) WHERE department IS NOT NULL;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_employees_updated_at
    BEFORE UPDATE ON public.employees
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to generate next employee code
CREATE OR REPLACE FUNCTION public.generate_employee_code(
    organization_id UUID,
    prefix TEXT DEFAULT 'EMP'
)
RETURNS TEXT AS $$
DECLARE
    sequence_number INTEGER;
    employee_code TEXT;
BEGIN
    -- Get next sequence number for this organization
    SELECT COALESCE(MAX(
        CASE 
            WHEN employee_code ~ ('^' || prefix || '[0-9]+$') 
            THEN SUBSTR(employee_code, LENGTH(prefix) + 1)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1
    INTO sequence_number
    FROM public.employees
    WHERE employees.organization_id = generate_employee_code.organization_id;
    
    -- Format: PREFIX + 4-digit sequence
    employee_code := prefix || LPAD(sequence_number::TEXT, 4, '0');
    
    RETURN employee_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.employees TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_employee_code TO authenticated;

-- Add comments for documentation
COMMENT ON TABLE public.employees IS 'Employee master data for payroll and HR management';
COMMENT ON COLUMN public.employees.employee_code IS 'Unique employee identifier within organization';
COMMENT ON COLUMN public.employees.employment_type IS 'Type of employment: full_time, part_time, contract, intern';
COMMENT ON COLUMN public.employees.base_salary IS 'Base salary amount in specified currency';
COMMENT ON FUNCTION public.generate_employee_code IS 'Generates next sequential employee code';