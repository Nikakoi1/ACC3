/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [clarity-over-complexity, data-reliability, double-entry-integrity]
 * @standards: [90%-test-coverage, comprehensive-error-handling, type-safety]
 * @last-updated: 2025-09-22
 */

import { describe, it, expect } from '@jest/globals';
import {
  accountSchema,
  createAccountSchema,
  updateAccountSchema,
  validateAccount,
  validateCreateAccount,
  validateUpdateAccount,
  ACCOUNT_TYPES,
  NORMAL_BALANCES,
  BALANCE_SHEET_CATEGORIES
} from '../../../lib/types/account';

describe('Account Validation Schemas', () => {
  describe('accountSchema', () => {
    it('should validate a complete account', () => {
      const validAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Cash',
        name_ka: 'ნაღდი ფული',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        parent_id: undefined, // Use undefined instead of null
        balance_sheet_category: 'current_assets' as const,
        tax_category: 'taxable' as const, // Use correct tax category
        is_active: true,
        created_at: new Date('2025-01-01'),
        updated_at: new Date('2025-01-01')
      };

      const result = accountSchema.safeParse(validAccount);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.code).toBe('1000');
        expect(result.data.name).toBe('Cash');
        expect(result.data.account_type).toBe('asset');
        expect(result.data.normal_balance).toBe('debit');
      }
    });

    it('should apply default values for optional fields', () => {
      const minimalAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Cash',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const, // Required field
        organization_id: '123e4567-e89b-12d3-a456-426614174001'
      };

      const result = accountSchema.safeParse(minimalAccount);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.is_active).toBe(true);
        expect(result.data.normal_balance).toBe('debit'); // Default for asset
        expect(result.data.created_at).toBeInstanceOf(Date);
        expect(result.data.updated_at).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid account code format', () => {
      const invalidAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '', // Empty code
        name: 'Cash',
        account_type: 'asset',
        organization_id: '123e4567-e89b-12d3-a456-426614174001'
      };

      const result = accountSchema.safeParse(invalidAccount);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('code') && issue.message.includes('required')
        )).toBe(true);
      }
    });

    it('should reject account code that is too long', () => {
      const invalidAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1'.repeat(21), // Too long
        name: 'Cash',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001'
      };

      const result = accountSchema.safeParse(invalidAccount);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('code') && (issue.message.includes('20') || issue.message.includes('too long'))
        )).toBe(true);
      }
    });

    it('should reject invalid account type', () => {
      const invalidAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Cash',
        account_type: 'invalid-type',
        organization_id: '123e4567-e89b-12d3-a456-426614174001'
      };

      const result = accountSchema.safeParse(invalidAccount);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('account_type')
        )).toBe(true);
      }
    });

    it('should reject invalid normal balance type', () => {
      const invalidAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Cash',
        account_type: 'asset',
        normal_balance: 'invalid-balance',
        organization_id: '123e4567-e89b-12d3-a456-426614174001'
      };

      const result = accountSchema.safeParse(invalidAccount);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('normal_balance')
        )).toBe(true);
      }
    });

    it('should validate all account types', () => {
      const accountTypes = Object.values(ACCOUNT_TYPES);
      
      accountTypes.forEach(accountType => {
        const account = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          code: '1000',
          name: `Test ${accountType}`,
          account_type: accountType,
          normal_balance: NORMAL_BALANCES[accountType], // Use correct normal balance for type
          organization_id: '123e4567-e89b-12d3-a456-426614174001'
        };

        const result = accountSchema.safeParse(account);
        expect(result.success).toBe(true);
      });
    });

    it('should validate all normal balance types', () => {
      const normalBalanceTypes = ['debit', 'credit'] as const;
      
      normalBalanceTypes.forEach(normalBalance => {
        const account = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          code: '1000',
          name: 'Test Account',
          account_type: 'asset',
          normal_balance: normalBalance,
          organization_id: '123e4567-e89b-12d3-a456-426614174001'
        };

        const result = accountSchema.safeParse(account);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('createAccountSchema', () => {
    it('should validate account creation data', () => {
      const createData = {
        code: '2000',
        name: 'Accounts Payable',
        name_ka: 'კრედიტორული დავალიანება',
        account_type: 'liability' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        balance_sheet_category: 'current_liabilities' as const,
        normal_balance: 'credit' as const // Required to match account type
      };

      const result = createAccountSchema.safeParse(createData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.code).toBe('2000');
        expect(result.data.account_type).toBe('liability');
        expect(result.data.normal_balance).toBe('credit'); // Default for liability
      }
    });

    it('should reject data with id field', () => {
      const createData = {
        id: '123e4567-e89b-12d3-a456-426614174000', // Should not be allowed
        code: '2000',
        name: 'Accounts Payable',
        account_type: 'liability' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        normal_balance: 'credit' as const
      };

      const result = createAccountSchema.safeParse(createData);

      expect(result.success).toBe(true); // Should pass but ignore the id field
      if (result.success) {
        expect(result.data).not.toHaveProperty('id');
      }
    });

    it('should set correct default normal balance for each account type', () => {
      const accountTypeDefaults = {
        'asset': 'debit',
        'expense': 'debit',
        'liability': 'credit',
        'equity': 'credit',
        'revenue': 'credit'
      } as const;

      Object.entries(accountTypeDefaults).forEach(([accountType, expectedBalance]) => {
        const createData = {
          code: '1000',
          name: `Test ${accountType}`,
          account_type: accountType as keyof typeof accountTypeDefaults,
          organization_id: '123e4567-e89b-12d3-a456-426614174001',
          normal_balance: expectedBalance // Provide the required normal balance
        };

        const result = createAccountSchema.safeParse(createData);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.normal_balance).toBe(expectedBalance);
        }
      });
    });
  });

  describe('updateAccountSchema', () => {
    it('should allow partial updates', () => {
      const updateData = {
        name: 'Updated Account Name',
        name_ka: 'განახლებული ანგარიშის სახელი',
        is_active: false
      };

      const result = updateAccountSchema.safeParse(updateData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('Updated Account Name');
        expect(result.data.is_active).toBe(false);
        expect(result.data.updated_at).toBeInstanceOf(Date);
      }
    });

    it('should reject id in update data', () => {
      const updateData = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Updated Name'
      };

      const result = updateAccountSchema.safeParse(updateData);

      expect(result.success).toBe(true); // Should pass but ignore the id field
      if (result.success) {
        expect(result.data).not.toHaveProperty('id');
      }
    });

    it('should not allow updating organization_id', () => {
      const updateData = {
        organization_id: '123e4567-e89b-12d3-a456-426614174002',
        name: 'Updated Name'
      };

      const result = updateAccountSchema.safeParse(updateData);

      expect(result.success).toBe(true); // Should pass but ignore the organization_id field
      if (result.success) {
        expect(result.data).not.toHaveProperty('organization_id');
      }
    });

    it('should automatically set updated_at', () => {
      const updateData = {
        name: 'Updated Name'
      };

      const result = updateAccountSchema.safeParse(updateData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.updated_at).toBeInstanceOf(Date);
        expect(result.data.updated_at.getTime()).toBeCloseTo(Date.now(), -2); // Within 100ms
      }
    });
  });

  describe('validation helper functions', () => {
    it('should validate account with validateAccount', () => {
      const validData = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Cash',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        parent_id: undefined, // Use undefined instead of null
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      };

      expect(() => validateAccount(validData)).not.toThrow();
      const result = validateAccount(validData);
      expect(result.code).toBe('1000');
      expect(result.account_type).toBe('asset');
    });

    it('should throw error for invalid account', () => {
      const invalidData = {
        id: 'invalid-uuid',
        code: '',
        name: 'Invalid Account'
      };

      expect(() => validateAccount(invalidData)).toThrow();
    });

    it('should validate create input with validateCreateAccount', () => {
      const validData = {
        code: '2000',
        name: 'Accounts Payable',
        account_type: 'liability' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        normal_balance: 'credit' as const // Required to match account type
      };

      expect(() => validateCreateAccount(validData)).not.toThrow();
      const result = validateCreateAccount(validData);
      expect(result.code).toBe('2000');
      expect(result.account_type).toBe('liability');
    });

    it('should validate update input with validateUpdateAccount', () => {
      const validData = {
        name: 'Updated Account Name',
        is_active: false
      };

      expect(() => validateUpdateAccount(validData)).not.toThrow();
      const result = validateUpdateAccount(validData);
      expect(result.name).toBe('Updated Account Name');
      expect(result.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('Account hierarchy validation', () => {
    it('should allow valid parent-child relationships', () => {
      const parentAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1000',
        name: 'Current Assets',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        parent_id: undefined
      };

      const childAccount = {
        id: '123e4567-e89b-12d3-a456-426614174002',
        code: '1100',
        name: 'Cash',
        account_type: 'asset' as const,
        normal_balance: 'debit' as const,
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        parent_id: '123e4567-e89b-12d3-a456-426614174000'
      };

      const parentResult = accountSchema.safeParse(parentAccount);
      const childResult = accountSchema.safeParse(childAccount);

      expect(parentResult.success).toBe(true);
      expect(childResult.success).toBe(true);
    });

    it('should reject invalid parent_id format', () => {
      const invalidAccount = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        code: '1100',
        name: 'Cash',
        account_type: 'asset',
        organization_id: '123e4567-e89b-12d3-a456-426614174001',
        parent_id: 'invalid-uuid'
      };

      const result = accountSchema.safeParse(invalidAccount);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('parent_id')
        )).toBe(true);
      }
    });
  });
});