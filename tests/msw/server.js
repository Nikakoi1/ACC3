/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["Clarity Over Complexity"]
 * @standards: ["Integration testing mocks"]
 * @last-updated: 2025-09-23
 */

const { setupServer } = require('msw/node');
const { handlers } = require('./handlers');

exports.server = setupServer(...handlers);
