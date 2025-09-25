/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: ["security-access-control", "data-reliability"]
 * @standards: ["comprehensive-error-handling", "type-safety"]
 * @last-updated: 2025-09-21
 */

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/supabase';

// =====================================
// SUPABASE CLIENT CONFIGURATION
// =====================================

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

// Create the Supabase client for browser use
export const supabaseClient = createBrowserClient<Database>(
  supabaseUrl,
  supabaseAnonKey
);

// =====================================
// AUTHENTICATION UTILITIES
// =====================================

/**
 * Get the current authenticated user
 */
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabaseClient.auth.getUser();
    if (error) {
      console.error('Error getting current user:', error);
      return null;
    }
    return user;
  } catch (error) {
    console.error('Error in getCurrentUser:', error);
    return null;
  }
};

/**
 * Get the current session
 */
export const getCurrentSession = async () => {
  try {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error) {
      console.error('Error getting current session:', error);
      return null;
    }
    return session;
  } catch (error) {
    console.error('Error in getCurrentSession:', error);
    return null;
  }
};

/**
 * Sign out the current user
 */
export const signOut = async () => {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      console.error('Error signing out:', error);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (error) {
    console.error('Error in signOut:', error);
    return { success: false, error: 'An unexpected error occurred' };
  }
};

/**
 * Sign in with email and password
 */
export const signInWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) {
      return { success: false, error: error.message, data: null };
    }
    
    return { success: true, error: null, data };
  } catch (error) {
    console.error('Error in signInWithEmail:', error);
    return { success: false, error: 'An unexpected error occurred', data: null };
  }
};

/**
 * Sign up with email and password
 */
export const signUpWithEmail = async (email: string, password: string, metadata?: any) => {
  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: metadata || {},
      },
    });
    
    if (error) {
      return { success: false, error: error.message, data: null };
    }
    
    return { success: true, error: null, data };
  } catch (error) {
    console.error('Error in signUpWithEmail:', error);
    return { success: false, error: 'An unexpected error occurred', data: null };
  }
};

/**
 * Send password reset email
 */
export const sendPasswordResetEmail = async (email: string) => {
  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    
    if (error) {
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Error in sendPasswordResetEmail:', error);
    return { success: false, error: 'An unexpected error occurred' };
  }
};

/**
 * Update user password
 */
export const updatePassword = async (password: string) => {
  try {
    const { error } = await supabaseClient.auth.updateUser({
      password,
    });
    
    if (error) {
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Error in updatePassword:', error);
    return { success: false, error: 'An unexpected error occurred' };
  }
};

/**
 * Sign in with OAuth provider
 */
export const signInWithOAuth = async (provider: 'google' | 'github') => {
  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    
    if (error) {
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Error in signInWithOAuth:', error);
    return { success: false, error: 'An unexpected error occurred' };
  }
};

// =====================================
// DATA UTILITIES
// =====================================

/**
 * Handle Supabase errors and return user-friendly messages
 */
export const handleSupabaseError = (error: any): string => {
  if (!error) return 'An unknown error occurred';
  
  // Handle authentication errors
  if (error.message?.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  
  if (error.message?.includes('Email not confirmed')) {
    return 'Please check your email and click the confirmation link before signing in.';
  }
  
  if (error.message?.includes('User already registered')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  
  if (error.message?.includes('Password should be at least')) {
    return 'Password must be at least 8 characters long.';
  }
  
  // Handle database errors
  if (error.code === 'PGRST301') {
    return 'You do not have permission to perform this action.';
  }
  
  if (error.code === '23505') {
    return 'This record already exists.';
  }
  
  if (error.code === '23503') {
    return 'Cannot perform this action due to existing related records.';
  }
  
  // Handle network errors
  if (error.message?.includes('Failed to fetch')) {
    return 'Network error. Please check your internet connection and try again.';
  }
  
  // Return the original error message if no specific handling
  return error.message || 'An unexpected error occurred';
};

/**
 * Check if user has permission for a specific action
 */
export const checkUserPermission = async (
  organizationId: string,
  requiredRole: 'owner' | 'admin' | 'accountant' | 'viewer'
) => {
  try {
    const user = await getCurrentUser();
    if (!user) return false;
    
    const { data, error } = await supabaseClient
      .from('user_organizations')
      .select('role')
      .eq('user_id', user.id)
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .single();
    
  if (error || !data) return false;
  const maybe = data as unknown as Partial<{ role: 'owner' | 'admin' | 'accountant' | 'viewer' }>;
  if (typeof maybe.role !== 'string') return false;
    
    // Define role hierarchy
    const roleHierarchy = {
      'owner': 4,
      'admin': 3,
      'accountant': 2,
      'viewer': 1,
    };
    
  const role = maybe.role as 'owner' | 'admin' | 'accountant' | 'viewer';
    const userRoleLevel = roleHierarchy[role] || 0;
    const requiredRoleLevel = roleHierarchy[requiredRole] || 0;
    
    return userRoleLevel >= requiredRoleLevel;
  } catch (error) {
    console.error('Error checking user permission:', error);
    return false;
  }
};

/**
 * Set up real-time subscription for data changes
 */
export const subscribeToDataChanges = (
  table: string,
  callback: (payload: any) => void,
  filter?: string
) => {
  const channel = supabaseClient.channel(`public:${table}`);

  const params: { event: '*'; schema: 'public'; table: string; filter?: string } = {
    event: '*',
    schema: 'public',
    table: table,
  };
  if (filter) params.filter = filter;

  channel.on('postgres_changes', params, callback).subscribe();
  
  return () => {
    supabaseClient.removeChannel(channel);
  };
};

// =====================================
// ORGANIZATION UTILITIES
// =====================================

/**
 * Get user's organizations
 */
export const getUserOrganizations = async () => {
  try {
    const user = await getCurrentUser();
    if (!user) return { data: null, error: 'User not authenticated' };
    
    const { data, error } = await supabaseClient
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
      return { data: null, error: handleSupabaseError(error) };
    }
    
    return { data, error: null };
  } catch (error) {
    console.error('Error getting user organizations:', error);
    return { data: null, error: 'An unexpected error occurred' };
  }
};

/**
 * Switch primary organization
 */
export const switchPrimaryOrganization = async (organizationId: string) => {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'User not authenticated' };
    
    // First, set all organizations to non-primary
    await supabaseClient
      .from('user_organizations')
      .update({ is_primary: false })
      .eq('user_id', user.id);
    
    // Then set the selected organization as primary
    const { error } = await supabaseClient
      .from('user_organizations')
      .update({ is_primary: true })
      .eq('user_id', user.id)
      .eq('organization_id', organizationId);
    
    if (error) {
      return { success: false, error: handleSupabaseError(error) };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Error switching primary organization:', error);
    return { success: false, error: 'An unexpected error occurred' };
  }
};