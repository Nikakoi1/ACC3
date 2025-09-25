# Full-Stack Accounting Application

**A comprehensive accounting system with modular multi-panel interface**

[![Next.js](https://img.shields.io/badge/Next.js-15.5.2-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.1.1-blue)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3.3-blue)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Latest-green)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4.17-blue)](https://tailwindcss.com/)

## Overview

This application is a comprehensive full-stack accounting system designed for businesses requiring professional financial management capabilities. It features a modern three-panel interface with bookkeeping operations, financial reporting, operations management, AI assistance, and multilingual support (Georgian/English).

### Key Features

- **📊 Double-Entry Bookkeeping**: Complete chart of accounts with hierarchical structure
- **💼 Multi-Tenancy**: Organization-based access control with role management
- **📈 Financial Reporting**: Balance sheet, income statement, trial balance generation
- **🏢 Operations Management**: Employee payroll, asset depreciation tracking
- **🤖 AI Assistant**: Context-aware financial insights and automated assistance
- **🌍 Multilingual Support**: English and Georgian language support
- **📱 Responsive Design**: Mobile-friendly interface with three-panel layout
- **🔒 Security**: Row-level security (RLS) with Supabase authentication
- **⚡ Real-time**: Live updates for journal entries and financial data
- **📤 Import/Export**: Excel and CSV import for chart of accounts

## Architecture

### Tech Stack

- **Frontend**: Next.js 15.5.2 with React 19.1.1
- **UI Framework**: Radix UI primitives with Tailwind CSS 3.4.17
- **Backend**: Supabase with PostgreSQL
- **Authentication**: Supabase Auth with JWT tokens
- **State Management**: TanStack React Query
- **Form Handling**: React Hook Form with Zod validation
- **Testing**: Jest, React Testing Library, Playwright
- **Development**: TypeScript 5.3.3 with strict mode

### System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                   │
├─────────────────┬─────────────────┬─────────────────────┤
│   Sidebar       │   Main Panel    │    AI Assistant     │
│   Navigation    │   Workspace     │    Panel            │
├─────────────────┼─────────────────┼─────────────────────┤
│ • Dashboard     │ • Forms         │ • Context Aware     │
│ • Bookkeeping   │ • Tables        │ • Conversations     │
│ • Operations    │ • Reports       │ • Financial Insights│
│ • Reporting     │ • Charts        │ • Help System       │
│ • Settings      │ • Data Entry    │ • Multi-language    │
└─────────────────┴─────────────────┴─────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│              API Layer (Next.js API Routes)             │
├─────────────────────────────────────────────────────────┤
│ • Authentication  • Organizations  • Journal Entries   │
│ • Accounts        • Employees      • Reports           │
│ • Assets          • Translations   • AI Integration    │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│              Database Layer (Supabase/PostgreSQL)       │
├─────────────────────────────────────────────────────────┤
│ • Row Level Security (RLS)                             │
│ • Real-time Subscriptions                              │
│ • Double-Entry Validation Triggers                     │
│ • Hierarchical Account Structure                       │
│ • Multi-tenant Organization Support                    │
└─────────────────────────────────────────────────────────┘
```

### Project Structure

```
├── app/                           # Next.js App Router
│   ├── (auth)/                   # Authentication pages
│   ├── (dashboard)/              # Dashboard module
│   ├── (bookkeeping)/            # Accounting operations
│   ├── (operations)/             # HR and asset management
│   ├── (reporting)/              # Financial reports
│   ├── (settings)/               # System configuration
│   ├── api/                      # API routes
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Home page
├── components/                    # React components
│   ├── ui/                       # Base UI components (Radix)
│   ├── forms/                    # Form components
│   ├── layout/                   # Layout components
│   ├── import/                   # File import components
│   └── ai/                       # AI assistant components
├── lib/                          # Shared utilities
│   ├── types/                    # TypeScript definitions
│   ├── services/                 # Business logic services
│   ├── hooks/                    # Custom React hooks
│   ├── utils/                    # Utility functions
│   ├── actions/                  # Server actions
│   └── supabase/                 # Database configuration
├── supabase/                     # Database schema
│   ├── migrations/               # SQL migrations
│   └── seed.sql                  # Sample data
├── tests/                        # Test suites
│   ├── unit/                     # Unit tests
│   ├── integration/              # Integration tests
│   ├── contract/                 # API contract tests
│   └── e2e/                      # End-to-end tests
└── specs/                        # Project specifications
```

## Getting Started

### Prerequisites

- **Node.js**: Version 18.0 or higher
- **npm**: Version 8.0 or higher
- **Git**: For version control
- **Supabase Account**: For database and authentication

### Installation

1. **Clone the repository**
   ```bash
   git clone [repository-url]
   cd Acc3
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   
   Create `.env.local` file in the root directory:
   ```env
   # Supabase Configuration
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   
   # Application Configuration
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   
   # AI Integration (Optional)
   OPENAI_API_KEY=your_openai_api_key
   ```

4. **Database Setup**
   
   Run the Supabase migrations:
   ```bash
   # Initialize Supabase locally (optional)
   npx supabase init
   
   # Or apply migrations to your Supabase project
   npx supabase db push
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Database Setup

The application uses Supabase with PostgreSQL and includes comprehensive migrations:

1. **Core Tables**: Users, organizations, accounts, journal entries
2. **Operations**: Employees, salary records, assets, depreciation
3. **Features**: Translations, reports, AI context, Figma templates
4. **Security**: Row-level security policies for multi-tenancy

**Migration Files** (in `supabase/migrations/`):
- `001_create_profiles.sql` - User profiles and authentication
- `002_create_organizations.sql` - Multi-tenant organization structure
- `003_create_user_organizations.sql` - User-organization relationships
- `004_create_accounts.sql` - Chart of accounts with hierarchy
- `005_create_journal_entries.sql` - Double-entry bookkeeping
- ... and more (15+ migrations total)

### Development Commands

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # TypeScript type checking

# Testing
npm run test         # Run all tests
npm run test:unit    # Unit tests only
npm run test:integration  # Integration tests
npm run test:e2e     # End-to-end tests with Playwright
npm run test:coverage    # Test coverage report

# Database
npm run db:reset     # Reset local database
npm run db:migrate   # Run migrations
npm run db:seed      # Seed with sample data
```

## Features Deep Dive

### 1. Chart of Accounts

- **Hierarchical Structure**: Supports unlimited account hierarchy levels
- **Account Types**: Assets, Liabilities, Equity, Revenue, Expenses
- **Multi-Currency**: Support for 10+ currencies with exchange rates
- **Import System**: Excel/CSV import with validation and error handling
- **Georgian Support**: Bilingual account names and descriptions

### 2. Double-Entry Bookkeeping

- **Balanced Entries**: Automatic validation ensuring debits equal credits
- **Journal Entries**: Create, edit, and post financial transactions
- **Line Items**: Multiple account lines per journal entry
- **Trial Balance**: Real-time balance calculations and validation
- **Audit Trail**: Complete transaction history and modifications

### 3. Financial Reporting

- **Balance Sheet**: Assets, liabilities, and equity with date ranges
- **Income Statement**: Revenue and expenses with period comparisons
- **Trial Balance**: Account balances with debit/credit totals
- **Custom Reports**: Configurable report templates
- **Export Options**: PDF, Excel, and CSV export formats

### 4. Operations Management

- **Employee Management**: Complete HR records with salary tracking
- **Payroll Processing**: Salary calculations and payment records
- **Asset Tracking**: Fixed asset registration and management
- **Depreciation**: Automated depreciation calculations and schedules
- **Compliance**: Accounting policy management and tracking

### 5. AI Assistant

- **Context Awareness**: Understands current page and user activity
- **Financial Insights**: Automated analysis and recommendations
- **Conversation History**: Persistent chat sessions with context
- **Multilingual**: Supports English and Georgian languages
- **Help System**: Contextual help and guidance

### 6. Multi-Language Support

- **Dynamic Translations**: Database-driven translation system
- **Language Switching**: Real-time language toggle
- **Locale Support**: Number, date, and currency formatting
- **Content Management**: Admin interface for translation management
- **Fallback System**: Graceful degradation for missing translations

## User Roles and Permissions

### Role Hierarchy

1. **Owner** (Full access)
   - Complete system administration
   - User management and role assignment
   - Organization settings and configuration
   - Financial data and reporting access

2. **Admin** (Administrative access)
   - User management within organization
   - Chart of accounts configuration
   - Journal entry creation and posting
   - Report generation and export

3. **Accountant** (Financial operations)
   - Journal entry creation and editing
   - Account management (limited)
   - Report generation
   - Data entry and validation

4. **Viewer** (Read-only access)
   - View financial reports
   - Access dashboard and analytics
   - Limited data visibility based on permissions

### Security Features

- **Row-Level Security (RLS)**: Database-level access control
- **JWT Authentication**: Secure token-based authentication
- **Session Management**: Automatic session handling and renewal
- **Audit Logging**: Complete activity tracking and monitoring
- **Data Validation**: Server-side validation for all operations

## API Reference

The application provides comprehensive REST API endpoints:

### Authentication
- `POST /api/auth/login` - User authentication
- `POST /api/auth/logout` - Session termination
- `GET /api/auth/user` - Current user information

### Organizations
- `GET /api/organizations` - List user organizations
- `POST /api/organizations` - Create new organization
- `PUT /api/organizations/[id]` - Update organization

### Chart of Accounts
- `GET /api/accounts` - List accounts with hierarchy
- `POST /api/accounts` - Create new account
- `PUT /api/accounts/[id]` - Update account

### Journal Entries
- `GET /api/journal-entries` - List journal entries
- `POST /api/journal-entries` - Create journal entry
- `POST /api/journal-entries/[id]/post` - Post entry

### Reports
- `POST /api/reports/balance-sheet` - Generate balance sheet
- `POST /api/reports/income-statement` - Generate P&L
- `GET /api/reports/trial-balance` - Generate trial balance

*Full API documentation available in `docs/api.md`*

## Testing

### Test Coverage

- **Unit Tests**: 128+ tests covering services, utilities, and validations
- **Integration Tests**: End-to-end user workflow testing
- **Contract Tests**: API endpoint validation and behavior
- **E2E Tests**: Full application workflow testing with Playwright

### Running Tests

```bash
# Run all tests
npm run test

# Run specific test suites
npm run test:unit           # Unit tests
npm run test:integration    # Integration tests
npm run test:contract       # API contract tests
npm run test:e2e           # End-to-end tests

# Coverage reporting
npm run test:coverage
```

### Test Structure

```
tests/
├── unit/
│   ├── services/          # Service layer tests
│   ├── utils/             # Utility function tests
│   ├── validations/       # Schema validation tests
│   └── hooks/             # React hooks tests
├── integration/
│   ├── auth_flow.test.ts         # Authentication workflows
│   ├── organization_setup.test.ts # Organization management
│   ├── accounts_hierarchy.test.ts # Chart of accounts
│   └── journal_entry_workflow.test.ts # Bookkeeping
├── contract/
│   ├── auth_endpoints.test.ts    # Auth API contracts
│   ├── accounts_endpoints.test.ts # Accounts API contracts
│   └── reports_endpoints.test.ts # Reports API contracts
└── e2e/
    ├── accounting-workflow.spec.ts # Complete workflows
    └── collaboration.spec.ts      # Multi-user scenarios
```

## Deployment

### Production Build

```bash
# Build for production
npm run build

# Start production server
npm run start
```

### Environment Configuration

**Production Environment Variables**:
```env
NEXT_PUBLIC_SUPABASE_URL=your_production_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_production_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_production_service_key
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Deployment Platforms

- **Vercel**: Recommended for Next.js applications
- **Netlify**: Alternative deployment platform
- **Docker**: Containerized deployment option
- **Self-hosted**: Traditional server deployment

### Database Migration

For production deployment:
1. Set up Supabase production project
2. Configure environment variables
3. Run database migrations
4. Set up Row-Level Security policies
5. Configure authentication providers

## Contributing

### Development Guidelines

1. **Code Style**: Follow TypeScript and React best practices
2. **Constitutional Compliance**: Include meta blocks in new files
3. **Testing**: Write tests for new features
4. **Documentation**: Update documentation for changes
5. **Security**: Follow security guidelines for financial data

### File Structure Conventions

```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend|backend|database]
 * @principles: [relevant principles]
 * @standards: [applicable standards]
 * @last-updated: YYYY-MM-DD
 */
```

### Commit Guidelines

- Use conventional commit messages
- Include issue numbers in commits
- Test changes before committing
- Update documentation as needed

## Support

### Documentation

- **API Documentation**: [docs/api.md](./docs/api.md)
- **Database Schema**: [supabase/migrations/](./supabase/migrations/)
- **Component Documentation**: [components/](./components/)
- **Testing Guide**: [tests/README.md](./tests/README.md)

### Getting Help

- **Issues**: Use GitHub issues for bug reports
- **Discussions**: Use GitHub discussions for questions
- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md)

## License

[Your License] - See [LICENSE](./LICENSE) file for details.

## Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- UI components by [Radix UI](https://www.radix-ui.com/)
- Styling with [Tailwind CSS](https://tailwindcss.com/)
- Database and auth by [Supabase](https://supabase.com/)
- Icons by [Lucide React](https://lucide.dev/)

---

**Version**: 1.0.0  
**Last Updated**: September 22, 2025  
**Maintainer**: Development Team