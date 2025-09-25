# API Contracts: Accounting Application

**Date**: September 21, 2025  
**Context**: REST API specifications for accounting application endpoints

## Authentication Endpoints

### POST /api/auth/login
```typescript
interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  user: {
    id: string;
    email: string;
    full_name: string;
    role: 'admin' | 'accountant' | 'user';
    language_preference: 'en' | 'ka';
  };
  access_token: string;
  refresh_token: string;
}
```

### POST /api/auth/logout
```typescript
interface LogoutRequest {
  refresh_token: string;
}

interface LogoutResponse {
  success: boolean;
}
```

## Organization Management

### GET /api/organizations
```typescript
interface OrganizationsResponse {
  organizations: Array<{
    id: string;
    name: string;
    functional_currency: string;
    reporting_period_start: string;
    reporting_period_end: string;
    role: 'admin' | 'accountant' | 'user';
  }>;
}
```

### POST /api/organizations
```typescript
interface CreateOrganizationRequest {
  name: string;
  functional_currency: string;
  reporting_period_start: string;
  reporting_period_end: string;
}

interface CreateOrganizationResponse {
  organization: {
    id: string;
    name: string;
    functional_currency: string;
    reporting_period_start: string;
    reporting_period_end: string;
  };
}
```

## Chart of Accounts

### GET /api/accounts
```typescript
interface AccountsRequest {
  organization_id: string;
  parent_id?: string;
  account_type?: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  is_active?: boolean;
}

interface AccountsResponse {
  accounts: Array<{
    id: string;
    code: string;
    name: string;
    name_ka?: string;
    account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
    parent_id?: string;
    is_active: boolean;
    children?: Array<Account>;
    balance?: {
      debit: number;
      credit: number;
      net: number;
    };
  }>;
}
```

### POST /api/accounts
```typescript
interface CreateAccountRequest {
  organization_id: string;
  code: string;
  name: string;
  name_ka?: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_id?: string;
  description?: string;
  description_ka?: string;
}

interface CreateAccountResponse {
  account: {
    id: string;
    code: string;
    name: string;
    name_ka?: string;
    account_type: string;
    parent_id?: string;
    is_active: boolean;
  };
}
```

### PUT /api/accounts/:id
```typescript
interface UpdateAccountRequest {
  name?: string;
  name_ka?: string;
  parent_id?: string;
  description?: string;
  description_ka?: string;
  is_active?: boolean;
}

interface UpdateAccountResponse {
  account: {
    id: string;
    code: string;
    name: string;
    name_ka?: string;
    account_type: string;
    parent_id?: string;
    is_active: boolean;
  };
}
```

## Journal Entries

### GET /api/journal-entries
```typescript
interface JournalEntriesRequest {
  organization_id: string;
  status?: 'draft' | 'posted' | 'reversed';
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

interface JournalEntriesResponse {
  journal_entries: Array<{
    id: string;
    entry_number: string;
    description: string;
    description_ka?: string;
    entry_date: string;
    total_amount: number;
    currency: string;
    status: 'draft' | 'posted' | 'reversed';
    lines: Array<{
      id: string;
      account: {
        id: string;
        code: string;
        name: string;
      };
      description?: string;
      debit_amount: number;
      credit_amount: number;
    }>;
  }>;
  total_count: number;
}
```

### POST /api/journal-entries
```typescript
interface CreateJournalEntryRequest {
  organization_id: string;
  description: string;
  description_ka?: string;
  entry_date: string;
  reference_number?: string;
  currency: string;
  lines: Array<{
    account_id: string;
    description?: string;
    debit_amount: number;
    credit_amount: number;
  }>;
}

interface CreateJournalEntryResponse {
  journal_entry: {
    id: string;
    entry_number: string;
    description: string;
    entry_date: string;
    total_amount: number;
    status: 'draft';
    lines: Array<JournalEntryLine>;
  };
}
```

### POST /api/journal-entries/:id/post
```typescript
interface PostJournalEntryRequest {
  // No body required
}

interface PostJournalEntryResponse {
  journal_entry: {
    id: string;
    status: 'posted';
    posted_at: string;
    posted_by: string;
  };
}
```

## Operations - Salaries

### GET /api/employees
```typescript
interface EmployeesRequest {
  organization_id: string;
  is_active?: boolean;
}

interface EmployeesResponse {
  employees: Array<{
    id: string;
    employee_code: string;
    first_name: string;
    last_name: string;
    email?: string;
    position?: string;
    department?: string;
    salary_amount: number;
    salary_currency: string;
    is_active: boolean;
  }>;
}
```

### POST /api/salary-records
```typescript
interface CreateSalaryRecordRequest {
  organization_id: string;
  employee_id: string;
  pay_period_start: string;
  pay_period_end: string;
  gross_salary: number;
  deductions: number;
  currency: string;
}

interface CreateSalaryRecordResponse {
  salary_record: {
    id: string;
    employee: {
      first_name: string;
      last_name: string;
      employee_code: string;
    };
    gross_salary: number;
    deductions: number;
    net_salary: number;
    status: 'calculated';
  };
}
```

## Operations - Depreciation

### GET /api/assets
```typescript
interface AssetsRequest {
  organization_id: string;
  is_active?: boolean;
}

interface AssetsResponse {
  assets: Array<{
    id: string;
    asset_code: string;
    name: string;
    name_ka?: string;
    category?: string;
    purchase_cost: number;
    current_book_value: number;
    accumulated_depreciation: number;
    is_active: boolean;
  }>;
}
```

### POST /api/depreciation/calculate
```typescript
interface CalculateDepreciationRequest {
  organization_id: string;
  period_start: string;
  period_end: string;
  asset_ids?: string[]; // If not provided, calculate for all assets
}

interface CalculateDepreciationResponse {
  depreciation_schedules: Array<{
    asset_id: string;
    asset_name: string;
    depreciation_amount: number;
    accumulated_depreciation: number;
    book_value: number;
    status: 'scheduled';
  }>;
  total_depreciation: number;
}
```

## Reporting

### POST /api/reports/balance-sheet
```typescript
interface BalanceSheetRequest {
  organization_id: string;
  as_of_date: string;
  language: 'en' | 'ka';
}

interface BalanceSheetResponse {
  report: {
    organization_name: string;
    as_of_date: string;
    currency: string;
    assets: {
      current_assets: Array<{
        account_name: string;
        balance: number;
      }>;
      non_current_assets: Array<{
        account_name: string;
        balance: number;
      }>;
      total_assets: number;
    };
    liabilities: {
      current_liabilities: Array<{
        account_name: string;
        balance: number;
      }>;
      non_current_liabilities: Array<{
        account_name: string;
        balance: number;
      }>;
      total_liabilities: number;
    };
    equity: {
      equity_accounts: Array<{
        account_name: string;
        balance: number;
      }>;
      total_equity: number;
    };
  };
}
```

### POST /api/reports/income-statement
```typescript
interface IncomeStatementRequest {
  organization_id: string;
  period_start: string;
  period_end: string;
  language: 'en' | 'ka';
}

interface IncomeStatementResponse {
  report: {
    organization_name: string;
    period_start: string;
    period_end: string;
    currency: string;
    revenue: {
      revenue_accounts: Array<{
        account_name: string;
        amount: number;
      }>;
      total_revenue: number;
    };
    expenses: {
      expense_accounts: Array<{
        account_name: string;
        amount: number;
      }>;
      total_expenses: number;
    };
    net_income: number;
  };
}
```

## Translation Management

### GET /api/translations
```typescript
interface TranslationsRequest {
  organization_id: string;
  context?: string;
  missing_georgian?: boolean;
}

interface TranslationsResponse {
  translations: Array<{
    id: string;
    term_key: string;
    english_text: string;
    georgian_text?: string;
    context: string;
    is_system_term: boolean;
  }>;
}
```

### PUT /api/translations/:id
```typescript
interface UpdateTranslationRequest {
  georgian_text: string;
}

interface UpdateTranslationResponse {
  translation: {
    id: string;
    term_key: string;
    english_text: string;
    georgian_text: string;
  };
}
```

## AI Assistant

### POST /api/ai/context
```typescript
interface UpdateAIContextRequest {
  organization_id: string;
  module_name: string;
  context_data: Record<string, any>;
}

interface UpdateAIContextResponse {
  success: boolean;
  context: {
    module_name: string;
    context_data: Record<string, any>;
    last_updated: string;
  };
}
```

### POST /api/ai/chat
```typescript
interface ChatRequest {
  organization_id: string;
  module_name: string;
  message: string;
  context?: Record<string, any>;
}

interface ChatResponse {
  response: string;
  suggestions?: string[];
  context_updated: boolean;
}
```

## Error Responses

### Standard Error Format
```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  timestamp: string;
  request_id: string;
}
```

### Common Error Codes
- `VALIDATION_ERROR` - Request validation failed
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `NOT_FOUND` - Resource not found
- `DUPLICATE_RESOURCE` - Resource already exists
- `BUSINESS_RULE_VIOLATION` - Accounting business rule violated
- `BALANCE_MISMATCH` - Journal entry debits/credits don't balance
- `INTERNAL_ERROR` - Server error

## Response Headers

### Standard Headers
```
Content-Type: application/json
X-Request-ID: {uuid}
X-Rate-Limit-Remaining: {number}
X-Rate-Limit-Reset: {timestamp}
```

### Caching Headers
```
Cache-Control: no-cache, no-store (for financial data)
Cache-Control: public, max-age=3600 (for reference data)
ETag: {hash} (for conditional requests)
```