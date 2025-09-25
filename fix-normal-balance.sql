-- Fix the create_default_chart_of_accounts_with_currency function to include normal_balance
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