/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: Multi-tenancy, Organization management, RLS policies
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  Organization, 
  CreateOrganizationInput, 
  UpdateOrganizationInput,
  OrganizationWithUser,
  validateOrganization,
  validateCreateOrganization,
  validateUpdateOrganization,
  isActiveOrganization,
  isWithinReportingPeriod,
  formatCurrency,
  formatDate,
  isFeatureEnabled
} from '@/lib/types/organization';

export class OrganizationService {
  private supabase = supabaseClient;

  /**
   * Get organization by ID with RLS enforcement
   */
  async getOrganization(organizationId: string): Promise<{ data: Organization | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('organizations')
        .select('*')
        .eq('id', organizationId)
        .single();

      if (error) {
        console.error('Error fetching organization:', error);
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: null, error: 'Organization not found' };
      }

      const validatedOrganization = validateOrganization(data);
      return { data: validatedOrganization, error: null };
    } catch (error) {
      console.error('Unexpected error in getOrganization:', error);
      return { data: null, error: 'Failed to fetch organization' };
    }
  }

  /**
   * Create new organization with the current user as admin
   */
  async createOrganization(input: CreateOrganizationInput): Promise<{ data: Organization | null; error: string | null }> {
    try {
      const validatedInput = validateCreateOrganization(input);
      
      // Get current user
      const { data: { user }, error: authError } = await this.supabase.auth.getUser();
      if (authError || !user) {
        return { data: null, error: 'User not authenticated' };
      }

      // Create organization
      const { data: organization, error: orgError } = await this.supabase
        .from('organizations')
        .insert({
          ...validatedInput,
          created_by: user.id,
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (orgError) {
        console.error('Error creating organization:', orgError);
        return { data: null, error: orgError.message };
      }

      // Add current user as admin
      const { error: userOrgError } = await this.supabase
        .from('user_organizations')
        .insert({
          user_id: user.id,
          organization_id: (organization as any).id,
          role: 'admin',
          created_at: new Date()
        });

      if (userOrgError) {
        console.error('Error adding user to organization:', userOrgError);
        // Clean up created organization
        await this.supabase
          .from('organizations')
          .delete()
          .eq('id', (organization as any).id);
        return { data: null, error: 'Failed to set up organization admin' };
      }

      const validatedOrganization = validateOrganization(organization);
      return { data: validatedOrganization, error: null };
    } catch (error) {
      console.error('Unexpected error in createOrganization:', error);
      return { data: null, error: 'Failed to create organization' };
    }
  }

  /**
   * Update organization with validation
   */
  async updateOrganization(
    organizationId: string, 
    input: UpdateOrganizationInput
  ): Promise<{ data: Organization | null; error: string | null }> {
    try {
      const validatedInput = validateUpdateOrganization(input);
      
      const { data, error } = await this.supabase
        .from('organizations')
        .update({
          ...validatedInput,
          updated_at: new Date()
        })
        .eq('id', organizationId)
        .select()
        .single();

      if (error) {
        console.error('Error updating organization:', error);
        return { data: null, error: error.message };
      }

      const validatedOrganization = validateOrganization(data);
      return { data: validatedOrganization, error: null };
    } catch (error) {
      console.error('Unexpected error in updateOrganization:', error);
      return { data: null, error: 'Failed to update organization' };
    }
  }

  /**
   * Delete organization and all related data
   */
  async deleteOrganization(organizationId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Check if user is admin
      const { data: { user }, error: authError } = await this.supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, error: 'User not authenticated' };
      }

      const { data: userOrg, error: userOrgError } = await this.supabase
        .from('user_organizations')
        .select('role')
        .eq('user_id', user.id)
        .eq('organization_id', organizationId)
        .single();

      if (userOrgError || (userOrg as any)?.role !== 'admin') {
        return { success: false, error: 'Insufficient permissions to delete organization' };
      }

      // Delete organization (CASCADE will handle related data)
      const { error } = await this.supabase
        .from('organizations')
        .delete()
        .eq('id', organizationId);

      if (error) {
        console.error('Error deleting organization:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in deleteOrganization:', error);
      return { success: false, error: 'Failed to delete organization' };
    }
  }

  /**
   * Get user's organizations with roles
   */
  async getUserOrganizations(userId: string): Promise<{ data: OrganizationWithUser[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('organizations')
        .select(`
          *,
          user_organizations!inner(
            role,
            created_at,
            user_id
          )
        `)
        .eq('user_organizations.user_id', userId);

      if (error) {
        console.error('Error fetching user organizations:', error);
        return { data: [], error: error.message };
      }

      const organizationsWithUser = (data || []).map((org: any) => ({
        ...org,
        user_role: org.user_organizations[0]?.role || 'user',
        joined_at: new Date(org.user_organizations[0]?.created_at),
        is_default: false // TODO: Implement default organization logic
      }));

      return { data: organizationsWithUser, error: null };
    } catch (error) {
      console.error('Unexpected error in getUserOrganizations:', error);
      return { data: [], error: 'Failed to fetch user organizations' };
    }
  }

  /**
   * Get organization members with their roles
   */
  async getOrganizationMembers(organizationId: string): Promise<{ 
    data: Array<{
      user_id: string;
      email: string;
      full_name: string | null;
      role: string;
      joined_at: Date;
    }>; 
    error: string | null 
  }> {
    try {
      const { data, error } = await this.supabase
        .from('user_organizations')
        .select(`
          user_id,
          role,
          created_at,
          profiles(
            email,
            full_name
          )
        `)
        .eq('organization_id', organizationId);

      if (error) {
        console.error('Error fetching organization members:', error);
        return { data: [], error: error.message };
      }

      const members = (data || []).map((member: any) => ({
        user_id: member.user_id,
        email: member.profiles?.email || 'Unknown',
        full_name: member.profiles?.full_name,
        role: member.role,
        joined_at: new Date(member.created_at)
      }));

      return { data: members, error: null };
    } catch (error) {
      console.error('Unexpected error in getOrganizationMembers:', error);
      return { data: [], error: 'Failed to fetch organization members' };
    }
  }

  /**
   * Search organizations by name
   */
  async searchOrganizations(query: string, limit: number = 10): Promise<{ data: Organization[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('organizations')
        .select('*')
        .ilike('name', `%${query}%`)
        .limit(limit);

      if (error) {
        console.error('Error searching organizations:', error);
        return { data: [], error: error.message };
      }

      const validatedOrganizations = (data || []).map((org: any) => validateOrganization(org));
      return { data: validatedOrganizations, error: null };
    } catch (error) {
      console.error('Unexpected error in searchOrganizations:', error);
      return { data: [], error: 'Failed to search organizations' };
    }
  }

  /**
   * Check organization status and permissions
   */
  async checkOrganizationAccess(
    organizationId: string, 
    userId: string
  ): Promise<{ 
    hasAccess: boolean; 
    role: string | null; 
    organization: Organization | null; 
    error: string | null 
  }> {
    try {
      // Check user membership
      const { data: userOrg, error: userOrgError } = await this.supabase
        .from('user_organizations')
        .select('role')
        .eq('user_id', userId)
        .eq('organization_id', organizationId)
        .single();

      if (userOrgError) {
        return { hasAccess: false, role: null, organization: null, error: 'No access to organization' };
      }

      // Get organization details
      const { data: organization, error: orgError } = await this.getOrganization(organizationId);
      
      if (orgError || !organization) {
        return { hasAccess: false, role: null, organization: null, error: 'Organization not found' };
      }

      // Check if organization is active
      if (!isActiveOrganization(organization)) {
        return { hasAccess: false, role: (userOrg as any)?.role, organization, error: 'Organization is not active' };
      }

      return { 
        hasAccess: true, 
        role: (userOrg as any)?.role, 
        organization, 
        error: null 
      };
    } catch (error) {
      console.error('Unexpected error in checkOrganizationAccess:', error);
      return { hasAccess: false, role: null, organization: null, error: 'Failed to check organization access' };
    }
  }

  /**
   * Update organization settings
   */
  async updateOrganizationSettings(
    organizationId: string,
    settings: Partial<Organization>
  ): Promise<{ success: boolean; error: string | null }> {
    try {
      const allowedSettings = [
        'decimal_places',
        'negative_number_format',
        'date_format',
        'default_language',
        'enabled_languages',
        'features'
      ];

      const filteredSettings = Object.keys(settings)
        .filter(key => allowedSettings.includes(key))
        .reduce((obj: any, key) => {
          obj[key] = (settings as any)[key];
          return obj;
        }, {});

      const { error } = await this.supabase
        .from('organizations')
        .update({
          ...filteredSettings,
          updated_at: new Date()
        })
        .eq('id', organizationId);

      if (error) {
        console.error('Error updating organization settings:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in updateOrganizationSettings:', error);
      return { success: false, error: 'Failed to update organization settings' };
    }
  }

  /**
   * Get organization statistics
   */
  async getOrganizationStats(organizationId: string): Promise<{ 
    data: {
      totalMembers: number;
      totalAccounts: number;
      totalJournalEntries: number;
      lastActivity: Date | null;
    } | null; 
    error: string | null 
  }> {
    try {
      // Get member count
      const { data: members, error: membersError } = await this.supabase
        .from('user_organizations')
        .select('user_id')
        .eq('organization_id', organizationId);

      if (membersError) {
        return { data: null, error: membersError.message };
      }

      // Get account count
      const { data: accounts, error: accountsError } = await this.supabase
        .from('accounts')
        .select('id')
        .eq('organization_id', organizationId);

      if (accountsError) {
        return { data: null, error: accountsError.message };
      }

      // Get journal entry count
      const { data: journalEntries, error: journalError } = await this.supabase
        .from('journal_entries')
        .select('id')
        .eq('organization_id', organizationId);

      if (journalError) {
        return { data: null, error: journalError.message };
      }

      // Get last activity (most recent journal entry)
      const { data: lastEntry, error: lastEntryError } = await this.supabase
        .from('journal_entries')
        .select('created_at')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(1);

      if (lastEntryError) {
        return { data: null, error: lastEntryError.message };
      }

      const stats = {
        totalMembers: members?.length || 0,
        totalAccounts: accounts?.length || 0,
        totalJournalEntries: journalEntries?.length || 0,
        lastActivity: (lastEntry as any)?.[0] ? new Date((lastEntry as any)[0].created_at) : null
      };

      return { data: stats, error: null };
    } catch (error) {
      console.error('Unexpected error in getOrganizationStats:', error);
      return { data: null, error: 'Failed to fetch organization statistics' };
    }
  }

  /**
   * Utility methods for organization management
   */
  
  formatOrganizationCurrency(amount: number, organization: Organization): string {
    return formatCurrency(amount, organization);
  }

  formatOrganizationDate(date: Date, organization: Organization): string {
    return formatDate(date, organization);
  }

  isDateWithinReportingPeriod(date: Date, organization: Organization): boolean {
    return isWithinReportingPeriod(organization, date);
  }

  isOrganizationFeatureEnabled(organization: Organization, feature: keyof Organization['features']): boolean {
    return isFeatureEnabled(organization, feature);
  }

  getOrganizationReportingPeriodDays(organization: Organization): number {
    const startTime = organization.reporting_period_start.getTime();
    const endTime = organization.reporting_period_end.getTime();
    return Math.ceil((endTime - startTime) / (1000 * 60 * 60 * 24));
  }
}

// Singleton instance
export const organizationService = new OrganizationService();