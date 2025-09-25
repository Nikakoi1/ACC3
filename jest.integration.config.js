/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["90%-test-coverage", "comprehensive-error-handling"]
 * @last-updated: 2025-09-23
 */

const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.integration.js'],
  // IMPORTANT: Do not ignore integration tests here
  testPathIgnorePatterns: [
    '<rootDir>/tests/contract/',
    // Exclude Playwright-style test from Jest
    '<rootDir>/tests/integration/performanceIntegration.test.ts'
  ],
  // Allow transforming specific ESM packages used by MSW
  transformIgnorePatterns: [
    '/node_modules/(?!(msw|@mswjs/interceptors|until-async)/)'
  ],
  moduleNameMapper: {
    '^@/components/(.*)$': '<rootDir>/components/$1',
    '^@/pages/(.*)$': '<rootDir>/pages/$1',
    '^@/lib/(.*)$': '<rootDir>/lib/$1',
    '^@/types/(.*)$': '<rootDir>/types/$1',
    '^@/hooks/(.*)$': '<rootDir>/hooks/$1',
    '^@/utils/(.*)$': '<rootDir>/utils/$1',
    '^@/constants/(.*)$': '<rootDir>/constants/$1',
  },
  testEnvironment: 'jest-environment-jsdom',
  testMatch: [
    '<rootDir>/tests/integration/**/*.(test|spec).(ts|tsx|js)'
  ],
  // Use fewer workers to avoid flakiness with shared in-memory mocks
  maxWorkers: 2,
  // Avoid collecting coverage in integration for speed
  collectCoverage: false,
  // Increase fake timers by default only if set in tests; here we keep real timers
  testEnvironmentOptions: {
    // can tune jsdom options if needed
  },
}

module.exports = createJestConfig(customJestConfig)
