# Data Model: Full-Stack Accounting Application

**Date**: September 21, 2025  
**Context**: Database schema and entity relationships for accounting application

## Core Entities

### User Management

#### users (Supabase Auth extended)
```sql
-- Extends auth.users table
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT DEFAULT 'user' CHECK (role IN ('admin', 'accountant', 'user')),
  language_preference TEXT DEFAULT 'en' CHECK (language_preference IN ('en', 'ka')),
  functional_currency TEXT DEFAULT 'USD',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### organizations
```sql
CREATE TABLE organizations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  functional_currency TEXT DEFAULT 'USD',
  reporting_period_start DATE,
  reporting_period_end DATE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### user_organizations
```sql
CREATE TABLE user_organizations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  organization_id UUID REFERENCES organizations(id),
  role TEXT DEFAULT 'user' CHECK (role IN ('admin', 'accountant', 'user')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, organization_id)
);
```

### Chart of Accounts

#### accounts
```sql
CREATE TABLE accounts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ka TEXT, -- Georgian translation
  account_type TEXT NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
  parent_id UUID REFERENCES accounts(id),
  is_active BOOLEAN DEFAULT true,
  description TEXT,
  description_ka TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, code)
);

-- Hierarchical account structure support
CREATE INDEX idx_accounts_parent_id ON accounts(parent_id);
CREATE INDEX idx_accounts_organization_id ON accounts(organization_id);
```

### Transaction Management

#### journal_entries
```sql
CREATE TABLE journal_entries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  entry_number TEXT, -- Auto-generated sequence
  description TEXT NOT NULL,
  description_ka TEXT,
  entry_date DATE NOT NULL,
  reference_number TEXT,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  currency TEXT DEFAULT 'USD',
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'posted', 'reversed')),
  created_by UUID REFERENCES auth.users(id),
  posted_by UUID REFERENCES auth.users(id),
  posted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_journal_entries_organization_id ON journal_entries(organization_id);
CREATE INDEX idx_journal_entries_entry_date ON journal_entries(entry_date);
CREATE INDEX idx_journal_entries_status ON journal_entries(status);
```

#### journal_entry_lines
```sql
CREATE TABLE journal_entry_lines (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id UUID REFERENCES accounts(id) NOT NULL,
  description TEXT,
  debit_amount DECIMAL(15,2) DEFAULT 0.00 CHECK (debit_amount >= 0),
  credit_amount DECIMAL(15,2) DEFAULT 0.00 CHECK (credit_amount >= 0),
  line_number INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))
);

CREATE INDEX idx_journal_entry_lines_journal_entry_id ON journal_entry_lines(journal_entry_id);
CREATE INDEX idx_journal_entry_lines_account_id ON journal_entry_lines(account_id);
```

### Operations

#### employees
```sql
CREATE TABLE employees (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  employee_code TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  position TEXT,
  department TEXT,
  hire_date DATE,
  salary_amount DECIMAL(15,2),
  salary_currency TEXT DEFAULT 'USD',
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, employee_code)
);
```

#### salary_records
```sql
CREATE TABLE salary_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  employee_id UUID REFERENCES employees(id) NOT NULL,
  pay_period_start DATE NOT NULL,
  pay_period_end DATE NOT NULL,
  gross_salary DECIMAL(15,2) NOT NULL,
  deductions DECIMAL(15,2) DEFAULT 0.00,
  net_salary DECIMAL(15,2) NOT NULL,
  currency TEXT DEFAULT 'USD',
  journal_entry_id UUID REFERENCES journal_entries(id),
  status TEXT DEFAULT 'calculated' CHECK (status IN ('calculated', 'paid', 'cancelled')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### assets
```sql
CREATE TABLE assets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  asset_code TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ka TEXT,
  category TEXT,
  purchase_date DATE,
  purchase_cost DECIMAL(15,2) NOT NULL,
  useful_life_years INTEGER,
  depreciation_method TEXT DEFAULT 'straight_line' CHECK (depreciation_method IN ('straight_line', 'declining_balance')),
  account_id UUID REFERENCES accounts(id),
  accumulated_depreciation_account_id UUID REFERENCES accounts(id),
  depreciation_expense_account_id UUID REFERENCES accounts(id),
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, asset_code)
);
```

#### depreciation_schedules
```sql
CREATE TABLE depreciation_schedules (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  asset_id UUID REFERENCES assets(id) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  depreciation_amount DECIMAL(15,2) NOT NULL,
  accumulated_depreciation DECIMAL(15,2) NOT NULL,
  book_value DECIMAL(15,2) NOT NULL,
  journal_entry_id UUID REFERENCES journal_entries(id),
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'posted')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Reporting

#### financial_reports
```sql
CREATE TABLE financial_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('balance_sheet', 'income_statement', 'cash_flow', 'equity_changes')),
  report_name TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  generated_data JSONB,
  parameters JSONB,
  generated_by UUID REFERENCES auth.users(id),
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### report_templates
```sql
CREATE TABLE report_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id),
  template_name TEXT NOT NULL,
  report_type TEXT NOT NULL,
  template_config JSONB NOT NULL,
  is_default BOOLEAN DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Translation & Localization

#### translations
```sql
CREATE TABLE translations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES organizations(id),
  term_key TEXT NOT NULL,
  english_text TEXT NOT NULL,
  georgian_text TEXT,
  context TEXT, -- 'account', 'transaction', 'report', etc.
  is_system_term BOOLEAN DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(organization_id, term_key, context)
);

CREATE INDEX idx_translations_organization_id ON translations(organization_id);
CREATE INDEX idx_translations_term_key ON translations(term_key);
```

### Session & AI Context

#### user_sessions
```sql
CREATE TABLE user_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  session_data JSONB DEFAULT '{}',
  current_module TEXT, -- 'dashboard', 'bookkeeping', etc.
  active_journal_entries UUID[], -- Array of journal entry IDs
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### ai_contexts
```sql
CREATE TABLE ai_contexts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  organization_id UUID REFERENCES organizations(id) NOT NULL,
  module_name TEXT NOT NULL,
  context_data JSONB NOT NULL,
  conversation_history JSONB DEFAULT '[]',
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, organization_id, module_name)
);
```

### Design Templates

#### figma_templates
```sql
CREATE TABLE figma_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  template_name TEXT NOT NULL,
  module_name TEXT NOT NULL,
  function_name TEXT NOT NULL,
  figma_url TEXT NOT NULL,
  description TEXT,
  version TEXT DEFAULT '1.0.0',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(module_name, function_name)
);
```

## Entity Relationships

### Primary Relationships
1. **Organization → Users**: Many-to-many through user_organizations
2. **Organization → Accounts**: One-to-many (hierarchical)
3. **Accounts → Journal Entry Lines**: One-to-many
4. **Journal Entries → Lines**: One-to-many
5. **Organization → Employees**: One-to-many
6. **Employees → Salary Records**: One-to-many
7. **Organization → Assets**: One-to-many
8. **Assets → Depreciation Schedules**: One-to-many

### Business Rules
1. **Double-Entry Integrity**: Each journal entry must have balanced debits and credits
2. **Account Hierarchy**: Accounts can have parent accounts within the same organization
3. **Currency Consistency**: All transactions must specify currency
4. **Audit Trail**: All financial records track creator and timestamps
5. **Soft Deletion**: Financial records are never hard deleted, only marked inactive
6. **Translation Completeness**: All user-visible terms must have translation entries

## Database Functions & Triggers

### Balance Validation
```sql
CREATE OR REPLACE FUNCTION validate_journal_entry_balance()
RETURNS TRIGGER AS $$
BEGIN
  -- Ensure debits equal credits for each journal entry
  IF (SELECT SUM(debit_amount) - SUM(credit_amount) 
      FROM journal_entry_lines 
      WHERE journal_entry_id = NEW.journal_entry_id) != 0 THEN
    RAISE EXCEPTION 'Journal entry debits must equal credits';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### Hierarchy Validation
```sql
CREATE OR REPLACE FUNCTION validate_account_hierarchy()
RETURNS TRIGGER AS $$
BEGIN
  -- Prevent circular references in account hierarchy
  IF NEW.parent_id IS NOT NULL AND NEW.id = NEW.parent_id THEN
    RAISE EXCEPTION 'Account cannot be its own parent';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

## Row Level Security Policies

### Organization-based Access
```sql
-- Users can only access data from their organizations
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY accounts_organization_policy ON accounts
  USING (organization_id IN (
    SELECT organization_id FROM user_organizations 
    WHERE user_id = auth.uid()
  ));
```

### Role-based Permissions
```sql
-- Only accountants and admins can modify journal entries
CREATE POLICY journal_entries_modify_policy ON journal_entries
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM user_organizations uo
      WHERE uo.user_id = auth.uid()
      AND uo.organization_id = journal_entries.organization_id
      AND uo.role IN ('admin', 'accountant')
    )
  );
```