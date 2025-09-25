/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "clarity-over-complexity"]
 * @standards: ["90%-test-coverage", "comprehensive-error-handling"]
 * @last-updated: 2025-09-23
 */

import '@testing-library/jest-dom';
import { jest, beforeEach } from '@jest/globals';

// Centralized Supabase client mock using shared factory
import { createMockSupabaseClient } from './tests/utils/mockSupabase';

const globalSupabaseMock = createMockSupabaseClient();

jest.mock('@/lib/supabase/client', () => ({
  __esModule: true,
  supabaseClient: globalSupabaseMock,
  // Re-export helpers that some modules import
  getCurrentUser: jest.fn(async () => {
    const result = (await (globalSupabaseMock.auth.getUser.mock.results?.[0]?.value)) ?? { data: { user: null } };
    return (result as any)?.data?.user ?? null;
  }),
  getCurrentSession: jest.fn(async () => {
    const result = (await (globalSupabaseMock.auth.getSession.mock.results?.[0]?.value)) ?? { data: { session: null } };
    return (result as any)?.data?.session ?? null;
  }),
  signOut: jest.fn(async () => ({ success: true })),
  signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  updatePassword: jest.fn(),
  signInWithOAuth: jest.fn(),
  handleSupabaseError: jest.fn((error: any) => error?.message || 'An unexpected error occurred'),
  checkUserPermission: jest.fn(),
  subscribeToDataChanges: jest.fn(),
  getUserOrganizations: jest.fn(),
  switchPrimaryOrganization: jest.fn(),
}));

// Reset mocks before each test to ensure isolation
beforeEach(() => {
  if (typeof (globalSupabaseMock as any).resetMocks === 'function') {
    (globalSupabaseMock as any).resetMocks();
  }
});

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    prefetch: jest.fn(),
  }),
  useSearchParams: () => ({
    get: jest.fn(),
    getAll: jest.fn(),
    has: jest.fn(),
    toString: jest.fn(),
  }),
  usePathname: () => '',
}));

// Mock environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
