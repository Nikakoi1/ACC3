# Accounting App Constitution

## Part 1: Core Principles and Requirements

### 1.1 Fundamental Principles

#### Clarity Over Complexity
- Every financial operation must be immediately understandable
- Code readability takes precedence over optimization
- Documentation is mandatory for all accounting logic

#### Double-Entry Integrity
- Every transaction MUST maintain double-entry accounting principles
- All debits MUST equal credits within each transaction
- Account balances MUST be verifiable at any point in time

#### Data Reliability
- All financial calculations MUST be precise to 2 decimal places
- No data loss or corruption is acceptable
- Full audit trail for every transaction is mandatory

#### Security & Access Control
- All financial operations MUST be authenticated
- User permissions MUST be strictly enforced
- Sensitive financial data MUST be encrypted

## Part 2: Implementation Guidelines

### 2.1 Meta Block Requirements
Every code file MUST include this meta block:

```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend|backend|database]
 * @principles: []
 * @standards: []
 * @last-updated: YYYY-MM-DD
 */
```

### 2.2 Context Categories and Standards

#### Accounting Context
- Double-entry validation with automated checks
- COA hierarchy rules strictly enforced
- Financial calculations with 2 decimal precision
- Transaction integrity with audit trails
- Test coverage minimum 90% for core logic

#### Frontend Context
- React with TypeScript mandatory
- Shadcn/UI component library
- State management via React Query/RTK
- WCAG AA accessibility compliance
- Response time < 500ms for core operations

#### Backend Context
- FastAPI with strict typing
- Comprehensive error handling
- API documentation mandatory
- Security-first approach
- Performance < 200ms for common requests

#### Database Context
- PostgreSQL with Supabase
- Query optimization required
- Data integrity constraints
- Migration version control
- Backup and recovery procedures

### 2.3 Implementation Examples

#### Accounting Module Example
```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting
 * @principles: [
 *   "double-entry-integrity",
 *   "data-reliability",
 *   "security"
 * ]
 * @standards: [
 *   "90% test coverage",
 *   "transaction-validation",
 *   "audit-trail"
 * ]
 * @last-updated: 2025-09-21
 */

class TransactionProcessor {
  // Implementation must follow principles
}
```

#### Frontend Component Example
```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [
 *   "clarity-over-complexity",
 *   "reusable-components",
 *   "accessibility"
 * ]
 * @standards: [
 *   "wcag-aa",
 *   "response-time-500ms",
 *   "component-documentation"
 * ]
 * @last-updated: 2025-09-21
 */

const TransactionForm = () => {
  // Implementation must follow principles
}
```

#### API Endpoint Example
```typescript
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [
 *   "data-validation",
 *   "error-handling",
 *   "security-first"
 * ]
 * @standards: [
 *   "response-time-200ms",
 *   "api-documentation",
 *   "type-safety"
 * ]
 * @last-updated: 2025-09-21
 */

@router.post("/transactions/")
async def create_transaction():
    # Implementation must follow principles
```

## Part 3: Enforcement and Compliance

### 3.1 Usage Rules
1. **Every** new file MUST include the meta block
2. Update `@last-updated` when modifying files
3. List relevant principles from constitution
4. Include applicable standards
5. Keep meta block at top of file
6. Document version changes in history table
7. File Management Rules:
   - Before creating a new file after merging or recreation, search for existing similar files
   - If similar files are found, they MUST be reviewed with the user
   - Old/duplicate files MUST only be deleted with explicit user consent
   - Document the deletion in version history for traceability

### 3.2 Review Checklist
- [ ] Meta block present and properly formatted
- [ ] Context category correctly specified
- [ ] Principles align with project constitution
- [ ] Standards are specific and measurable
- [ ] Last-updated date is current
- [ ] Version number is appropriate
- [ ] Security requirements met
- [ ] Performance standards achieved

### 3.3 Testing Requirements
- Unit tests for all accounting logic
- Integration tests for API endpoints
- E2E tests for critical workflows
- Performance testing for response times
- Security testing for authentication/authorization

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2025-09-21 | Initial constitution with core principles and meta block requirements |
| 1.0.1 | 2025-09-21 | Added file management rules for handling duplicates and old files |
