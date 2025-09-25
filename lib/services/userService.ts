/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: RLS policies, User management, Authentication security
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  UserProfile, 
  CreateUserProfileInput, 
  UpdateUserProfileInput,
  UserSession,
  validateUserProfile,
  validateCreateUserProfile,
  validateUpdateUserProfile,
  hasPermission,
  USER_ROLES
} from '@/lib/types/user';

export class UserService {
  private supabase = supabaseClient;

  /**
   * Get user profile by ID with RLS enforcement
   */
  async getUserProfile(userId: string): Promise<{ data: UserProfile | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.error('Error fetching user profile:', error);
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: null, error: 'User profile not found' };
      }

      const validatedProfile = validateUserProfile(data);
      return { data: validatedProfile, error: null };
    } catch (error) {
      console.error('Unexpected error in getUserProfile:', error);
      return { data: null, error: 'Failed to fetch user profile' };
    }
  }

  /**
   * Get current authenticated user profile
   */
  async getCurrentUserProfile(): Promise<{ data: UserProfile | null; error: string | null }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser();
      
      if (authError || !user) {
        return { data: null, error: 'User not authenticated' };
      }

      return this.getUserProfile(user.id);
    } catch (error) {
      console.error('Unexpected error in getCurrentUserProfile:', error);
      return { data: null, error: 'Failed to get current user profile' };
    }
  }

  /**
   * Create user profile (typically called after registration)
   */
  async createUserProfile(input: CreateUserProfileInput): Promise<{ data: UserProfile | null; error: string | null }> {
    try {
      const validatedInput = validateCreateUserProfile(input);
      
      const { data, error } = await this.supabase
        .from('profiles')
        .insert({
          ...validatedInput,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating user profile:', error);
        return { data: null, error: error.message };
      }

      const validatedProfile = validateUserProfile(data);
      return { data: validatedProfile, error: null };
    } catch (error) {
      console.error('Unexpected error in createUserProfile:', error);
      return { data: null, error: 'Failed to create user profile' };
    }
  }

  /**
   * Update user profile with validation
   */
  async updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<{ data: UserProfile | null; error: string | null }> {
    try {
      const validatedInput = validateUpdateUserProfile(input);
      
      const { data, error } = await this.supabase
        .from('profiles')
        .update({
          ...validatedInput,
          updated_at: new Date()
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        console.error('Error updating user profile:', error);
        return { data: null, error: error.message };
      }

      const validatedProfile = validateUserProfile(data);
      return { data: validatedProfile, error: null };
    } catch (error) {
      console.error('Unexpected error in updateUserProfile:', error);
      return { data: null, error: 'Failed to update user profile' };
    }
  }

  /**
   * Delete user profile and associated data
   */
  async deleteUserProfile(userId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Check if user can be deleted (must not be the only admin of any organization)
      const { data: userOrgs, error: orgError } = await this.supabase
        .from('user_organizations')
        .select('organization_id, role')
        .eq('user_id', userId)
        .eq('role', 'admin');

      if (orgError) {
        return { success: false, error: orgError.message };
      }

      // Check if user is the only admin of any organization
      for (const userOrg of userOrgs || []) {
        const { data: adminCount, error: countError } = await this.supabase
          .from('user_organizations')
          .select('id')
          .eq('organization_id', (userOrg as any).organization_id)
          .eq('role', 'admin');

        if (countError) {
          return { success: false, error: countError.message };
        }

        if (adminCount && adminCount.length <= 1) {
          return { success: false, error: 'Cannot delete user: they are the only admin of an organization' };
        }
      }

      // Delete user profile (CASCADE will handle related data)
      const { error } = await this.supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (error) {
        console.error('Error deleting user profile:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in deleteUserProfile:', error);
      return { success: false, error: 'Failed to delete user profile' };
    }
  }

  /**
   * Get users by organization with role filtering
   */
  async getUsersByOrganization(
    organizationId: string, 
    roleFilter?: string
  ): Promise<{ data: UserProfile[]; error: string | null }> {
    try {
      let query = this.supabase
        .from('profiles')
        .select(`
          *,
          user_organizations!inner(
            role,
            organization_id
          )
        `)
        .eq('user_organizations.organization_id', organizationId);

      if (roleFilter) {
        query = query.eq('user_organizations.role', roleFilter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching users by organization:', error);
        return { data: [], error: error.message };
      }

      const validatedUsers = (data || []).map((user: any) => validateUserProfile({
        ...user,
        role: user.user_organizations?.[0]?.role || user.role
      }));

      return { data: validatedUsers, error: null };
    } catch (error) {
      console.error('Unexpected error in getUsersByOrganization:', error);
      return { data: [], error: 'Failed to fetch organization users' };
    }
  }

  /**
   * Check user permissions for specific action
   */
  async checkUserPermission(userId: string, permission: string): Promise<{ hasAccess: boolean; error: string | null }> {
    try {
      const { data: profile, error } = await this.getUserProfile(userId);
      
      if (error || !profile) {
        return { hasAccess: false, error: error || 'User profile not found' };
      }

      const hasAccess = hasPermission(profile.role, permission);
      return { hasAccess, error: null };
    } catch (error) {
      console.error('Unexpected error in checkUserPermission:', error);
      return { hasAccess: false, error: 'Failed to check user permission' };
    }
  }

  /**
   * Get user organizations with roles
   */
  async getUserOrganizations(userId: string): Promise<{ 
    data: Array<{ 
      organization_id: string; 
      organization_name: string; 
      role: string; 
      joined_at: Date; 
      is_default: boolean;
    }>; 
    error: string | null 
  }> {
    try {
      const { data, error } = await this.supabase
        .from('user_organizations')
        .select(`
          organization_id,
          role,
          created_at,
          organizations(
            name
          )
        `)
        .eq('user_id', userId);

      if (error) {
        console.error('Error fetching user organizations:', error);
        return { data: [], error: error.message };
      }

      const formattedData = (data || []).map((item: any) => ({
        organization_id: item.organization_id,
        organization_name: item.organizations?.name || 'Unknown',
        role: item.role,
        joined_at: new Date(item.created_at),
        is_default: false // TODO: Implement default organization logic
      }));

      return { data: formattedData, error: null };
    } catch (error) {
      console.error('Unexpected error in getUserOrganizations:', error);
      return { data: [], error: 'Failed to fetch user organizations' };
    }
  }

  /**
   * Add user to organization with specific role
   */
  async addUserToOrganization(
    userId: string, 
    organizationId: string, 
    role: string = USER_ROLES.USER
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      // Validate role
      if (!Object.values(USER_ROLES).includes(role as any)) {
        return { success: false, error: 'Invalid role specified' };
      }

      const { error } = await this.supabase
        .from('user_organizations')
        .insert({
          user_id: userId,
          organization_id: organizationId,
          role: role,
          created_at: new Date()
        });

      if (error) {
        console.error('Error adding user to organization:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in addUserToOrganization:', error);
      return { success: false, error: 'Failed to add user to organization' };
    }
  }

  /**
   * Remove user from organization
   */
  async removeUserFromOrganization(
    userId: string, 
    organizationId: string
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      // Check if user is the only admin
      const { data: userRole, error: roleError } = await this.supabase
        .from('user_organizations')
        .select('role')
        .eq('user_id', userId)
        .eq('organization_id', organizationId)
        .single();

      if (roleError) {
        return { success: false, error: roleError.message };
      }

      if ((userRole as any)?.role === 'admin') {
        const { data: adminCount } = await this.supabase
          .from('user_organizations')
          .select('id')
          .eq('organization_id', organizationId)
          .eq('role', 'admin');

        if (adminCount && adminCount.length <= 1) {
          return { success: false, error: 'Cannot remove user: they are the only admin of this organization' };
        }
      }

      const { error } = await this.supabase
        .from('user_organizations')
        .delete()
        .eq('user_id', userId)
        .eq('organization_id', organizationId);

      if (error) {
        console.error('Error removing user from organization:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in removeUserFromOrganization:', error);
      return { success: false, error: 'Failed to remove user from organization' };
    }
  }

  /**
   * Update user role in organization
   */
  async updateUserRole(
    userId: string, 
    organizationId: string, 
    newRole: string
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      // Validate role
      if (!Object.values(USER_ROLES).includes(newRole as any)) {
        return { success: false, error: 'Invalid role specified' };
      }

      // Check if this would remove the last admin
      const { data: currentUserRole, error: roleError } = await this.supabase
        .from('user_organizations')
        .select('role')
        .eq('user_id', userId)
        .eq('organization_id', organizationId)
        .single();

      if (roleError) {
        return { success: false, error: roleError.message };
      }

      if ((currentUserRole as any)?.role === 'admin' && newRole !== 'admin') {
        const { data: adminCount } = await this.supabase
          .from('user_organizations')
          .select('id')
          .eq('organization_id', organizationId)
          .eq('role', 'admin');

        if (adminCount && adminCount.length <= 1) {
          return { success: false, error: 'Cannot change role: user is the only admin of this organization' };
        }
      }

      const { error } = await this.supabase
        .from('user_organizations')
        .update({ role: newRole })
        .eq('user_id', userId)
        .eq('organization_id', organizationId);

      if (error) {
        console.error('Error updating user role:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in updateUserRole:', error);
      return { success: false, error: 'Failed to update user role' };
    }
  }

  /**
   * Search users by email or name
   */
  async searchUsers(query: string, limit: number = 10): Promise<{ data: UserProfile[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('profiles')
        .select('*')
        .or(`email.ilike.%${query}%,full_name.ilike.%${query}%`)
        .limit(limit);

      if (error) {
        console.error('Error searching users:', error);
        return { data: [], error: error.message };
      }

      const validatedUsers = (data || []).map((user: any) => validateUserProfile(user));
      return { data: validatedUsers, error: null };
    } catch (error) {
      console.error('Unexpected error in searchUsers:', error);
      return { data: [], error: 'Failed to search users' };
    }
  }
}

// Singleton instance
export const userService = new UserService();