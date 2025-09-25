/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: Type safety, Role-based access control
 * @last-updated: 2025-09-23
 */

import { z } from 'zod';

// User role definitions for role-based access control
export const USER_ROLES = {
  ADMIN: 'admin',
  ACCOUNTANT: 'accountant', 
  USER: 'user'
} as const;

export const LANGUAGE_OPTIONS = {
  ENGLISH: 'en',
  GEORGIAN: 'ka'
} as const;

// Zod schema for user profile validation
export const userProfileSchema = z.object({
  id: z.string().uuid('Invalid user ID format'),
  email: z.string()
    .email('Invalid email format')
    .max(255, 'Email too long'),
  full_name: z.string()
    .min(1, 'Full name is required')
    .max(255, 'Full name too long')
    .optional(),
  role: z.enum([USER_ROLES.ADMIN, USER_ROLES.ACCOUNTANT, USER_ROLES.USER])
    .default(USER_ROLES.USER),
  language_preference: z.enum([LANGUAGE_OPTIONS.ENGLISH, LANGUAGE_OPTIONS.GEORGIAN])
    .default(LANGUAGE_OPTIONS.ENGLISH),
  functional_currency: z.string()
    .length(3, 'Currency code must be 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be uppercase letters')
    .default('USD'),
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date())
});

// Create user input schema (for registration/profile creation)
export const createUserProfileSchema = userProfileSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
});

// Update user input schema (for profile updates)
export const updateUserProfileSchema = userProfileSchema.partial().omit({
  id: true,
  created_at: true
}).extend({
  updated_at: z.date().default(() => new Date())
});

// User permissions based on role
export const USER_PERMISSIONS = {
  [USER_ROLES.ADMIN]: [
    'organization:create',
    'organization:update',
    'organization:delete',
    'user:invite',
    'user:remove',
    'user:update_roles',
    // Admin-only destructive or global settings
    'accounts:delete',
    'journal_entries:delete',
    'settings:update',
    'translations:manage'
  ],
  [USER_ROLES.ACCOUNTANT]: [
    'accounts:create',
    'accounts:update',
    'journal_entries:create',
    'journal_entries:update',
    'journal_entries:post',
    'reports:generate',
    'reports:export',
    'employees:manage',
    'assets:manage',
    'depreciation:calculate'
  ],
  [USER_ROLES.USER]: [
    'accounts:view',
    'journal_entries:view',
    'reports:view',
    'employees:view',
    'assets:view'
  ]
} as const;

// Type definitions derived from Zod schemas
export type UserProfile = z.infer<typeof userProfileSchema>;
export type CreateUserProfileInput = z.infer<typeof createUserProfileSchema>;
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;

// User role and permission types
export type UserRole = typeof USER_ROLES[keyof typeof USER_ROLES];
export type LanguageOption = typeof LANGUAGE_OPTIONS[keyof typeof LANGUAGE_OPTIONS];
export type UserPermission = (typeof USER_PERMISSIONS)[UserRole][number];

// Helper functions for user management
export const hasPermission = (userRole: UserRole | unknown, permission: unknown): boolean => {
  // Validate role and permission inputs defensively
  if (typeof userRole !== 'string') return false;
  if (!Object.values(USER_ROLES).includes(userRole as UserRole)) return false;
  if (typeof permission !== 'string' || permission.length === 0) return false;

  // Build a set of all known permissions (unique) at call time
  const allKnown = new Set<string>(Object.values(USER_PERMISSIONS).flat());

  // Admin has all known permissions without duplicating arrays across roles
  if (userRole === USER_ROLES.ADMIN) {
    return allKnown.has(permission);
  }

  const allowed = USER_PERMISSIONS[userRole as UserRole] as readonly string[];
  return Array.isArray(allowed) ? allowed.includes(permission) : false;
};

export const isAdmin = (userRole: UserRole): boolean => {
  return userRole === USER_ROLES.ADMIN;
};

export const isAccountant = (userRole: UserRole): boolean => {
  return userRole === USER_ROLES.ACCOUNTANT;
};

export const canManageAccounts = (userRole: UserRole): boolean => {
  return hasPermission(userRole, 'accounts:create') || 
         hasPermission(userRole, 'accounts:update');
};

export const canPostJournalEntries = (userRole: UserRole): boolean => {
  return hasPermission(userRole, 'journal_entries:post');
};

export const canGenerateReports = (userRole: UserRole): boolean => {
  return hasPermission(userRole, 'reports:generate');
};

// Validation helper functions
export const validateUserProfile = (data: unknown): UserProfile => {
  return userProfileSchema.parse(data);
};

export const validateCreateUserProfile = (data: unknown): CreateUserProfileInput => {
  return createUserProfileSchema.parse(data);
};

export const validateUpdateUserProfile = (data: unknown): UpdateUserProfileInput => {
  return updateUserProfileSchema.parse(data);
};

// User session information
export const userSessionSchema = z.object({
  user_id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum([USER_ROLES.ADMIN, USER_ROLES.ACCOUNTANT, USER_ROLES.USER]),
  organization_id: z.string().uuid().optional(),
  language_preference: z.enum([LANGUAGE_OPTIONS.ENGLISH, LANGUAGE_OPTIONS.GEORGIAN]),
  permissions: z.array(z.string()),
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_at: z.date()
});

export type UserSession = z.infer<typeof userSessionSchema>;

// Default user profile for new users
export const DEFAULT_USER_PROFILE: Partial<CreateUserProfileInput> = {
  role: USER_ROLES.USER,
  language_preference: LANGUAGE_OPTIONS.ENGLISH,
  functional_currency: 'USD'
};