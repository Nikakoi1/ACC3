/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity"]
 * @standards: ["type-safety"]
 * @last-updated: 2025-09-23
 */

// Minimal Jest globals to satisfy TypeScript in test files without @types/jest
declare const jest: any;
declare function describe(name: string, fn: () => void): void;
declare function test(name: string, fn: () => any, timeout?: number): void;
declare function it(name: string, fn: () => any, timeout?: number): void;
declare function beforeEach(fn: () => any, timeout?: number): void;
declare function afterEach(fn: () => any, timeout?: number): void;
declare function beforeAll(fn: () => any, timeout?: number): void;
declare function afterAll(fn: () => any, timeout?: number): void;
declare const expect: any;

declare namespace NodeJS {
	interface Global {
		testHelpers: {
			createOrgWithToken: () => Promise<{ org: { id: string }, token: string }>;
			createAccount: (orgId: string, opts: { code: string, name: string, account_type: string }) => Promise<any>;
			postJournalEntry: (orgId: string, entry: any) => Promise<any>;
		};
	}
}
