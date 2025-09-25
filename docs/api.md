# API Documentation

**Full-Stack Accounting Application REST API**

Version: 1.0.0  
Base URL: `https://your-domain.com/api`  
Authentication: Bearer Token (JWT)

## Overview

This document provides comprehensive documentation for all API endpoints in the Full-Stack Accounting Application. All endpoints require authentication unless specified otherwise. The API follows REST conventions and returns JSON responses.

## Authentication

### Authentication Header
All protected endpoints require an Authorization header:
```
Authorization: Bearer <jwt_token>
```

### Getting Access Token
Obtain access token through the login endpoint or Supabase authentication.

---

## Authentication Endpoints

### Login User

**POST** `/api/auth/login`

Authenticate user with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "profile": {
      "full_name": "John Doe",
      "role": "admin"
    }
  },
  "session": {
    "access_token": "jwt_token",
    "expires_at": "2025-01-01T00:00:00Z"
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "error": "Invalid credentials"
}
```

### Logout User

**POST** `/api/auth/logout`

Terminate user session and invalidate token.

**Response (200):**
```json
{
  "success": true,
  "message": "Successfully logged out"
}
```

---

## Organization Endpoints

### Get User Organizations

**GET** `/api/organizations`

Retrieve all organizations the authenticated user has access to.

**Query Parameters:**
- `include_inactive` (boolean, optional): Include inactive organizations

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "org-uuid",
      "name": "Acme Corporation",
      "name_ka": "აკმე კორპორაცია",
      "business_type": "llc",
      "default_currency": "GEL",
      "language_preference": "en",
      "user_role": "admin",
      "is_primary": true,
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "total": 1
}
```

### Create Organization

**POST** `/api/organizations`

Create a new organization.

**Request Body:**
```json
{
  "name": "New Company Ltd",
  "name_ka": "ახალი კომპანია შპს",
  "business_type": "llc",
  "tax_number": "123456789",
  "registration_number": "REG123456",
  "address": "123 Business St, Tbilisi",
  "phone": "+995551234567",
  "email": "contact@newcompany.ge",
  "default_currency": "GEL",
  "language_preference": "ka"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "new-org-uuid",
    "name": "New Company Ltd",
    "business_type": "llc",
    "default_currency": "GEL",
    "created_at": "2025-01-01T00:00:00Z"
  }
}
```

---

## Chart of Accounts Endpoints

### Get Accounts

**GET** `/api/accounts`

Retrieve chart of accounts with hierarchical structure.

**Query Parameters:**
- `organization_id` (string, required): Organization identifier
- `account_type` (string, optional): Filter by account type (asset, liability, equity, revenue, expense)
- `include_inactive` (boolean, optional): Include inactive accounts
- `include_balances` (boolean, optional): Include current account balances
- `parent_id` (string, optional): Filter by parent account
- `search` (string, optional): Search in account code or name

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "account-uuid",
      "code": "1000",
      "name": "Cash and Cash Equivalents",
      "name_ka": "ნაღდი ფული და ნაღდი ფულის ეკვივალენტები",
      "account_type": "asset",
      "normal_balance": "debit",
      "parent_id": null,
      "currency": "GEL",
      "is_active": true,
      "current_balance": 15000.00,
      "children": [
        {
          "id": "child-account-uuid",
          "code": "1001",
          "name": "Petty Cash",
          "account_type": "asset",
          "current_balance": 500.00
        }
      ],
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "total": 25,
  "hierarchy_depth": 3
}
```

### Create Account

**POST** `/api/accounts`

Create a new account in the chart of accounts.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "code": "1500",
  "name": "Inventory",
  "name_ka": "მარაგები",
  "account_type": "asset",
  "parent_id": "parent-account-uuid",
  "currency": "GEL",
  "description": "Current inventory assets",
  "normal_balance": "debit",
  "balance_sheet_category": "current_assets",
  "tax_category": "standard",
  "is_active": true
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "new-account-uuid",
    "code": "1500",
    "name": "Inventory",
    "account_type": "asset",
    "organization_id": "org-uuid",
    "created_at": "2025-01-01T00:00:00Z"
  }
}
```

### Update Account

**PUT** `/api/accounts/[id]`

Update an existing account.

**Request Body:**
```json
{
  "name": "Updated Account Name",
  "name_ka": "განახლებული ანგარიშის სახელი",
  "description": "Updated description",
  "is_active": false
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "account-uuid",
    "name": "Updated Account Name",
    "updated_at": "2025-01-01T12:00:00Z"
  }
}
```

---

## Journal Entry Endpoints

### Get Journal Entries

**GET** `/api/journal-entries`

Retrieve journal entries with filtering and pagination.

**Query Parameters:**
- `organization_id` (string, required): Organization identifier
- `status` (string, optional): Filter by status (draft, posted, cancelled)
- `from_date` (string, optional): Start date (ISO format)
- `to_date` (string, optional): End date (ISO format)
- `account_id` (string, optional): Filter by account
- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Results per page (default: 50)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "entry-uuid",
      "reference_number": "JE-2025-001",
      "description": "Monthly rent payment",
      "entry_date": "2025-01-01",
      "status": "posted",
      "total_amount": 2000.00,
      "currency": "GEL",
      "lines": [
        {
          "id": "line-uuid",
          "account_id": "rent-expense-uuid",
          "account_code": "5100",
          "account_name": "Rent Expense",
          "debit_amount": 2000.00,
          "credit_amount": 0.00,
          "description": "Office rent for January"
        },
        {
          "id": "line-uuid-2",
          "account_id": "cash-uuid",
          "account_code": "1000",
          "account_name": "Cash",
          "debit_amount": 0.00,
          "credit_amount": 2000.00,
          "description": "Payment for office rent"
        }
      ],
      "created_by": "user-uuid",
      "created_at": "2025-01-01T00:00:00Z",
      "posted_at": "2025-01-01T01:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 125,
    "pages": 3
  }
}
```

### Create Journal Entry

**POST** `/api/journal-entries`

Create a new journal entry with multiple line items.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "description": "Sales revenue recognition",
  "entry_date": "2025-01-01",
  "reference_number": "JE-2025-002",
  "lines": [
    {
      "account_id": "cash-uuid",
      "debit_amount": 5000.00,
      "credit_amount": 0.00,
      "description": "Cash received from customer"
    },
    {
      "account_id": "revenue-uuid",
      "debit_amount": 0.00,
      "credit_amount": 5000.00,
      "description": "Service revenue earned"
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "new-entry-uuid",
    "reference_number": "JE-2025-002",
    "status": "draft",
    "total_amount": 5000.00,
    "is_balanced": true,
    "created_at": "2025-01-01T00:00:00Z"
  }
}
```

### Post Journal Entry

**POST** `/api/journal-entries/[id]/post`

Post a draft journal entry to the ledger.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "entry-uuid",
    "status": "posted",
    "posted_at": "2025-01-01T12:00:00Z",
    "posted_by": "user-uuid"
  }
}
```

---

## Employee Management Endpoints

### Get Employees

**GET** `/api/employees`

Retrieve employee list with salary information.

**Query Parameters:**
- `organization_id` (string, required): Organization identifier
- `department` (string, optional): Filter by department
- `is_active` (boolean, optional): Filter by employment status
- `include_salary` (boolean, optional): Include current salary information

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "employee-uuid",
      "employee_id": "EMP001",
      "full_name": "John Smith",
      "email": "john.smith@company.com",
      "phone": "+995551234567",
      "department": "Accounting",
      "position": "Senior Accountant",
      "hire_date": "2024-01-15",
      "is_active": true,
      "current_salary": {
        "amount": 3000.00,
        "currency": "GEL",
        "frequency": "monthly",
        "effective_date": "2024-01-15"
      },
      "created_at": "2024-01-15T00:00:00Z"
    }
  ],
  "total": 15
}
```

### Create Salary Record

**POST** `/api/employees/[id]/salary-records`

Create a new salary record for an employee.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "salary_amount": 3500.00,
  "currency": "GEL",
  "frequency": "monthly",
  "effective_date": "2025-01-01",
  "bonus_amount": 500.00,
  "deductions": 200.00,
  "notes": "Annual salary increase"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "salary-record-uuid",
    "employee_id": "employee-uuid",
    "salary_amount": 3500.00,
    "net_amount": 3800.00,
    "effective_date": "2025-01-01",
    "created_at": "2025-01-01T00:00:00Z"
  }
}
```

---

## Asset Management Endpoints

### Get Assets

**GET** `/api/assets`

Retrieve fixed assets with depreciation information.

**Query Parameters:**
- `organization_id` (string, required): Organization identifier
- `asset_category` (string, optional): Filter by category
- `status` (string, optional): Filter by status (active, disposed, sold)
- `include_depreciation` (boolean, optional): Include depreciation schedules

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "asset-uuid",
      "asset_number": "ASSET-001",
      "name": "Office Computer",
      "category": "equipment",
      "acquisition_date": "2024-01-15",
      "acquisition_cost": 2000.00,
      "currency": "GEL",
      "useful_life_years": 5,
      "depreciation_method": "straight_line",
      "salvage_value": 200.00,
      "current_book_value": 1720.00,
      "accumulated_depreciation": 280.00,
      "status": "active",
      "location": "Main Office",
      "created_at": "2024-01-15T00:00:00Z"
    }
  ],
  "total": 8
}
```

### Calculate Depreciation

**POST** `/api/assets/[id]/depreciation`

Calculate and record depreciation for an asset.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "calculation_date": "2025-01-31",
  "force_calculation": false
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "asset_id": "asset-uuid",
    "period_depreciation": 33.33,
    "accumulated_depreciation": 313.33,
    "remaining_book_value": 1686.67,
    "journal_entry_id": "depreciation-entry-uuid",
    "calculation_date": "2025-01-31"
  }
}
```

---

## Financial Reports Endpoints

### Generate Balance Sheet

**POST** `/api/reports/balance-sheet`

Generate a balance sheet report.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "as_of_date": "2025-01-31",
  "include_comparative": true,
  "comparative_date": "2024-01-31",
  "currency": "GEL",
  "format": "standard"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "report_type": "balance_sheet",
    "organization_name": "Acme Corporation",
    "as_of_date": "2025-01-31",
    "currency": "GEL",
    "assets": {
      "current_assets": {
        "cash": 15000.00,
        "accounts_receivable": 8500.00,
        "inventory": 12000.00,
        "total": 35500.00
      },
      "fixed_assets": {
        "equipment": 15000.00,
        "accumulated_depreciation": -3000.00,
        "total": 12000.00
      },
      "total_assets": 47500.00
    },
    "liabilities": {
      "current_liabilities": {
        "accounts_payable": 5000.00,
        "accrued_expenses": 2000.00,
        "total": 7000.00
      },
      "total_liabilities": 7000.00
    },
    "equity": {
      "retained_earnings": 35000.00,
      "current_earnings": 5500.00,
      "total_equity": 40500.00
    },
    "total_liabilities_equity": 47500.00,
    "is_balanced": true,
    "generated_at": "2025-01-31T12:00:00Z"
  }
}
```

### Generate Income Statement

**POST** `/api/reports/income-statement`

Generate an income statement (profit & loss) report.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "from_date": "2025-01-01",
  "to_date": "2025-01-31",
  "include_comparative": true,
  "comparative_from_date": "2024-01-01",
  "comparative_to_date": "2024-01-31",
  "currency": "GEL"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "report_type": "income_statement",
    "organization_name": "Acme Corporation",
    "period": "January 1 - January 31, 2025",
    "currency": "GEL",
    "revenue": {
      "service_revenue": 25000.00,
      "product_sales": 15000.00,
      "total_revenue": 40000.00
    },
    "expenses": {
      "cost_of_goods_sold": 8000.00,
      "operating_expenses": {
        "salaries": 15000.00,
        "rent": 2000.00,
        "utilities": 500.00,
        "total": 17500.00
      },
      "total_expenses": 25500.00
    },
    "gross_profit": 32000.00,
    "operating_income": 14500.00,
    "net_income": 14500.00,
    "generated_at": "2025-01-31T12:00:00Z"
  }
}
```

---

## Translation Management Endpoints

### Get Translations

**GET** `/api/translations`

Retrieve translation terms for the application.

**Query Parameters:**
- `organization_id` (string, optional): Organization-specific translations
- `context` (string, optional): Filter by context (ui, reports, accounts)
- `language` (string, optional): Filter by language (en, ka)
- `search` (string, optional): Search in term keys or text

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "translation-uuid",
      "term_key": "dashboard.total_revenue",
      "context": "ui",
      "english_text": "Total Revenue",
      "georgian_text": "საერთო შემოსავალი",
      "organization_id": null,
      "is_active": true,
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "total": 250
}
```

### Update Translation

**PUT** `/api/translations/[id]`

Update a translation term.

**Request Body:**
```json
{
  "english_text": "Updated English Text",
  "georgian_text": "განახლებული ქართული ტექსტი",
  "context": "ui"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "translation-uuid",
    "term_key": "dashboard.total_revenue",
    "english_text": "Updated English Text",
    "georgian_text": "განახლებული ქართული ტექსტი",
    "updated_at": "2025-01-01T12:00:00Z"
  }
}
```

---

## AI Integration Endpoints

### Analyze Financial Data

**POST** `/api/ai/analyze`

Request AI analysis of financial data and insights.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "analysis_type": "financial_health",
  "period": {
    "from_date": "2025-01-01",
    "to_date": "2025-01-31"
  },
  "include_recommendations": true,
  "language": "en"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "analysis_id": "analysis-uuid",
    "analysis_type": "financial_health",
    "insights": [
      {
        "category": "liquidity",
        "score": 85,
        "description": "Strong cash position with healthy current ratio",
        "recommendation": "Consider investing excess cash in short-term instruments"
      },
      {
        "category": "profitability",
        "score": 78,
        "description": "Consistent profit margins with room for improvement",
        "recommendation": "Review expense categories for optimization opportunities"
      }
    ],
    "overall_score": 82,
    "generated_at": "2025-01-31T12:00:00Z"
  }
}
```

### AI Chat

**POST** `/api/ai/chat`

Send a message to the AI assistant and receive contextual response.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "message": "What was our profit margin last month?",
  "context": {
    "current_page": "dashboard",
    "user_role": "admin",
    "language": "en"
  },
  "conversation_id": "conv-uuid"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "response": "Based on your January 2025 income statement, your profit margin was 36.25% (net income of $14,500 on revenue of $40,000). This represents a 5% improvement from December 2024.",
    "conversation_id": "conv-uuid",
    "context_used": ["income_statement", "comparative_data"],
    "follow_up_questions": [
      "Would you like to see a breakdown by revenue stream?",
      "How does this compare to industry benchmarks?",
      "What factors contributed to the margin improvement?"
    ],
    "timestamp": "2025-01-31T12:00:00Z"
  }
}
```

---

## Error Handling

### Error Response Format

All API endpoints return errors in a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ]
  },
  "timestamp": "2025-01-01T12:00:00Z"
}
```

### Common Error Codes

- **400 Bad Request**: Invalid request data or parameters
- **401 Unauthorized**: Missing or invalid authentication token
- **403 Forbidden**: User lacks required permissions
- **404 Not Found**: Requested resource does not exist
- **409 Conflict**: Resource conflict (e.g., duplicate account code)
- **422 Unprocessable Entity**: Validation errors
- **500 Internal Server Error**: Server-side error

### Validation Errors

Validation errors include field-specific details:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "debit_amount",
        "message": "Must be a positive number"
      },
      {
        "field": "account_id",
        "message": "Account does not exist"
      }
    ]
  }
}
```

---

## Rate Limiting

- **Authenticated requests**: 1000 requests per hour per user
- **Report generation**: 50 requests per hour per organization
- **AI endpoints**: 100 requests per hour per user

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1704067200
```

---

## Webhooks

### Available Events

- `journal_entry.posted` - Journal entry was posted
- `organization.created` - New organization created
- `user.joined` - User joined organization
- `report.generated` - Financial report generated

### Webhook Payload Format

```json
{
  "event": "journal_entry.posted",
  "data": {
    "id": "entry-uuid",
    "organization_id": "org-uuid",
    "reference_number": "JE-2025-001",
    "total_amount": 5000.00
  },
  "timestamp": "2025-01-01T12:00:00Z"
}
```

---

## SDKs and Libraries

### Official SDKs

- **JavaScript/TypeScript**: `@accounting-app/sdk`
- **Python**: `accounting-app-python`

### Third-party Integrations

- **Supabase Client**: For direct database access
- **React Query**: For efficient data fetching
- **Zod**: For request/response validation

---

## Changelog

### Version 1.0.0 (2025-01-01)
- Initial API release
- Complete CRUD operations for all entities
- Financial reporting endpoints
- AI integration capabilities
- Multi-language support

---

## Support

For API support and questions:
- **Documentation**: This document and inline code comments
- **Issues**: GitHub Issues for bug reports
- **Contact**: [Your support email]

**Last Updated**: September 22, 2025  
**API Version**: 1.0.0

---

## Trial Balance & General Ledger Endpoints

### Get Period-Based Trial Balance

**POST** `/api/trial-balance`

Returns opening, period, and closing balances for all accounts in an organization for a date range.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "date_from": "2025-01-01",
  "date_to": "2025-01-31"
}
```


**Response (200):**
```json
{
  "accounts": [
    {
      "id": "account-uuid",
      "code": "1000",
      "name": "Cash",
      "account_type": "asset",
      "parent_id": null,
      "opening_balance": 1000.00,
      "period_debits": 500.00,
      "period_credits": 200.00,
      "closing_balance": 1300.00
    }
  ]
}
```

**Note:**
The frontend splits opening and closing balances into debit and credit columns for display:

- **Starting Debit**: `opening_balance` if positive and account is asset/expense, else 0
- **Starting Credit**: `-opening_balance` if negative and account is liability/equity/revenue, else 0
- **Debit Turnover**: `period_debits`
- **Credit Turnover**: `period_credits`
- **Ending Debit**: `closing_balance` if positive and account is asset/expense, else 0
- **Ending Credit**: `-closing_balance` if negative and account is liability/equity/revenue, else 0

This ensures the trial balance table matches professional accounting standards for debit/credit split by account type.

### Get General Ledger Drill-Down

**POST** `/api/general-ledger`

Returns all posted transactions for an account in a period, with running balance.

**Request Body:**
```json
{
  "organization_id": "org-uuid",
  "account_id": "account-uuid",
  "date_from": "2025-01-01",
  "date_to": "2025-01-31"
}
```

**Response (200):**
```json
{
  "transactions": [
    {
      "journal_entry_id": "je-uuid",
      "entry_date": "2025-01-01",
      "description": "Invoice Payment",
      "debit": 1000.00,
      "credit": 0.00,
      "balance": 1000.00
    }
  ]
}
```