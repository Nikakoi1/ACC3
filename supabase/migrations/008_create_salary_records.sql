-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "double-entry-integrity", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling"]
-- @last-updated: 2025-09-21

-- Migration: Create salary records table
-- Tracks individual salary calculations and payments for employees
-- Required for payroll processing and accounting integration

-- =====================================
-- SALARY RECORDS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS public.salary_records (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    -- Period information
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    pay_date DATE,
    
    -- Salary amounts (in organization's base currency)
    base_salary DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (base_salary >= 0),
    allowances DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
    overtime_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (overtime_amount >= 0),
    bonus_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (bonus_amount >= 0),
    
    -- Deductions
    tax_deduction DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (tax_deduction >= 0),
    social_security_deduction DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (social_security_deduction >= 0),
    other_deductions DECIMAL(15,2) NOT NULL DEFAULT 0.00 CHECK (other_deductions >= 0),
    
    -- Calculated totals
    gross_amount DECIMAL(15,2) GENERATED ALWAYS AS (
        base_salary + allowances + overtime_amount + bonus_amount
    ) STORED,
    total_deductions DECIMAL(15,2) GENERATED ALWAYS AS (
        tax_deduction + social_security_deduction + other_deductions
    ) STORED,
    net_amount DECIMAL(15,2) GENERATED ALWAYS AS (
        base_salary + allowances + overtime_amount + bonus_amount - 
        tax_deduction - social_security_deduction - other_deductions
    ) STORED,
    
    -- Working time tracking
    days_worked INTEGER DEFAULT 0 CHECK (days_worked >= 0),
    overtime_hours DECIMAL(5,2) DEFAULT 0.00 CHECK (overtime_hours >= 0),
    
    -- Status and metadata
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'calculated', 'approved', 'paid', 'cancelled')),
    calculation_date TIMESTAMPTZ,
    approval_date TIMESTAMPTZ,
    payment_date TIMESTAMPTZ,
    
    -- Journal entry linking for accounting integration
    journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE SET NULL,
    
    -- Additional details
    notes TEXT,
    calculation_details JSONB DEFAULT '{}' NOT NULL,
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Business constraints
    CONSTRAINT salary_records_period_valid CHECK (period_start <= period_end),
    CONSTRAINT salary_records_pay_date_valid CHECK (pay_date IS NULL OR pay_date >= period_end),
    CONSTRAINT salary_records_net_positive CHECK (net_amount >= 0),
    CONSTRAINT salary_records_unique_period UNIQUE (employee_id, period_start, period_end)
);

-- Enable Row Level Security (policies defined in migration 014_create_rls_policies.sql)
ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;

-- =====================================
-- INDEXES
-- =====================================

CREATE INDEX IF NOT EXISTS salary_records_employee_id_idx ON public.salary_records(employee_id);
CREATE INDEX IF NOT EXISTS salary_records_organization_id_idx ON public.salary_records(organization_id);
CREATE INDEX IF NOT EXISTS salary_records_period_idx ON public.salary_records(period_start, period_end);
CREATE INDEX IF NOT EXISTS salary_records_status_idx ON public.salary_records(status);
CREATE INDEX IF NOT EXISTS salary_records_pay_date_idx ON public.salary_records(pay_date) WHERE pay_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS salary_records_journal_entry_idx ON public.salary_records(journal_entry_id) WHERE journal_entry_id IS NOT NULL;

-- =====================================
-- TRIGGERS
-- =====================================

-- Trigger to automatically update updated_at
CREATE TRIGGER update_salary_records_updated_at
    BEFORE UPDATE ON public.salary_records
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================
-- FUNCTIONS
-- =====================================

-- Function to calculate salary for an employee
CREATE OR REPLACE FUNCTION public.calculate_salary(
    p_employee_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_days_worked INTEGER DEFAULT NULL,
    p_overtime_hours DECIMAL DEFAULT 0
)
RETURNS UUID AS $$
DECLARE
    emp_record RECORD;
    working_days INTEGER;
    calculated_base DECIMAL(15,2);
    calculated_overtime DECIMAL(15,2);
    tax_rate DECIMAL(5,4) := 0.20; -- 20% tax rate (configurable)
    social_rate DECIMAL(5,4) := 0.02; -- 2% social security (configurable)
    salary_record_id UUID;
BEGIN
    -- Get employee details
    SELECT e.*, o.base_currency, o.settings
    INTO emp_record
    FROM public.employees e
    JOIN public.organizations o ON e.organization_id = o.id
    WHERE e.id = p_employee_id AND e.is_active = true;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Employee not found or inactive: %', p_employee_id;
    END IF;
    
    -- Calculate working days in period
    SELECT COUNT(*)
    INTO working_days
    FROM generate_series(p_period_start, p_period_end, '1 day'::interval) AS day
    WHERE EXTRACT(DOW FROM day) NOT IN (0, 6); -- Exclude weekends
    
    -- Use provided days_worked or calculated working days
    working_days := COALESCE(p_days_worked, working_days);
    
    -- Calculate base salary for period
    calculated_base := (emp_record.base_salary / 30.0) * working_days;
    
    -- Calculate overtime
    calculated_overtime := COALESCE(p_overtime_hours, 0) * (emp_record.base_salary / 160.0); -- Assuming 160 hours per month
    
    -- Insert salary record
    INSERT INTO public.salary_records (
        employee_id,
        organization_id,
        period_start,
        period_end,
        base_salary,
        overtime_amount,
        days_worked,
        overtime_hours,
        tax_deduction,
        social_security_deduction,
        status,
        calculation_date,
        created_by
    ) VALUES (
        p_employee_id,
        emp_record.organization_id,
        p_period_start,
        p_period_end,
        calculated_base,
        calculated_overtime,
        working_days,
        COALESCE(p_overtime_hours, 0),
        (calculated_base + calculated_overtime) * tax_rate,
        (calculated_base + calculated_overtime) * social_rate,
        'calculated',
        NOW(),
        auth.uid()
    ) RETURNING id INTO salary_record_id;
    
    RETURN salary_record_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to approve salary record
CREATE OR REPLACE FUNCTION public.approve_salary_record(
    p_salary_record_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    record_status TEXT;
BEGIN
    -- Check current status
    SELECT status INTO record_status
    FROM public.salary_records
    WHERE id = p_salary_record_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Salary record not found: %', p_salary_record_id;
    END IF;
    
    IF record_status != 'calculated' THEN
        RAISE EXCEPTION 'Salary record must be in calculated status to approve. Current status: %', record_status;
    END IF;
    
    -- Update to approved
    UPDATE public.salary_records
    SET 
        status = 'approved',
        approval_date = NOW(),
        updated_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_salary_record_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create journal entry for salary payment
CREATE OR REPLACE FUNCTION public.create_salary_journal_entry(
    p_salary_record_id UUID,
    p_salary_expense_account_id UUID,
    p_tax_payable_account_id UUID,
    p_social_payable_account_id UUID,
    p_cash_account_id UUID
)
RETURNS UUID AS $$
DECLARE
    salary_rec RECORD;
    emp_rec RECORD;
    je_id UUID;
BEGIN
    -- Get salary record details
    SELECT sr.*, e.first_name, e.last_name, e.employee_code
    INTO salary_rec
    FROM public.salary_records sr
    JOIN public.employees e ON sr.employee_id = e.id
    WHERE sr.id = p_salary_record_id AND sr.status = 'approved';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Salary record not found or not approved: %', p_salary_record_id;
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
        salary_rec.organization_id,
        format('Salary payment - %s %s (%s)', salary_rec.first_name, salary_rec.last_name, salary_rec.employee_code),
        COALESCE(salary_rec.pay_date, CURRENT_DATE),
        salary_rec.gross_amount,
        'draft',
        auth.uid()
    ) RETURNING id INTO je_id;
    
    -- Create journal entry lines
    -- Debit: Salary Expense
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        debit_amount,
        credit_amount,
        line_order
    ) VALUES (
        je_id,
        p_salary_expense_account_id,
        'Salary expense',
        salary_rec.gross_amount,
        0,
        1
    );
    
    -- Credit: Tax Payable
    IF salary_rec.tax_deduction > 0 THEN
        INSERT INTO public.journal_entry_lines (
            journal_entry_id,
            account_id,
            description,
            debit_amount,
            credit_amount,
            line_order
        ) VALUES (
            je_id,
            p_tax_payable_account_id,
            'Tax withheld',
            0,
            salary_rec.tax_deduction,
            2
        );
    END IF;
    
    -- Credit: Social Security Payable
    IF salary_rec.social_security_deduction > 0 THEN
        INSERT INTO public.journal_entry_lines (
            journal_entry_id,
            account_id,
            description,
            debit_amount,
            credit_amount,
            line_order
        ) VALUES (
            je_id,
            p_social_payable_account_id,
            'Social security withheld',
            0,
            salary_rec.social_security_deduction,
            3
        );
    END IF;
    
    -- Credit: Cash (net payment)
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        debit_amount,
        credit_amount,
        line_order
    ) VALUES (
        je_id,
        p_cash_account_id,
        'Net salary payment',
        0,
        salary_rec.net_amount,
        4
    );
    
    -- Link journal entry to salary record
    UPDATE public.salary_records
    SET 
        journal_entry_id = je_id,
        status = 'paid',
        payment_date = NOW(),
        updated_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_salary_record_id;
    
    RETURN je_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================
-- PERMISSIONS
-- =====================================

GRANT SELECT, INSERT, UPDATE ON public.salary_records TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_salary TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_salary_record TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_salary_journal_entry TO authenticated;

-- =====================================
-- COMMENTS
-- =====================================

COMMENT ON TABLE public.salary_records IS 'Individual salary calculations and payments for employees';
COMMENT ON COLUMN public.salary_records.gross_amount IS 'Total amount before deductions (calculated)';
COMMENT ON COLUMN public.salary_records.net_amount IS 'Final amount paid to employee (calculated)';
COMMENT ON COLUMN public.salary_records.calculation_details IS 'JSON object storing detailed calculation breakdown';
COMMENT ON FUNCTION public.calculate_salary IS 'Calculates salary for an employee for a given period';
COMMENT ON FUNCTION public.create_salary_journal_entry IS 'Creates accounting journal entry for salary payment';