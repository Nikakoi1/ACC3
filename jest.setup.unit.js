/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "clarity-over-complexity"]
 * @standards: ["90%-test-coverage", "comprehensive-error-handling"]
 * @last-updated: 2025-09-23
 */

// Lightweight Jest setup optimized for unit tests (faster startup, minimal globals)
require('@testing-library/jest-dom');
require('whatwg-fetch');

// Minimal polyfills for node/jsdom
const { TextEncoder, TextDecoder } = require('util');
if (!global.TextEncoder) global.TextEncoder = TextEncoder;
if (!global.TextDecoder) global.TextDecoder = TextDecoder;

// Centralized Supabase client mock using the shared factory
const { createMockSupabaseClient } = require('./tests/utils/mockSupabase');
const globalSupabaseMock = createMockSupabaseClient();

jest.mock('@/lib/supabase/client', () => {
  const actual = jest.requireActual('@/lib/supabase/client');
  return {
    __esModule: true,
    ...actual,
    supabaseClient: globalSupabaseMock,
  };
});

// Ensure clean state per test
beforeEach(() => {
  if (globalSupabaseMock && typeof globalSupabaseMock.resetMocks === 'function') {
    globalSupabaseMock.resetMocks();
  }
});

// Mock Next.js router (stable no-op fns)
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

// Test hygiene: keep timers and mocks clean between tests
afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
  jest.clearAllTimers();
});
