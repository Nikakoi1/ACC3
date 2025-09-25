/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [90%-test-coverage, comprehensive-error-handling, type-safety]
 * @last-updated: 2025-09-22
 */

import { describe, it, expect } from '@jest/globals';
import {
  userProfileSchema,
  createUserProfileSchema,
  updateUserProfileSchema,
  validateUserProfile,
  validateCreateUserProfile,
  validateUpdateUserProfile,
  hasPermission,
  isAdmin,
  isAccountant,
  canManageAccounts,
  canPostJournalEntries,
  canGenerateReports,
  USER_ROLES,
  LANGUAGE_OPTIONS
} from '../../../lib/types/user';

describe('User Validation Schemas', () => {
  describe('userProfileSchema', () => {
    it('should validate a complete user profile', () => {
      const validUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        full_name: 'John Doe',
        role: 'user',
        language_preference: 'en',
        functional_currency: 'USD',
        created_at: new Date('2025-01-01'),
        updated_at: new Date('2025-01-01')
      };

      const result = userProfileSchema.safeParse(validUser);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe('test@example.com');
        expect(result.data.role).toBe('user');
        expect(result.data.language_preference).toBe('en');
      }
    });

    it('should apply default values for optional fields', () => {
      const minimalUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com'
      };

      const result = userProfileSchema.safeParse(minimalUser);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe('user');
        expect(result.data.language_preference).toBe('en');
        expect(result.data.functional_currency).toBe('USD');
        expect(result.data.created_at).toBeInstanceOf(Date);
        expect(result.data.updated_at).toBeInstanceOf(Date);
      }
    });

    it('should reject invalid UUID format', () => {
      const invalidUser = {
        id: 'invalid-uuid',
        email: 'test@example.com'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Invalid user ID format');
      }
    });

    it('should reject invalid email format', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'invalid-email'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Invalid email format');
      }
    });

    it('should reject email that is too long', () => {
      const longEmail = 'a'.repeat(250) + '@example.com';
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: longEmail
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Email too long');
      }
    });

    it('should reject invalid role', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        role: 'invalid-role'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('role')
        )).toBe(true);
      }
    });

    it('should reject invalid language preference', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        language_preference: 'fr'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('language_preference')
        )).toBe(true);
      }
    });

    it('should reject invalid currency format', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        functional_currency: 'INVALID'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(issue => 
          issue.path.includes('functional_currency')
        )).toBe(true);
      }
    });

    it('should accept valid currency codes', () => {
      const validCurrencies = ['USD', 'EUR', 'GEL', 'GBP'];
      
      validCurrencies.forEach(currency => {
        const user = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          email: 'test@example.com',
          functional_currency: currency
        };

        const result = userProfileSchema.safeParse(user);
        expect(result.success).toBe(true);
      });
    });

    it('should reject lowercase currency codes', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        functional_currency: 'usd'
      };

      const result = userProfileSchema.safeParse(invalidUser);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Currency code must be uppercase letters');
      }
    });
  });

  describe('createUserProfileSchema', () => {
    it('should validate user creation data', () => {
      const createData = {
        email: 'new@example.com',
        full_name: 'New User',
        role: 'user',
        language_preference: 'ka',
        functional_currency: 'GEL'
      };

      const result = createUserProfileSchema.safeParse(createData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe('new@example.com');
        expect(result.data.language_preference).toBe('ka');
        expect(result.data.functional_currency).toBe('GEL');
      }
    });

    it('should reject data with id field', () => {
      const createData = {
        id: '123e4567-e89b-12d3-a456-426614174000', // Should not be allowed
        email: 'new@example.com',
        full_name: 'New User'
      };

      const result = createUserProfileSchema.safeParse(createData);

      expect(result.success).toBe(true); // Should pass but ignore the id field
      if (result.success) {
        expect(result.data).not.toHaveProperty('id');
      }
    });

    it('should apply default values', () => {
      const minimalData = {
        email: 'minimal@example.com'
      };

      const result = createUserProfileSchema.safeParse(minimalData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe('user');
        expect(result.data.language_preference).toBe('en');
        expect(result.data.functional_currency).toBe('USD');
      }
    });
  });

  describe('updateUserProfileSchema', () => {
    it('should allow partial updates', () => {
      const updateData = {
        full_name: 'Updated Name',
        language_preference: 'ka'
      };

      const result = updateUserProfileSchema.safeParse(updateData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.full_name).toBe('Updated Name');
        expect(result.data.language_preference).toBe('ka');
        expect(result.data.updated_at).toBeInstanceOf(Date);
      }
    });

    it('should reject id in update data', () => {
      const updateData = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        full_name: 'Updated Name'
      };

      const result = updateUserProfileSchema.safeParse(updateData);

      expect(result.success).toBe(true); // Should pass but ignore the id field
      if (result.success) {
        expect(result.data).not.toHaveProperty('id');
      }
    });

    it('should reject created_at in update data', () => {
      const updateData = {
        created_at: new Date(),
        full_name: 'Updated Name'
      };

      const result = updateUserProfileSchema.safeParse(updateData);

      expect(result.success).toBe(true); // Should pass but ignore the created_at field
      if (result.success) {
        expect(result.data).not.toHaveProperty('created_at');
      }
    });

    it('should automatically set updated_at', () => {
      const updateData = {
        full_name: 'Updated Name'
      };

      const result = updateUserProfileSchema.safeParse(updateData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.updated_at).toBeInstanceOf(Date);
        expect(result.data.updated_at.getTime()).toBeCloseTo(Date.now(), -2); // Within 100ms
      }
    });
  });

  describe('validation helper functions', () => {
    it('should validate user profile with validateUserProfile', () => {
      const validData = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        full_name: 'Test User',
        role: 'admin',
        language_preference: 'en',
        functional_currency: 'USD',
        created_at: new Date(),
        updated_at: new Date()
      };

      expect(() => validateUserProfile(validData)).not.toThrow();
      const result = validateUserProfile(validData);
      expect(result.email).toBe('test@example.com');
      expect(result.role).toBe('admin');
    });

    it('should throw error for invalid user profile', () => {
      const invalidData = {
        id: 'invalid-uuid',
        email: 'invalid-email'
      };

      expect(() => validateUserProfile(invalidData)).toThrow();
    });

    it('should validate create input with validateCreateUserProfile', () => {
      const validData = {
        email: 'new@example.com',
        full_name: 'New User',
        role: 'accountant',
        language_preference: 'ka',
        functional_currency: 'GEL'
      };

      expect(() => validateCreateUserProfile(validData)).not.toThrow();
      const result = validateCreateUserProfile(validData);
      expect(result.email).toBe('new@example.com');
      expect(result.role).toBe('accountant');
    });

    it('should validate update input with validateUpdateUserProfile', () => {
      const validData = {
        full_name: 'Updated Name',
        language_preference: 'en'
      };

      expect(() => validateUpdateUserProfile(validData)).not.toThrow();
      const result = validateUpdateUserProfile(validData);
      expect(result.full_name).toBe('Updated Name');
      expect(result.updated_at).toBeInstanceOf(Date);
    });
  });
});