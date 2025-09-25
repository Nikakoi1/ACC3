-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["double-entry-integrity", "data-reliability", "security-access-control"]
-- @standards: ["query-optimization", "comprehensive-error-handling", "audit-trails"]
-- @last-updated: 2025-09-21

-- Migration: Add currency support to accounts table
-- Enables multi-currency accounting with automatic conversion to reporting currency
-- Each account can have its own working currency while maintaining reporting currency consistency

-- Ensure the account_type enum exists (in case migration 004 wasn't applied)
DO $$ BEGIN
    CREATE TYPE public.account_type AS ENUM ('asset', 'liability', 'equity', 'revenue', 'expense');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add currency field to accounts table
DO $$ BEGIN
    ALTER TABLE public.accounts 
    ADD COLUMN currency TEXT DEFAULT 'GEL' NOT NULL 
    CHECK (currency IN ('GEL', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'TRY'));
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Add currency description field for display purposes
DO $$ BEGIN
    ALTER TABLE public.accounts 
    ADD COLUMN currency_description TEXT;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Create index for currency-based queries
CREATE INDEX IF NOT EXISTS accounts_currency_idx ON public.accounts(currency);
CREATE INDEX IF NOT EXISTS accounts_currency_org_idx ON public.accounts(currency, organization_id);

-- Update the get_account_balance function to support currency
CREATE OR REPLACE FUNCTION public.get_account_balance_with_currency(
    account_id UUID,
    as_of_date DATE DEFAULT CURRENT_DATE,
    target_currency TEXT DEFAULT NULL
)
RETURNS TABLE (
    balance DECIMAL(15,2),
    account_currency TEXT,
    converted_balance DECIMAL(15,2),
    target_currency_code TEXT,
    exchange_rate DECIMAL(10,6)
) AS $$
DECLARE
    account_normal_balance TEXT;
    account_currency_code TEXT;
    debit_total DECIMAL(15,2) := 0;
    credit_total DECIMAL(15,2) := 0;
    account_balance DECIMAL(15,2);
    org_currency TEXT;
    conversion_rate DECIMAL(10,6) := 1.0;
    converted_amount DECIMAL(15,2);
BEGIN
    -- Get account details
    SELECT normal_balance, currency INTO account_normal_balance, account_currency_code
    FROM public.accounts
    WHERE id = account_id;
    
    -- Get organization default currency if target_currency not specified
    IF target_currency IS NULL THEN
        SELECT default_currency INTO org_currency
        FROM public.organizations o
        JOIN public.accounts a ON a.organization_id = o.id
        WHERE a.id = account_id;
        target_currency := org_currency;
    END IF;
    
    -- Calculate totals from journal entry lines
    SELECT 
        COALESCE(SUM(debit_amount), 0),
        COALESCE(SUM(credit_amount), 0)
    INTO debit_total, credit_total
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON jel.journal_entry_id = je.id
    WHERE jel.account_id = get_account_balance_with_currency.account_id
    AND je.entry_date <= as_of_date
    AND je.status = 'posted';
    
    -- Calculate balance based on normal balance
    IF account_normal_balance = 'debit' THEN
        account_balance := debit_total - credit_total;
    ELSE
        account_balance := credit_total - debit_total;
    END IF;
    
    -- Get exchange rate if currency conversion needed
    IF account_currency_code != target_currency THEN
        SELECT rate INTO conversion_rate
        FROM public.exchange_rates
        WHERE from_currency = account_currency_code
        AND to_currency = target_currency
        AND rate_date <= as_of_date
        ORDER BY rate_date DESC
        LIMIT 1;
        
        -- If no exchange rate found, use 1.0 (will need manual update)
        IF conversion_rate IS NULL THEN
            conversion_rate := 1.0;
        END IF;
    END IF;
    
    converted_amount := account_balance * conversion_rate;
    
    RETURN QUERY SELECT 
        account_balance,
        account_currency_code,
        converted_amount,
        target_currency,
        conversion_rate;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to get all account balances with currency conversion
CREATE OR REPLACE FUNCTION public.get_trial_balance_with_currency(
    organization_id UUID,
    as_of_date DATE DEFAULT CURRENT_DATE,
    target_currency TEXT DEFAULT NULL
)
RETURNS TABLE (
    account_id UUID,
    account_code TEXT,
    account_name TEXT,
    account_type public.account_type,
    account_currency TEXT,
    balance DECIMAL(15,2),
    converted_balance DECIMAL(15,2),
    target_currency_code TEXT
) AS $$
DECLARE
    org_currency TEXT;
BEGIN
    -- Get organization default currency if target_currency not specified
    IF target_currency IS NULL THEN
        SELECT default_currency INTO org_currency
        FROM public.organizations
        WHERE id = get_trial_balance_with_currency.organization_id;
        target_currency := org_currency;
    END IF;
    
    RETURN QUERY
    SELECT 
        a.id,
        a.code,
        a.name,
        a.account_type,
        a.currency,
        bal.balance,
        bal.converted_balance,
        bal.target_currency_code
    FROM public.accounts a
    CROSS JOIN LATERAL (
        SELECT * FROM public.get_account_balance_with_currency(a.id, as_of_date, target_currency)
    ) bal
    WHERE a.organization_id = get_trial_balance_with_currency.organization_id
    AND a.is_active = true
    ORDER BY a.code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update the create_default_chart_of_accounts function to set currency from organization
CREATE OR REPLACE FUNCTION public.create_default_chart_of_accounts_with_currency(
    organization_id UUID
)
RETURNS INTEGER AS $$
DECLARE
    accounts_created INTEGER := 0;
    org_currency TEXT;
    current_assets_id UUID;
    ppe_id UUID;
    current_liabilities_id UUID;
    equity_id UUID;
    revenue_id UUID;
    expenses_id UUID;
BEGIN
    -- Get organization default currency
    SELECT default_currency INTO org_currency
    FROM public.organizations
    WHERE id = organization_id;
    
    -- If no currency found, default to GEL
    IF org_currency IS NULL THEN
        org_currency := 'GEL';
    END IF;
    
    -- Assets
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('1000', 'Current Assets', 'მიმდინარე აქტივები', 'asset', organization_id, true, 'debit', org_currency)
    RETURNING id INTO current_assets_id;
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, parent_id, organization_id, is_system, normal_balance, currency)
    VALUES 
        ('1100', 'Cash and Cash Equivalents', 'ნაღდი ფული და მისი ეკვივალენტები', 'asset', current_assets_id, organization_id, true, 'debit', org_currency),
        ('1110', 'Cash in Bank', 'ნაღდი ფული ბანკში', 'asset', current_assets_id, organization_id, true, 'debit', org_currency),
        ('1200', 'Accounts Receivable', 'დებიტორული დავალიანება', 'asset', current_assets_id, organization_id, true, 'debit', org_currency),
        ('1300', 'Inventory', 'მარაგები', 'asset', current_assets_id, organization_id, true, 'debit', org_currency);
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('1500', 'Property, Plant & Equipment', 'ძირითადი საშუალებები', 'asset', organization_id, true, 'debit', org_currency)
    RETURNING id INTO ppe_id;
    
    -- Liabilities
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('2000', 'Current Liabilities', 'მიმდინარე ვალდებულებები', 'liability', organization_id, true, 'credit', org_currency)
    RETURNING id INTO current_liabilities_id;
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, parent_id, organization_id, is_system, normal_balance, currency)
    VALUES 
        ('2100', 'Accounts Payable', 'კრედიტორული დავალიანება', 'liability', current_liabilities_id, organization_id, true, 'credit', org_currency),
        ('2200', 'Accrued Expenses', 'დარიცხული ხარჯები', 'liability', current_liabilities_id, organization_id, true, 'credit', org_currency);
    
    -- Equity
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('3000', 'Equity', 'კაპიტალი', 'equity', organization_id, true, 'credit', org_currency)
    RETURNING id INTO equity_id;
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, parent_id, organization_id, is_system, normal_balance, currency)
    VALUES 
        ('3100', 'Share Capital', 'წილობრივი კაპიტალი', 'equity', equity_id, organization_id, true, 'credit', org_currency),
        ('3200', 'Retained Earnings', 'დაგროვებული მოგება', 'equity', equity_id, organization_id, true, 'credit', org_currency);
    
    -- Revenue
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('4000', 'Revenue', 'შემოსავალი', 'revenue', organization_id, true, 'credit', org_currency)
    RETURNING id INTO revenue_id;
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, parent_id, organization_id, is_system, normal_balance, currency)
    VALUES ('4100', 'Sales Revenue', 'გაყიდვების შემოსავალი', 'revenue', revenue_id, organization_id, true, 'credit', org_currency);
    
    -- Expenses
    INSERT INTO public.accounts (code, name, name_ka, account_type, organization_id, is_system, normal_balance, currency)
    VALUES ('5000', 'Operating Expenses', 'ოპერაციული ხარჯები', 'expense', organization_id, true, 'debit', org_currency)
    RETURNING id INTO expenses_id;
    
    INSERT INTO public.accounts (code, name, name_ka, account_type, parent_id, organization_id, is_system, normal_balance, currency)
    VALUES 
        ('5100', 'Cost of Goods Sold', 'გაყიდული პროდუქციის თვითღირებულება', 'expense', expenses_id, organization_id, true, 'debit', org_currency),
        ('5200', 'Salaries and Wages', 'ხელფასები', 'expense', expenses_id, organization_id, true, 'debit', org_currency),
        ('5400', 'Depreciation Expense', 'ამორტიზაციის ხარჯი', 'expense', expenses_id, organization_id, true, 'debit', org_currency);
    
    GET DIAGNOSTICS accounts_created = ROW_COUNT;
    RETURN accounts_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions for new functions
GRANT EXECUTE ON FUNCTION public.get_account_balance_with_currency TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_trial_balance_with_currency TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_default_chart_of_accounts_with_currency TO authenticated;

-- Grant permissions for account_type enum if it was just created
GRANT USAGE ON TYPE public.account_type TO authenticated;

-- Add comments for documentation
COMMENT ON COLUMN public.accounts.currency IS 'Working currency for this account (defaults to organization reporting currency)';
COMMENT ON COLUMN public.accounts.currency_description IS 'Human-readable currency description for display';
COMMENT ON FUNCTION public.get_account_balance_with_currency IS 'Gets account balance with optional currency conversion';
COMMENT ON FUNCTION public.get_trial_balance_with_currency IS 'Gets trial balance for organization with currency conversion';
COMMENT ON FUNCTION public.create_default_chart_of_accounts_with_currency IS 'Creates default chart with organization currency';