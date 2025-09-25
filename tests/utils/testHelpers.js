/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [integration test helpers, type safety]
 * @last-updated: 2025-09-25
 */

// Minimal test helpers for integration tests
exports.createOrgWithToken = async () => {
  // Simulate org creation and return mock org/token
  return {
    org: { id: 'org-mock-id' },
    token: 'mock-token',
  };
};

exports.createAccount = async (orgId, { code, name, account_type }) => {
  // Simulate account creation
  return {
    id: `${orgId}-${code}`,
    code,
    name,
    account_type,
    parent_id: null,
    opening_balance: 0,
    period_debits: 0,
    period_credits: 0,
    closing_balance: 0,
  };
};

exports.postJournalEntry = async (orgId, entry) => {
  // Simulate posting a journal entry
  return { id: 'je-mock-id', ...entry };
};
