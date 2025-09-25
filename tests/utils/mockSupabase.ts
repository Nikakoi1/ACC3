/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling]
 * @last-updated: 2025-09-22
 */

import { jest } from '@jest/globals';

/**
 * Creates a comprehensive mock of the Supabase client for testing
 */
export function createMockSupabaseClient() {
  // Mock query builder pattern
  const mockQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    neq: jest.fn().mockReturnThis(),
    gt: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lt: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    like: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    is: jest.fn().mockReturnThis(),
    in: jest.fn().mockReturnThis(),
    contains: jest.fn().mockReturnThis(),
    containedBy: jest.fn().mockReturnThis(),
    rangeLt: jest.fn().mockReturnThis(),
    rangeGt: jest.fn().mockReturnThis(),
    rangeGte: jest.fn().mockReturnThis(),
    rangeLte: jest.fn().mockReturnThis(),
    rangeAdjacent: jest.fn().mockReturnThis(),
    overlaps: jest.fn().mockReturnThis(),
    textSearch: jest.fn().mockReturnThis(),
    match: jest.fn().mockReturnThis(),
    not: jest.fn().mockReturnThis(),
    or: jest.fn().mockReturnThis(),
    filter: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnValue(Promise.resolve({ data: [], error: null })),
    limit: jest.fn().mockReturnThis(),
    range: jest.fn().mockReturnThis(),
    abortSignal: jest.fn().mockReturnThis(),
    single: jest.fn().mockReturnValue(Promise.resolve({ data: null, error: null })),
    maybeSingle: jest.fn().mockReturnValue(Promise.resolve({ data: null, error: null })),
    then: jest.fn()
  };

  const mockSupabase = {
    // Database operations
    from: jest.fn().mockReturnValue(mockQueryBuilder),
    
    // RPC calls
    rpc: jest.fn(),
    
    // Authentication
    auth: {
      getUser: jest.fn(),
      getSession: jest.fn(),
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      updateUser: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      onAuthStateChange: jest.fn().mockReturnValue({
        data: { subscription: { unsubscribe: jest.fn() } }
      })
    },
    
    // Storage
    storage: {
      from: jest.fn().mockReturnValue({
        upload: jest.fn(),
        download: jest.fn(),
        remove: jest.fn(),
        list: jest.fn(),
        getPublicUrl: jest.fn().mockReturnValue({ 
          data: { publicUrl: 'https://example.com/file.jpg' } 
        })
      })
    },
    
    // Realtime
    channel: jest.fn().mockReturnValue({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockReturnValue('ok'),
      unsubscribe: jest.fn()
    }),
    
    // Helper for resetting all mocks
    resetMocks: () => {
      Object.values(mockSupabase).forEach(value => {
        if (typeof value === 'object' && value !== null) {
          Object.values(value).forEach(fn => {
            if (jest.isMockFunction(fn)) {
              fn.mockClear();
            }
          });
        } else if (jest.isMockFunction(value)) {
          value.mockClear();
        }
      });
      
      Object.values(mockQueryBuilder).forEach(fn => {
        if (jest.isMockFunction(fn)) {
          fn.mockClear();
        }
      });
    }
  };

  return mockSupabase;
}

/**
 * Create a reusable chainable PostgREST query builder mock.
 * Allows configuring default resolved values for common terminal calls.
 */
export function createQueryBuilderMock(options?: {
  orderResponse?: { data: any; error: any };
  awaitResponse?: { data: any; error: any };
  insertResponse?: { data: any; error: any };
  upsertResponse?: { data: any; error: any };
  singleResponse?: { data: any; error: any };
  maybeSingleResponse?: { data: any; error: any };
  overrides?: Partial<Record<string, any>>;
}) {
  const {
    orderResponse = { data: [], error: null },
    awaitResponse = { data: null, error: null },
    insertResponse = { data: null, error: null },
    upsertResponse = { data: null, error: null },
    singleResponse = { data: null, error: null },
    maybeSingleResponse = { data: null, error: null },
    overrides = {}
  } = options || {};

  const builder: any = {};

  // Chainable filters/selectors
  builder.select = (jest.fn() as any).mockReturnValue(builder);
  builder.eq = (jest.fn() as any).mockReturnValue(builder);
  builder.neq = (jest.fn() as any).mockReturnValue(builder);
  builder.gt = (jest.fn() as any).mockReturnValue(builder);
  builder.gte = (jest.fn() as any).mockReturnValue(builder);
  builder.lt = (jest.fn() as any).mockReturnValue(builder);
  builder.lte = (jest.fn() as any).mockReturnValue(builder);
  builder.like = (jest.fn() as any).mockReturnValue(builder);
  builder.ilike = (jest.fn() as any).mockReturnValue(builder);
  builder.is = (jest.fn() as any).mockReturnValue(builder);
  builder.in = (jest.fn() as any).mockReturnValue(builder);
  builder.contains = (jest.fn() as any).mockReturnValue(builder);
  builder.containedBy = (jest.fn() as any).mockReturnValue(builder);
  builder.rangeLt = (jest.fn() as any).mockReturnValue(builder);
  builder.rangeGt = (jest.fn() as any).mockReturnValue(builder);
  builder.rangeGte = (jest.fn() as any).mockReturnValue(builder);
  builder.rangeLte = (jest.fn() as any).mockReturnValue(builder);
  builder.rangeAdjacent = (jest.fn() as any).mockReturnValue(builder);
  builder.overlaps = (jest.fn() as any).mockReturnValue(builder);
  builder.textSearch = (jest.fn() as any).mockReturnValue(builder);
  builder.match = (jest.fn() as any).mockReturnValue(builder);
  builder.not = (jest.fn() as any).mockReturnValue(builder);
  builder.or = (jest.fn() as any).mockReturnValue(builder);
  builder.filter = (jest.fn() as any).mockReturnValue(builder);
  builder.limit = (jest.fn() as any).mockReturnValue(builder);
  builder.range = (jest.fn() as any).mockReturnValue(builder);
  builder.abortSignal = (jest.fn() as any).mockReturnValue(builder);

  // Terminal operations
  builder.order = (jest.fn() as any).mockResolvedValue(orderResponse);
  // For broad compatibility with chained patterns like insert().select().single()
  // return the same builder for mutations and rely on await/terminal methods to resolve
  builder.insert = (jest.fn() as any).mockReturnValue(builder);
  builder.update = (jest.fn() as any).mockReturnValue(builder);
  builder.delete = (jest.fn() as any).mockReturnValue(builder);
  builder.upsert = (jest.fn() as any).mockResolvedValue(upsertResponse);
  builder.single = (jest.fn() as any).mockResolvedValue(singleResponse);
  builder.maybeSingle = (jest.fn() as any).mockResolvedValue(maybeSingleResponse);
  // Make the builder "thenable" so `await builder` resolves like Supabase
  builder.then = ((onFulfilled?: any, onRejected?: any) => {
    try {
      return Promise.resolve(awaitResponse).then(onFulfilled, onRejected);
    } catch (err) {
      return Promise.reject(err).then(onFulfilled, onRejected);
    }
  }) as any;

  // Allow targeted overrides
  Object.assign(builder, overrides);

  return builder;
}

/**
 * Mock user data factory for consistent test data
 */
export const createMockUser = (overrides: any = {}) => ({
  id: 'user-123',
  email: 'test@example.com',
  full_name: 'Test User',
  role: 'user' as const,
  language_preference: 'en' as const,
  functional_currency: 'USD',
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
  ...overrides
});

/**
 * Mock organization data factory
 */
export const createMockOrganization = (overrides: any = {}) => ({
  id: 'org-123',
  name: 'Test Organization',
  tax_number: '123456789',
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
  ...overrides
});

/**
 * Mock account data factory
 */
export const createMockAccount = (overrides: any = {}) => ({
  id: 'account-123',
  code: '1000',
  name: 'Cash',
  account_type: 'asset' as const,
  normal_balance: 'debit' as const,
  organization_id: 'org-123',
  parent_id: null,
  is_active: true,
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
  ...overrides
});

/**
 * Mock journal entry data factory
 */
export const createMockJournalEntry = (overrides: any = {}) => ({
  id: 'je-123',
  entry_number: 'JE-001',
  description: 'Test journal entry',
  entry_date: new Date('2025-01-01'),
  total_amount: 1000,
  organization_id: 'org-123',
  created_by: 'user-123',
  status: 'draft' as const,
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
  ...overrides
});

/**
 * Setup common test environment
 */
export const setupTestEnvironment = () => {
  // Mock environment variables
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  
  // Mock Date.now for consistent timestamps
  const mockDate = new Date('2025-01-01T00:00:00Z');
  jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);
  
  return mockDate;
};

/**
 * Cleanup test environment
 */
export const cleanupTestEnvironment = () => {
  jest.restoreAllMocks();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
};