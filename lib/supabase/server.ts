/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: ["security-access-control", "data-reliability"]
 * @standards: ["comprehensive-error-handling", "type-safety"]
 * @last-updated: 2025-01-24
 */

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/supabase';

// =====================================
// SUPABASE SERVER CLIENT CONFIGURATION
// =====================================

export const createSupabaseServerClient = async () => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if you have middleware refreshing
          // user sessions.
        }
      },
    },
  });
};

// =====================================
// SERVER-SIDE AUTHENTICATION UTILITIES
// =====================================

/**
 * Get the current authenticated user on the server
 */
export const getServerUser = async () => {
  const supabase = await createSupabaseServerClient();
  
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      console.error('Error getting server user:', error);
      return null;
    }
    return user;
  } catch (error) {
    console.error('Error in getServerUser:', error);
    return null;
  }
};

/**
 * Get the current session on the server
 */
export const getServerSession = async () => {
  const supabase = await createSupabaseServerClient();
  
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.error('Error getting server session:', error);
      return null;
    }
    return session;
  } catch (error) {
    console.error('Error in getServerSession:', error);
    return null;
  }
};

/**
 * Check if user has permission for a specific action on the server
 */
export const checkServerUserPermission = async (
  organizationId: string,
  requiredRole: 'owner' | 'admin' | 'accountant' | 'viewer'
) => {
  const supabase = await createSupabaseServerClient();
  
  try {
    const user = await getServerUser();
    if (!user) return false;
    
    const { data, error } = await supabase
      .from('user_organizations')
      .select('role')
      .eq('user_id', user.id)
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .single();
    
    if (error || !data) return false;
    
    // Define role hierarchy
    const roleHierarchy = {
      'owner': 4,
      'admin': 3,
      'accountant': 2,
      'viewer': 1,
    };
    
    const userRole = (data as any).role;
    const userRoleLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0;
    const requiredRoleLevel = roleHierarchy[requiredRole] || 0;
    
    return userRoleLevel >= requiredRoleLevel;
  } catch (error) {
    console.error('Error checking server user permission:', error);
    return false;
  }
};

/**
 * Get user's organizations on the server
 */
export const getServerUserOrganizations = async () => {
  const supabase = await createSupabaseServerClient();
  
  try {
    const user = await getServerUser();
    if (!user) return { data: null, error: 'User not authenticated' };
    
    const { data, error } = await supabase
      .from('user_organizations')
      .select(`
        organization_id,
        role,
        is_primary,
        organizations (
          id,
          name,
          name_ka,
          business_type,
          default_currency,
          language_preference
        )
      `)
      .eq('user_id', user.id)
      .eq('is_active', true);
    
    if (error) {
      return { data: null, error: error.message };
    }
    
    return { data, error: null };
  } catch (error) {
    console.error('Error getting server user organizations:', error);
    return { data: null, error: 'An unexpected error occurred' };
  }
};

/**
 * Get user's primary organization on the server
 */
export const getServerUserPrimaryOrganization = async () => {
  const organizations = await getServerUserOrganizations();
  
  if (organizations.error || !organizations.data) {
    return { data: null, error: organizations.error };
  }
  
  const primaryOrg = organizations.data.find((org: any) => org.is_primary);
  
  return {
    data: primaryOrg || organizations.data[0] || null,
    error: null,
  };
};

// =====================================
// SERVER-SIDE DATA UTILITIES
// =====================================

/**
 * Create a server client for server actions and API routes
 */
export const getSupabaseServerClient = async () => {
  return await createSupabaseServerClient();
};

/**
 * Handle server-side database operations with error handling
 */
export const handleServerOperation = async <T>(
  operation: () => Promise<{ data: T | null; error: any }>
): Promise<{ data: T | null; error: string | null }> => {
  try {
    const result = await operation();
    
    if (result.error) {
      return { data: null, error: result.error.message || 'Database operation failed' };
    }
    
    return { data: result.data, error: null };
  } catch (error) {
    console.error('Server operation error:', error);
    return { data: null, error: 'An unexpected error occurred' };
  }
};

/**
 * Validate organization access for server operations
 */
export const validateOrganizationAccess = async (
  organizationId: string,
  requiredRole: 'owner' | 'admin' | 'accountant' | 'viewer' = 'viewer'
): Promise<{ hasAccess: boolean; user: any; error?: string }> => {
  const user = await getServerUser();
  
  if (!user) {
    return { hasAccess: false, user: null, error: 'User not authenticated' };
  }
  
  const hasPermission = await checkServerUserPermission(organizationId, requiredRole);
  
  if (!hasPermission) {
    return { hasAccess: false, user, error: 'Insufficient permissions' };
  }
  
  return { hasAccess: true, user };
};

export default createSupabaseServerClient;

// Export alias for backward compatibility
export { createSupabaseServerClient as createServerSupabaseClient };