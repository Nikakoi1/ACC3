-- Constitutional Meta Block
-- @constitution-meta
-- @version: 1.0.0
-- @context: database
-- @principles: ["data-reliability", "double-entry-integrity"]
-- @standards: ["query-optimization", "audit-trails"]
-- @last-updated: 2025-09-21

-- Migration: Seed data script
-- Sample chart of accounts and reference data for testing and demo

-- =====================================
-- FUNCTION TO CREATE DEMO ORGANIZATION
-- =====================================

CREATE OR REPLACE FUNCTION public.create_demo_organization()
RETURNS UUID AS $$
DECLARE
    demo_org_id UUID;
    demo_user_id UUID;
BEGIN
    -- Check if demo organization already exists
    SELECT id INTO demo_org_id 
    FROM public.organizations 
    WHERE name = 'Demo Accounting Company';
    
    IF demo_org_id IS NOT NULL THEN
        RETURN demo_org_id;
    END IF;
    
    -- Create demo user profile if not exists
    INSERT INTO public.profiles (
        id,
        email,
        first_name,
        last_name,
        first_name_ka,
        last_name_ka,
        preferred_language
    ) VALUES (
        '00000000-0000-0000-0000-000000000001',
        'demo@example.com',
        'Demo',
        'User',
        'დემო',
        'მომხმარებელი',
        'ka'
    ) ON CONFLICT (id) DO NOTHING;
    
    demo_user_id := '00000000-0000-0000-0000-000000000001';
    
    -- Create demo organization
    demo_org_id := public.create_organization_with_admin(
        'Demo Accounting Company',
        'დემო საბუღალტრო კომპანია',
        demo_user_id
    );
    
    -- Update organization with additional details
    UPDATE public.organizations
    SET 
        tax_number = '123456789',
        address = '123 Business Street, Tbilisi, Georgia',
        address_ka = '123 ბიზნეს ქუჩა, თბილისი, საქართველო',
        phone = '+995 32 123 456',
        email = 'info@demo-company.ge',
        business_type = 'Limited Liability Company',
        business_type_ka = 'შეზღუდული პასუხისმგებლობის კომპანია',
        base_currency = 'GEL'
    WHERE id = demo_org_id;
    
    RETURN demo_org_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================
-- CREATE DEMO DATA
-- =====================================

DO $$
DECLARE
    demo_org_id UUID;
    emp1_id UUID;
    emp2_id UUID;
    je1_id UUID;
    je2_id UUID;
BEGIN
    -- Create demo organization
    demo_org_id := public.create_demo_organization();
    
    -- Create default chart of accounts
    PERFORM public.create_default_chart_of_accounts_with_currency(demo_org_id);
    
    -- Create sample currencies
    INSERT INTO public.currencies (code, name, name_ka, symbol, is_base_currency, organization_id)
    VALUES 
        ('GEL', 'Georgian Lari', 'ლარი', '₾', true, demo_org_id),
        ('USD', 'US Dollar', 'აშშ დოლარი', '$', false, demo_org_id),
        ('EUR', 'Euro', 'ევრო', '€', false, demo_org_id)
    ON CONFLICT (code, organization_id) DO NOTHING;
    
    -- Create sample reporting periods
    INSERT INTO public.reporting_periods (name, name_ka, start_date, end_date, organization_id)
    VALUES 
        ('2024 Q1', '2024 I კვარტალი', '2024-01-01', '2024-03-31', demo_org_id),
        ('2024 Q2', '2024 II კვარტალი', '2024-04-01', '2024-06-30', demo_org_id),
        ('2024 Q3', '2024 III კვარტალი', '2024-07-01', '2024-09-30', demo_org_id),
        ('2024 Q4', '2024 IV კვარტალი', '2024-10-01', '2024-12-31', demo_org_id)
    ON CONFLICT DO NOTHING;
    
    -- Create sample employees
    INSERT INTO public.employees (
        employee_code,
        first_name,
        last_name,
        first_name_ka,
        last_name_ka,
        position,
        position_ka,
        hire_date,
        base_salary,
        employment_type,
        organization_id
    ) VALUES 
        ('EMP0001', 'John', 'Smith', 'ჯონ', 'სმითი', 'Accountant', 'ბუღალტერი', '2024-01-15', 2500.00, 'full_time', demo_org_id),
        ('EMP0002', 'Mary', 'Johnson', 'მერი', 'ჯონსონი', 'Financial Manager', 'ფინანსური მენეჯერი', '2024-02-01', 3500.00, 'full_time', demo_org_id)
    ON CONFLICT (employee_code, organization_id) DO NOTHING
    RETURNING id INTO emp1_id;
    
    -- Get employee IDs if they already exist
    IF emp1_id IS NULL THEN
        SELECT id INTO emp1_id FROM public.employees WHERE employee_code = 'EMP0001' AND organization_id = demo_org_id;
    END IF;
    
    SELECT id INTO emp2_id FROM public.employees WHERE employee_code = 'EMP0002' AND organization_id = demo_org_id;
    
    -- Create sample assets
    INSERT INTO public.assets (
        asset_code,
        name,
        name_ka,
        category,
        purchase_date,
        purchase_cost,
        useful_life_years,
        salvage_value,
        depreciation_method,
        organization_id
    ) VALUES 
        ('COMP001', 'Office Computer', 'ოფისის კომპიუტერი', 'IT Equipment', '2024-01-10', 1500.00, 5, 100.00, 'straight_line', demo_org_id),
        ('DESK001', 'Office Desk', 'ოფისის მაგიდა', 'Furniture', '2024-01-10', 300.00, 10, 50.00, 'straight_line', demo_org_id)
    ON CONFLICT (asset_code, organization_id) DO NOTHING;
    
    -- Create sample translations
    INSERT INTO public.translations (term_key, context, english_text, georgian_text, organization_id)
    VALUES 
        ('welcome_message', 'dashboard', 'Welcome to your accounting dashboard', 'მოგესალმებით თქვენს საბუღალტრო დაშბორდზე', demo_org_id),
        ('new_transaction', 'buttons', 'New Transaction', 'ახალი ტრანზაქცია', demo_org_id),
        ('chart_of_accounts', 'navigation', 'Chart of Accounts', 'ანგარიშთა გეგმა', demo_org_id),
        ('trial_balance', 'reports', 'Trial Balance', 'საცდელი ბალანსი', demo_org_id),
        ('income_statement', 'reports', 'Income Statement', 'მოგება-ზარალის შესახებ ანგარიში', demo_org_id),
        ('balance_sheet', 'reports', 'Balance Sheet', 'ბალანსი', demo_org_id)
    ON CONFLICT (term_key, context, organization_id) DO NOTHING;
    
    -- Create sample journal entries
    INSERT INTO public.journal_entries (
        entry_number,
        description,
        description_ka,
        entry_date,
        total_amount,
        status,
        organization_id,
        created_by
    ) VALUES 
        ('JE-2024-000001', 'Initial Capital Investment', 'საწყისი კაპიტალის ინვესტიცია', '2024-01-01', 50000.00, 'posted', demo_org_id, '00000000-0000-0000-0000-000000000001'),
        ('JE-2024-000002', 'Office Equipment Purchase', 'ოფისის აღჭურვილობის შეძენა', '2024-01-10', 1800.00, 'posted', demo_org_id, '00000000-0000-0000-0000-000000000001')
    ON CONFLICT (entry_number, organization_id) DO NOTHING
    RETURNING id INTO je1_id;
    
    -- Get journal entry IDs if they already exist
    IF je1_id IS NULL THEN
        SELECT id INTO je1_id FROM public.journal_entries WHERE entry_number = 'JE-2024-000001' AND organization_id = demo_org_id;
    END IF;
    
    SELECT id INTO je2_id FROM public.journal_entries WHERE entry_number = 'JE-2024-000002' AND organization_id = demo_org_id;
    
    -- Create journal entry lines for capital investment
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        description_ka,
        debit_amount,
        credit_amount,
        line_order
    ) 
    SELECT 
        je1_id,
        a.id,
        CASE 
            WHEN a.code = '1110' THEN 'Cash received from owner'
            WHEN a.code = '3100' THEN 'Initial share capital'
        END,
        CASE 
            WHEN a.code = '1110' THEN 'მფლობელისგან მიღებული ნაღდი ფული'
            WHEN a.code = '3100' THEN 'საწყისი წილობრივი კაპიტალი'
        END,
        CASE WHEN a.code = '1110' THEN 50000.00 ELSE 0.00 END,
        CASE WHEN a.code = '3100' THEN 50000.00 ELSE 0.00 END,
        CASE WHEN a.code = '1110' THEN 1 ELSE 2 END
    FROM public.accounts a
    WHERE a.organization_id = demo_org_id
    AND a.code IN ('1110', '3100')
    AND NOT EXISTS (
        SELECT 1 FROM public.journal_entry_lines 
        WHERE journal_entry_id = je1_id 
        AND account_id = a.id
    );
    
    -- Create journal entry lines for equipment purchase
    INSERT INTO public.journal_entry_lines (
        journal_entry_id,
        account_id,
        description,
        description_ka,
        debit_amount,
        credit_amount,
        line_order
    ) 
    SELECT 
        je2_id,
        a.id,
        CASE 
            WHEN a.code = '1500' THEN 'Computer and desk purchase'
            WHEN a.code = '1110' THEN 'Payment for equipment'
        END,
        CASE 
            WHEN a.code = '1500' THEN 'კომპიუტერისა და მაგიდის შეძენა'
            WHEN a.code = '1110' THEN 'აღჭურვილობისთვის გადახდა'
        END,
        CASE WHEN a.code = '1500' THEN 1800.00 ELSE 0.00 END,
        CASE WHEN a.code = '1110' THEN 1800.00 ELSE 0.00 END,
        CASE WHEN a.code = '1500' THEN 1 ELSE 2 END
    FROM public.accounts a
    WHERE a.organization_id = demo_org_id
    AND a.code IN ('1500', '1110')
    AND je2_id IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM public.journal_entry_lines 
        WHERE journal_entry_id = je2_id 
        AND account_id = a.id
    );
    
    -- Create sample salary records
    INSERT INTO public.salary_records (
        employee_id,
        period_start,
        period_end,
        base_salary,
        allowances,
        deductions,
        status,
        organization_id
    ) VALUES 
        (emp1_id, '2024-01-01', '2024-01-31', 2500.00, 200.00, 350.00, 'paid', demo_org_id),
        (emp2_id, '2024-01-01', '2024-01-31', 3500.00, 300.00, 490.00, 'paid', demo_org_id)
    WHERE emp1_id IS NOT NULL AND emp2_id IS NOT NULL
    ON CONFLICT DO NOTHING;
    
END $$;

-- =====================================
-- VERIFICATION FUNCTIONS
-- =====================================

-- Function to verify demo data integrity
CREATE OR REPLACE FUNCTION public.verify_demo_data()
RETURNS TABLE (
    check_name TEXT,
    status TEXT,
    details TEXT
) AS $$
BEGIN
    -- Check if demo organization exists
    RETURN QUERY
    SELECT 
        'Demo Organization' as check_name,
        CASE WHEN COUNT(*) > 0 THEN 'PASS' ELSE 'FAIL' END as status,
        'Demo organization: ' || COALESCE(MAX(name), 'Not found') as details
    FROM public.organizations 
    WHERE name = 'Demo Accounting Company';
    
    -- Check accounts
    RETURN QUERY
    SELECT 
        'Chart of Accounts' as check_name,
        CASE WHEN COUNT(*) >= 10 THEN 'PASS' ELSE 'FAIL' END as status,
        'Number of accounts: ' || COUNT(*)::TEXT as details
    FROM public.accounts a
    JOIN public.organizations o ON a.organization_id = o.id
    WHERE o.name = 'Demo Accounting Company';
    
    -- Check journal entries balance
    RETURN QUERY
    SELECT 
        'Journal Entries Balance' as check_name,
        CASE WHEN ABS(COALESCE(SUM(jel.debit_amount) - SUM(jel.credit_amount), 0)) < 0.01 THEN 'PASS' ELSE 'FAIL' END as status,
        'Balance difference: ' || COALESCE(SUM(jel.debit_amount) - SUM(jel.credit_amount), 0)::TEXT as details
    FROM public.journal_entry_lines jel
    JOIN public.journal_entries je ON jel.journal_entry_id = je.id
    JOIN public.organizations o ON je.organization_id = o.id
    WHERE o.name = 'Demo Accounting Company'
    AND je.status = 'posted';
    
    -- Check employees
    RETURN QUERY
    SELECT 
        'Employees' as check_name,
        CASE WHEN COUNT(*) >= 2 THEN 'PASS' ELSE 'FAIL' END as status,
        'Number of employees: ' || COUNT(*)::TEXT as details
    FROM public.employees e
    JOIN public.organizations o ON e.organization_id = o.id
    WHERE o.name = 'Demo Accounting Company';
    
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.create_demo_organization TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_demo_data TO authenticated;

-- Add comments
COMMENT ON FUNCTION public.create_demo_organization IS 'Creates demo organization with sample data for testing';
COMMENT ON FUNCTION public.verify_demo_data IS 'Verifies integrity of demo data setup';

-- Log completion
INSERT INTO public.audit_logs (
    table_name,
    record_id,
    operation,
    new_values,
    user_id,
    organization_id
) 
SELECT 
    'seed_data',
    'initial_setup',
    'INSERT',
    '{"status": "completed", "version": "1.0.0"}'::jsonb,
    '00000000-0000-0000-0000-000000000001',
    id
FROM public.organizations 
WHERE name = 'Demo Accounting Company'
LIMIT 1;