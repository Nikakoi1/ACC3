/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "clarity-over-complexity"]
 * @standards: ["90%-test-coverage", "comprehensive-error-handling"]
 * @last-updated: 2025-09-23
 */

require('@testing-library/jest-dom');
require('whatwg-fetch');

// Polyfill TextEncoder/TextDecoder for MSW/node in Jest
const { TextEncoder, TextDecoder } = require('util');
if (!global.TextEncoder) global.TextEncoder = TextEncoder;
if (!global.TextDecoder) global.TextDecoder = TextDecoder;

// Polyfill Web Streams API (TransformStream) for MSW interceptors
(() => {
  try {
    // Prefer Node's native stream/web when available
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const web = require('stream/web');
    if (web && web.TransformStream && !global.TransformStream) {
      global.TransformStream = web.TransformStream;
      return;
    }
  } catch (_) {}
  try {
    // Fallback to polyfill that attaches to globalThis
    require('web-streams-polyfill/polyfill');
    if (!global.TransformStream && globalThis.TransformStream) {
      global.TransformStream = globalThis.TransformStream;
    }
  } catch (_) {}
})();

// Prefer MSW server; if unavailable (transform issues), fallback to a minimal fetch mock
let server = null;
try {
  ({ server } = require('./tests/msw/server'));
} catch (e) {
  const { createMockFetch } = require('./tests/msw/mockFetch');
  const mock = createMockFetch();
  // Attach mock fetch globally only once
  if (typeof global.fetch !== 'function' || global.__FETCH_MOCK__ !== true) {
    global.fetch = mock;
    global.__FETCH_MOCK__ = true;
  }
}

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

// Start/stop MSW around tests
if (server) {
  beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
}