# Testing Guide

This guide explains how to run and maintain the test suites, collect coverage, and perform reliability checks for the accounting app.

## Test types

- Unit tests (Jest + RTL): fast, isolated logic/components
- Integration tests (Jest + jsdom + fallback fetch/MSW): cross-module flows
- E2E tests (Playwright): browser-level flows (optional in CI)

## Commands

- Unit tests
  - npm run test
  - npm run test:watch

- Integration tests
  - npm run test:integration

- Type check and lint
  - npm run type-check
  - npm run lint

## Coverage

- Full coverage (global thresholds in jest.config.js)
  - npm run test:coverage

- Critical paths coverage (lib/utils, lib/services)
  - npm run test:coverage:critical

Notes:
- Coverage thresholds for the full app are intentionally strict (80%+).
- The critical-path config targets 90% for services/utils to focus efforts.
- Latest run (local Windows PowerShell):
  - Critical coverage overall: Statements 93.8%, Branches 80.43%, Functions 100%, Lines 94.33%
  - lib/services/currency.ts: Lines 96% (branches 78.33%)
  - lib/utils/currency.ts: Lines 92.85% (branches 82.05%)

## Reliability checks

- Open handles/leak checks (CI-friendly)
  - npm run test:open-handles

- Heap usage check (local quick pass)
  - npm run test:leaks

## Test infrastructure

- Split setups
  - Unit: jest.setup.unit.js (lighter, faster)
  - Integration: jest.integration.config.js + fallback fetch for routes (MSW wiring present; fallback is default to avoid ESM transform friction)

- Supabase mocks
  - tests/utils/mockSupabase.ts provides chainable, thenable builders for select/eq/single/maybeSingle/insert/update/delete/order

- Path aliases
  - Use @/ for imports (e.g., @/lib/utils/accounting) to satisfy bundler resolution in tests

## Accessibility and forms

- Patterns: aria-required/invalid/describedby, aria-busy, focus-first-invalid, role=form
- Critical forms updated: AccountForm, AssetForm, EmployeeForm, JournalEntryForm

## Troubleshooting

- Act() warnings in hooks: prefer RTL waitFor or a hook-specific waiter; avoid prettyDOM on non-elements
- ESM transform issues with MSW: fallback fetch layer is enabled for integration tests; switch to MSW when transforms are stable
- Supabase "order is not a function": ensure query builder mocks provide the full chain via factory helpers

## CI suggestions

- Separate jobs for unit and integration with cached node_modules and Jest cache
- Add a job running npm run test:open-handles on PRs
- Optional nightly: npm run test:coverage and npm run test:coverage:critical

## Next goals
 
- Keep critical-path coverage >=90% (lines/statements) and >=80% (branches)
- Convert the fallback fetch to MSW in integration when ESM transforms are stable
