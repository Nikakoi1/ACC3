# Quickstart Guide: Full-Stack Accounting Application

**Date**: September 21, 2025  
**Context**: Developer quickstart for accounting application setup and testing

## Prerequisites

### Required Software
- Node.js 18+ with npm/yarn
- PostgreSQL 14+ (or Supabase account)
- Git
- VS Code (recommended)

### Development Tools
```bash
npm install -g @supabase/cli
npm install -g vercel
npm install -g typescript
```

## Initial Setup

### 1. Clone and Install Dependencies
```bash
git clone <repository-url>
cd accounting-app
npm install
```

### 2. Environment Configuration
Create `.env.local` file:
```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_nextauth_secret

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

### 3. Database Setup
```bash
# Initialize Supabase locally (optional)
supabase init

# Link to remote project
supabase link --project-ref your-project-ref

# Apply migrations
supabase db push

# Seed initial data
npm run db:seed
```

### 4. Start Development Server
```bash
npm run dev
```

Application will be available at `http://localhost:3000`

## Project Structure Overview

```
accounting-app/
├── app/                     # Next.js 15 app directory
│   ├── (dashboard)/         # Dashboard module
│   ├── (bookkeeping)/       # Bookkeeping module  
│   ├── (operations)/        # Operations module
│   ├── (reporting)/         # Reporting module
│   ├── (settings)/          # Settings module
│   ├── api/                 # API routes
│   ├── globals.css          # Global styles
│   └── layout.tsx           # Root layout
├── components/              # React components
│   ├── ui/                  # Base UI components
│   ├── forms/               # Form components
│   ├── tables/              # Data tables
│   └── layout/              # Layout components
├── lib/                     # Utilities and configurations
│   ├── supabase/            # Supabase client
│   ├── utils/               # Helper functions
│   ├── hooks/               # Custom hooks
│   └── types/               # TypeScript types
├── supabase/                # Database configuration
│   ├── migrations/          # SQL migrations
│   └── seed.sql             # Initial data
└── tests/                   # Test files
    ├── e2e/                 # End-to-end tests
    ├── integration/         # Integration tests
    └── unit/                # Unit tests
```

## Core Features Testing

### 1. User Authentication
```bash
# Test user registration and login
npm run test:auth

# Manual testing steps:
# 1. Visit http://localhost:3000/auth/login
# 2. Create new account
# 3. Verify email confirmation
# 4. Login with credentials
# 5. Check dashboard access
```

### 2. Organization Setup
```typescript
// Test organization creation
describe('Organization Management', () => {
  it('should create new organization', async () => {
    const org = await createOrganization({
      name: 'Test Company Ltd',
      functional_currency: 'USD',
      reporting_period_start: '2025-01-01',
      reporting_period_end: '2025-12-31'
    });
    expect(org.id).toBeDefined();
  });
});
```

### 3. Chart of Accounts
```typescript
// Test account hierarchy creation
describe('Chart of Accounts', () => {
  it('should create hierarchical account structure', async () => {
    // Create parent account
    const assets = await createAccount({
      code: '1000',
      name: 'Assets',
      account_type: 'asset'
    });

    // Create child account
    const currentAssets = await createAccount({
      code: '1100',
      name: 'Current Assets',
      account_type: 'asset',
      parent_id: assets.id
    });

    expect(currentAssets.parent_id).toBe(assets.id);
  });
});
```

### 4. Journal Entries
```typescript
// Test double-entry bookkeeping
describe('Journal Entries', () => {
  it('should maintain double-entry balance', async () => {
    const entry = await createJournalEntry({
      description: 'Test transaction',
      entry_date: '2025-09-21',
      lines: [
        { account_id: cash_account.id, debit_amount: 1000, credit_amount: 0 },
        { account_id: revenue_account.id, debit_amount: 0, credit_amount: 1000 }
      ]
    });

    // Verify balance
    const totalDebits = entry.lines.reduce((sum, line) => sum + line.debit_amount, 0);
    const totalCredits = entry.lines.reduce((sum, line) => sum + line.credit_amount, 0);
    expect(totalDebits).toBe(totalCredits);
  });
});
```

### 5. Multi-language Support
```typescript
// Test translation functionality
describe('Translations', () => {
  it('should store and retrieve translations', async () => {
    await createTranslation({
      term_key: 'chart_of_accounts',
      english_text: 'Chart of Accounts',
      georgian_text: 'ანგარიშების გეგმა'
    });

    const translation = await getTranslation('chart_of_accounts', 'ka');
    expect(translation).toBe('ანგარიშების გეგმა');
  });
});
```

## Development Workflow

### 1. Feature Development
```bash
# Create feature branch
git checkout -b feature/new-feature

# Run tests during development
npm run test:watch

# Check code quality
npm run lint
npm run type-check

# Run e2e tests
npm run test:e2e
```

### 2. Database Changes
```bash
# Create new migration
supabase migration new migration_name

# Apply migration
supabase db push

# Reset database (if needed)
supabase db reset
```

### 3. Component Development
```bash
# Generate new component with Storybook
npm run generate:component ComponentName

# Run Storybook for component development
npm run storybook

# Test components
npm run test:components
```

## Testing Commands

### Unit Tests
```bash
npm run test                 # Run all tests
npm run test:watch          # Run tests in watch mode
npm run test:coverage       # Run tests with coverage report
```

### Integration Tests
```bash
npm run test:integration    # Run integration tests
npm run test:db            # Test database operations
npm run test:api           # Test API endpoints
```

### End-to-End Tests
```bash
npm run test:e2e           # Run E2E tests
npm run test:e2e:headed    # Run E2E tests with browser
npm run test:e2e:debug     # Debug E2E tests
```

## User Story Validation

### Story 1: Dashboard Navigation
**Test Steps:**
1. Login as accountant user
2. Verify dashboard displays KPIs and charts
3. Expand "Bookkeeping" accordion menu
4. Click "Chart of Accounts"
5. Verify Chart of Accounts page loads
6. Check AI assistant panel updates context

**Expected Result:** Seamless navigation with contextual AI assistance

### Story 2: Journal Entry Creation
**Test Steps:**
1. Navigate to Bookkeeping > Journal Entries
2. Click "New Entry"
3. Fill in description and date
4. Add debit line: Cash $1,000
5. Add credit line: Revenue $1,000
6. Save entry
7. Verify entry appears in session toggle panel

**Expected Result:** Balanced journal entry created and visible in session panel

### Story 3: Language Switching
**Test Steps:**
1. Set interface to English
2. Navigate to Chart of Accounts
3. Add new account with English name
4. Switch language to Georgian
5. Verify interface elements display in Georgian
6. Edit account to add Georgian translation

**Expected Result:** Seamless language switching with translation management

### Story 4: Financial Reporting
**Test Steps:**
1. Navigate to Reporting module
2. Select "Balance Sheet" report
3. Set reporting period from top bar
4. Generate report
5. Access "Accounting Policies" from reporting module
6. Verify report respects selected period

**Expected Result:** Accurate financial reports with proper period filtering

## Performance Benchmarks

### Frontend Performance
- Page load time: < 500ms
- Component render time: < 100ms
- Language switching: < 200ms

### Backend Performance
- API response time: < 200ms
- Database queries: < 100ms
- Report generation: < 2s

### Database Performance
- Account hierarchy queries: < 50ms
- Journal entry validation: < 30ms
- Balance calculations: < 100ms

## Troubleshooting

### Common Issues

**Supabase Connection Failed**
```bash
# Check environment variables
echo $NEXT_PUBLIC_SUPABASE_URL
echo $NEXT_PUBLIC_SUPABASE_ANON_KEY

# Test connection
supabase status
```

**Migration Errors**
```bash
# Check migration status
supabase db diff

# Reset and reapply
supabase db reset
supabase db push
```

**Type Errors**
```bash
# Regenerate Supabase types
npm run db:types

# Check TypeScript config
npx tsc --noEmit
```

**Test Failures**
```bash
# Clear test cache
npm run test:clear-cache

# Run tests with verbose output
npm run test -- --verbose
```

## Deployment

### Development Deployment
```bash
# Deploy to Vercel
vercel --prod

# Apply database migrations
supabase db push --linked
```

### Production Checklist
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] Performance tests passed
- [ ] Security scan completed
- [ ] User acceptance testing done
- [ ] Backup procedures verified

## Next Steps

1. **Complete Core Features**: Implement all bookkeeping, operations, and reporting modules
2. **AI Integration**: Integrate AI assistant with contextual responses
3. **Advanced Reporting**: Add custom report builders and analytics
4. **Mobile Optimization**: Ensure responsive design across devices
5. **Performance Optimization**: Implement caching and query optimization

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Radix UI Documentation](https://www.radix-ui.com/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [TypeScript Documentation](https://www.typescriptlang.org/docs)