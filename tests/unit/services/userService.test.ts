/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: testing
 * @principles: [clarity-over-complexity, data-reliability, security-access-control]
 * @standards: [90%-test-coverage, comprehensive-error-handling, type-safety]
 * @last-updated: 2025-09-22
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { UserProfile, CreateUserProfileInput, UpdateUserProfileInput } from '../../../lib/types/user';
import { createQueryBuilderMock } from '../../utils/mockSupabase';
import { supabaseClient as mockSupabaseClient } from '@/lib/supabase/client';
import { UserService } from '@/lib/services/userService';

// Mock user data
const createMockUser = (overrides: any = {}): UserProfile => ({
  id: '00000000-0000-0000-0000-000000000000',
  email: 'test@example.com',
  full_name: 'Test User',
  role: 'user' as const,
  language_preference: 'en' as const,
  functional_currency: 'USD',
  created_at: new Date('2025-01-01T00:00:00Z'),
  updated_at: new Date('2025-01-01T00:00:00Z'),
  ...overrides
});

describe('UserService', () => {
  let userService: UserService;
  const mockUser = createMockUser();

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    userService = new UserService();
  });

  describe('getUserProfile', () => {
    it('should return user profile by ID', async () => {
      const builder = createQueryBuilderMock({ singleResponse: { data: mockUser, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.getUserProfile('00000000-0000-0000-0000-000000000000');

      expect(result.data).toEqual(mockUser);
      expect(result.error).toBeNull();
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('profiles');
    });

    it('should handle profile not found', async () => {
      const builder = createQueryBuilderMock({ singleResponse: { data: null, error: { code: 'PGRST116', message: 'No rows found' } } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.getUserProfile('nonexistent');

      expect(result.data).toBeNull();
      expect(result.error).toBe('No rows found');
    });

    it('should handle validation errors', async () => {
      const builder = createQueryBuilderMock({ singleResponse: { data: { invalid: 'data' }, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.getUserProfile('user-123');

      expect(result.data).toBeNull();
      expect(result.error).toBe('Failed to fetch user profile');
    });
  });

  describe('getCurrentUserProfile', () => {
    it('should return current authenticated user profile', async () => {
      (mockSupabaseClient.auth.getUser as any).mockResolvedValue({
        data: { user: { id: '00000000-0000-0000-0000-000000000000' } },
        error: null
      });
      const builder = createQueryBuilderMock({ singleResponse: { data: mockUser, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.getCurrentUserProfile();

      expect(result.data).toEqual(mockUser);
      expect(result.error).toBeNull();
      expect(mockSupabaseClient.auth.getUser).toHaveBeenCalledTimes(1);
    });

    it('should handle authentication error', async () => {
      const authError = new Error('Not authenticated');
      (mockSupabaseClient.auth.getUser as any).mockResolvedValue({ data: { user: null }, error: authError });

      const result = await userService.getCurrentUserProfile();

      expect(result.data).toBeNull();
      expect(result.error).toBe('User not authenticated');
    });

    it('should handle no user found', async () => {
      (mockSupabaseClient.auth.getUser as any).mockResolvedValue({ data: { user: null }, error: null });

      const result = await userService.getCurrentUserProfile();

      expect(result.data).toBeNull();
      expect(result.error).toBe('User not authenticated');
    });
  });

  describe('createUserProfile', () => {
    const createData: CreateUserProfileInput = {
      email: 'new@example.com',
      full_name: 'New User',
      role: 'user',
      language_preference: 'en',
      functional_currency: 'USD'
    };

    it('should create user profile successfully', async () => {
      const createdProfile = { ...mockUser, ...createData };
      const builder = createQueryBuilderMock({ singleResponse: { data: createdProfile, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.createUserProfile(createData);

      expect(result.data).toEqual(createdProfile);
      expect(result.error).toBeNull();
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('profiles');
    });

    it('should handle creation errors', async () => {
      const createError = new Error('Creation failed');
      const builder = createQueryBuilderMock({ singleResponse: { data: null, error: createError } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.createUserProfile(createData);

      expect(result.data).toBeNull();
      expect(result.error).toBe('Creation failed');
    });

    it('should handle validation errors', async () => {
      const invalidData = {
        email: 'invalid-email', // Invalid email format
        full_name: '',
        role: 'user',
        language_preference: 'en',
        functional_currency: 'USD'
      } as CreateUserProfileInput;

      const result = await userService.createUserProfile(invalidData);

      expect(result.data).toBeNull();
      expect(result.error).toBe('Failed to create user profile');
    });
  });

  describe('updateUserProfile', () => {
    const updateData: UpdateUserProfileInput = {
      full_name: 'Updated Name',
      language_preference: 'ka',
      updated_at: new Date()
    };

    it('should update user profile successfully', async () => {
      const updatedProfile = createMockUser(updateData);
      const builder = createQueryBuilderMock({ singleResponse: { data: updatedProfile, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.updateUserProfile('00000000-0000-0000-0000-000000000000', updateData);

      expect(result.data).toEqual(updatedProfile);
      expect(result.error).toBeNull();
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('profiles');
    });

    it('should handle update errors', async () => {
      const updateError = new Error('Update failed');
      const builder = createQueryBuilderMock({ singleResponse: { data: null, error: updateError } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.updateUserProfile('00000000-0000-0000-0000-000000000000', updateData);

      expect(result.data).toBeNull();
      expect(result.error).toBe('Update failed');
    });
  });

  describe('checkUserPermission', () => {
    it('should check user permission correctly for admin', async () => {
      const adminUser = createMockUser({ role: 'admin' });
      const builder = createQueryBuilderMock({ singleResponse: { data: adminUser, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.checkUserPermission('00000000-0000-0000-0000-000000000000', 'accounts:create');

      expect(result.hasAccess).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should deny permission for insufficient role', async () => {
      const regularUser = createMockUser({ role: 'user' });
      const builder = createQueryBuilderMock({ singleResponse: { data: regularUser, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.checkUserPermission('00000000-0000-0000-0000-000000000000', 'accounts:create');

      expect(result.hasAccess).toBe(false);
      expect(result.error).toBeNull();
    });

    it('should handle user not found', async () => {
      const builder = createQueryBuilderMock({ singleResponse: { data: null, error: new Error('User not found') } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

  const result = await userService.checkUserPermission('00000000-0000-0000-0000-000000000000', 'accounts:create');

      expect(result.hasAccess).toBe(false);
      expect(result.error).toBe('User not found');
    });
  });

  describe('getUserOrganizations', () => {
    it('should return user organizations with roles', async () => {
      const mockOrganizations = [
        { organization_id: 'org-1', role: 'admin', created_at: '2025-01-01T00:00:00Z', organizations: { name: 'Company A' } },
        { organization_id: 'org-2', role: 'accountant', created_at: '2025-01-01T00:00:00Z', organizations: { name: 'Company B' } }
      ];
      const builder = createQueryBuilderMock({ awaitResponse: { data: mockOrganizations, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.getUserOrganizations('user-123');

      expect(result.data).toHaveLength(2);
      expect(result.data?.[0]?.organization_name).toBe('Company A');
      expect(result.data?.[0]?.role).toBe('admin');
      expect(result.error).toBeNull();
    });

    it('should handle no organizations found', async () => {
      const builder = createQueryBuilderMock({ awaitResponse: { data: [], error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.getUserOrganizations('user-123');

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });
  });

  describe('searchUsers', () => {
    it('should search users by email or name', async () => {
      const searchResults = [
        createMockUser({ email: 'john@example.com', full_name: 'John Doe' }),
        createMockUser({ email: 'jane@example.com', full_name: 'Jane Smith' })
      ];
      const builder = createQueryBuilderMock({ awaitResponse: { data: searchResults, error: null } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.searchUsers('john');

      expect(result.data).toHaveLength(2);
      expect(result.error).toBeNull();
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('profiles');
    });

    it('should handle search errors', async () => {
      const searchError = new Error('Search failed');
      const builder = createQueryBuilderMock({ awaitResponse: { data: null, error: searchError } });
      (mockSupabaseClient.from as jest.Mock).mockReturnValue(builder);

      const result = await userService.searchUsers('john');

      expect(result.data).toEqual([]);
      expect(result.error).toBe('Search failed');
    });
  });

  describe('deleteUserProfile', () => {
    it('should prevent deletion if user is the only admin', async () => {
      const userOrgsBuilder = createQueryBuilderMock({ awaitResponse: { data: [{ organization_id: 'org-1', role: 'admin' }], error: null } });
      const adminCountBuilder = createQueryBuilderMock({ awaitResponse: { data: [{ id: 'user-123' }], error: null } });
      (mockSupabaseClient.from as jest.Mock)
        .mockReturnValueOnce(userOrgsBuilder)
        .mockReturnValueOnce(adminCountBuilder);

      const result = await userService.deleteUserProfile('user-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('only admin');
    });

    it('should allow deletion if user is not the only admin', async () => {
      const userOrgsBuilder = createQueryBuilderMock({ awaitResponse: { data: [{ organization_id: 'org-1', role: 'admin' }], error: null } });
      const adminCountBuilder = createQueryBuilderMock({ awaitResponse: { data: [{ id: 'user-123' }, { id: 'user-456' }], error: null } });
      const deleteBuilder = createQueryBuilderMock({ awaitResponse: { error: null, data: null } });
      (mockSupabaseClient.from as jest.Mock)
        .mockReturnValueOnce(userOrgsBuilder)
        .mockReturnValueOnce(adminCountBuilder)
        .mockReturnValueOnce(deleteBuilder);

      const result = await userService.deleteUserProfile('user-123');

      expect(result.success).toBe(true);
      expect(result.error).toBeNull();
    });
  });
});