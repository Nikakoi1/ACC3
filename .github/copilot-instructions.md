# GitHub Copilot Instructions: Full-Stack Accounting Application

## Project Overview
Full-stack accounting application with modular multi-panel interface featuring bookkeeping, operations, reporting, AI assistance, and multilingual support (Georgian/English).

## Tech Stack
- **Frontend**: Next.js 15.5.2, React 19.1.1, TypeScript 5.3.3
- **UI Components**: Radix UI, Tailwind CSS 3.4.17, Lucide React
- **Backend**: Supabase with PostgreSQL, Row Level Security (RLS)
- **Authentication**: Supabase Auth with JWT tokens
- **Testing**: Jest, React Testing Library, Playwright

## Architecture Patterns
- Three-panel layout: Main menu (right), workspace (center), AI assistant (left)
- Modular structure with route groups: dashboard, bookkeeping, operations, reporting, settings
- Component-based architecture with Radix UI primitives
- Hierarchical Chart of Accounts with PostgreSQL recursive queries
- Real-time collaboration via Supabase subscriptions

## Constitutional Requirements

Every code file MUST include this meta block:
```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend|backend|database]
 * @principles: [relevant principles from constitution]
 * @standards: [applicable standards]
 * @last-updated: YYYY-MM-DD
 */
```

### Core Principles
- **Clarity Over Complexity**: Readable code takes precedence over optimization
- **Double-Entry Integrity**: All transactions must maintain accounting balance
- **Data Reliability**: Precise calculations to 2 decimal places, full audit trail
- **Security & Access Control**: Authenticated operations, strict permissions

### Standards by Context
- **Accounting**: 90% test coverage, double-entry validation, audit trails
- **Frontend**: WCAG AA accessibility, <500ms response time, component documentation
- **Backend**: <200ms API response time, comprehensive error handling, type safety
- **Database**: Query optimization, RLS policies, migration version control

## Key Entity Relationships
- Organizations → Users (many-to-many via user_organizations)
- Organizations → Accounts (one-to-many, hierarchical with parent_id)
- Journal Entries → Lines (one-to-many, must balance debits/credits)
- Employees → Salary Records (one-to-many)
- Assets → Depreciation Schedules (one-to-many)

## Database Patterns
```sql
-- Chart of Accounts hierarchy
WITH RECURSIVE account_tree AS (
  SELECT id, name, parent_id, 0 as level
  FROM accounts WHERE parent_id IS NULL
  UNION ALL
  SELECT a.id, a.name, a.parent_id, level + 1
  FROM accounts a
  JOIN account_tree at ON a.parent_id = at.id
)
SELECT * FROM account_tree;

-- Balance validation trigger
CREATE OR REPLACE FUNCTION validate_journal_entry_balance()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT SUM(debit_amount) - SUM(credit_amount) 
      FROM journal_entry_lines 
      WHERE journal_entry_id = NEW.journal_entry_id) != 0 THEN
    RAISE EXCEPTION 'Journal entry debits must equal credits';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

## Component Patterns
```typescript
// Compound component pattern with Radix UI
const AccountSelector = {
  Root: ({ children, ...props }) => (
    <Select.Root {...props}>{children}</Select.Root>
  ),
  Trigger: ({ children, ...props }) => (
    <Select.Trigger className="..." {...props}>
      {children}
    </Select.Trigger>
  ),
  Content: ({ children, ...props }) => (
    <Select.Content {...props}>{children}</Select.Content>
  ),
  Item: ({ children, value, ...props }) => (
    <Select.Item value={value} {...props}>
      {children}
    </Select.Item>
  )
};
```

## API Patterns
```typescript
// Server Action pattern for mutations
export async function createJournalEntry(
  formData: FormData
): Promise<{ success: boolean; error?: string; data?: JournalEntry }> {
  try {
    const validated = createJournalEntrySchema.parse(formData);
    const { data, error } = await supabase
      .from('journal_entries')
      .insert(validated)
      .select()
      .single();
    
    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// React Query pattern for data fetching
export function useAccounts(organizationId: string) {
  return useQuery({
    queryKey: ['accounts', organizationId],
    queryFn: () => fetchAccounts(organizationId),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

## Translation System
```typescript
// Translation hook
export function useTranslation(organizationId: string) {
  const { data: translations } = useQuery({
    queryKey: ['translations', organizationId],
    queryFn: () => fetchTranslations(organizationId),
  });

  const t = useCallback((key: string, context?: string) => {
    const translation = translations?.find(
      t => t.term_key === key && t.context === context
    );
    return currentLanguage === 'ka' 
      ? translation?.georgian_text || translation?.english_text || key
      : translation?.english_text || key;
  }, [translations, currentLanguage]);

  return { t };
}
```

## Form Validation
```typescript
// Zod schemas for type-safe validation
export const createAccountSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(255),
  name_ka: z.string().max(255).optional(),
  account_type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']),
  parent_id: z.string().uuid().optional(),
  organization_id: z.string().uuid(),
});

// React Hook Form with Zod resolver
export function useAccountForm() {
  return useForm<CreateAccountInput>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      code: '',
      name: '',
      account_type: 'asset',
    },
  });
}
```

## Security Patterns
```sql
-- Row Level Security policy
CREATE POLICY accounts_organization_policy ON accounts
  USING (organization_id IN (
    SELECT organization_id FROM user_organizations 
    WHERE user_id = auth.uid()
  ));

-- Role-based access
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

## Performance Optimizations
- Use React Server Components for initial data loading
- Implement proper database indexing on foreign keys and query columns
- Use Supabase Edge Functions for heavy computational tasks
- Implement client-side caching with React Query
- Optimize bundle size with dynamic imports for modules

## Testing Patterns
```typescript
// Component testing
test('AccountForm validates required fields', async () => {
  render(<AccountForm onSubmit={jest.fn()} />);
  
  await user.click(screen.getByRole('button', { name: /save/i }));
  
  expect(screen.getByText(/code is required/i)).toBeInTheDocument();
  expect(screen.getByText(/name is required/i)).toBeInTheDocument();
});

// Integration testing
test('creates journal entry with balanced lines', async () => {
  const entry = await createJournalEntry({
    description: 'Test entry',
    lines: [
      { account_id: 'cash', debit_amount: 1000, credit_amount: 0 },
      { account_id: 'revenue', debit_amount: 0, credit_amount: 1000 }
    ]
  });
  
  expect(entry.total_amount).toBe(1000);
  expect(entry.status).toBe('draft');
});
```

## File Organization
```
app/
├── (dashboard)/page.tsx        # Dashboard with KPIs
├── (bookkeeping)/
│   ├── accounts/page.tsx       # Chart of Accounts
│   ├── journal-entries/page.tsx # Journal Entries
│   └── trial-balance/page.tsx  # Trial Balance
├── (operations)/
│   ├── salaries/page.tsx       # Salary Management
│   └── depreciation/page.tsx   # Asset Depreciation
├── (reporting)/
│   ├── balance-sheet/page.tsx  # Balance Sheet
│   ├── income-statement/page.tsx # P&L Statement
│   └── policies/page.tsx       # Accounting Policies
└── (settings)/
    ├── users/page.tsx          # User Management
    ├── periods/page.tsx        # Reporting Periods
    └── currencies/page.tsx     # Currency Settings
```

## Recent Changes
1. **2025-09-21**: Initial project setup with Next.js 15 and Supabase
2. **2025-09-21**: Implemented hierarchical Chart of Accounts data model
3. **2025-09-21**: Added double-entry validation and RLS security policies

## Dependencies to Prioritize
- @supabase/supabase-js: Database client
- @radix-ui/react-*: UI component primitives  
- @tanstack/react-query: Server state management
- react-hook-form: Form handling
- zod: Schema validation
- tailwindcss: Utility-first CSS framework

## Code Generation Guidelines
1. Always include constitution meta blocks in new files
2. Use TypeScript strict mode with proper type definitions
3. Implement proper error handling with try/catch blocks
4. Include JSDoc comments for complex business logic
5. Follow Next.js 15 app directory conventions
6. Use Supabase client for all database operations
7. Implement proper loading and error states in components
8. Ensure accessibility with Radix UI patterns
9. Add unit tests for business logic and integration tests for API endpoints
10. Use semantic HTML and ARIA labels for screen readers