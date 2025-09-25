/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["security-access-control", "clarity-over-complexity"]
 * @standards: ["type-safety", "comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

/**
 * Authentication and authorization types for the accounting application
 * Defines user roles, permissions, and session management
 */

// =====================================
// CORE AUTH TYPES
// =====================================

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  firstNameKa?: string;
  lastNameKa?: string;
  preferredLanguage: 'en' | 'ka';
  avatarUrl?: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile extends User {
  organizations: UserOrganization[];
  currentOrganizationId?: string;
}

// =====================================
// ORGANIZATION & ROLES
// =====================================

export type UserRole = 'admin' | 'accountant' | 'viewer' | 'auditor';

export interface UserOrganization {
  id: string;
  userId: string;
  organizationId: string;
  role: UserRole;
  isActive: boolean;
  joinedAt: string;
  organization: {
    id: string;
    name: string;
    nameKa?: string;
    baseCurrency: string;
    fiscalYearStart: string;
    isActive: boolean;
  };
}

// =====================================
// PERMISSIONS
// =====================================

export type Permission = 
  // Account Management
  | 'accounts:read'
  | 'accounts:create'
  | 'accounts:update'
  | 'accounts:delete'
  
  // Journal Entries
  | 'journal_entries:read'
  | 'journal_entries:create'
  | 'journal_entries:update'
  | 'journal_entries:delete'
  | 'journal_entries:post'
  | 'journal_entries:reverse'
  
  // Employee Management
  | 'employees:read'
  | 'employees:create'
  | 'employees:update'
  | 'employees:delete'
  
  // Salary Management
  | 'salaries:read'
  | 'salaries:create'
  | 'salaries:update'
  | 'salaries:process'
  
  // Asset Management
  | 'assets:read'
  | 'assets:create'
  | 'assets:update'
  | 'assets:delete'
  | 'assets:depreciate'
  
  // Financial Reports
  | 'reports:read'
  | 'reports:generate'
  | 'reports:export'
  
  // Organization Management
  | 'organization:read'
  | 'organization:update'
  | 'organization:settings'
  
  // User Management
  | 'users:read'
  | 'users:invite'
  | 'users:update_roles'
  | 'users:remove'
  
  // System Administration
  | 'system:backup'
  | 'system:restore'
  | 'system:audit_logs';

// Role-based permission mapping
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    // Full access to everything
    'accounts:read', 'accounts:create', 'accounts:update', 'accounts:delete',
    'journal_entries:read', 'journal_entries:create', 'journal_entries:update', 'journal_entries:delete', 'journal_entries:post', 'journal_entries:reverse',
    'employees:read', 'employees:create', 'employees:update', 'employees:delete',
    'salaries:read', 'salaries:create', 'salaries:update', 'salaries:process',
    'assets:read', 'assets:create', 'assets:update', 'assets:delete', 'assets:depreciate',
    'reports:read', 'reports:generate', 'reports:export',
    'organization:read', 'organization:update', 'organization:settings',
    'users:read', 'users:invite', 'users:update_roles', 'users:remove',
    'system:backup', 'system:restore', 'system:audit_logs'
  ],
  
  accountant: [
    // Full accounting operations, limited admin
    'accounts:read', 'accounts:create', 'accounts:update',
    'journal_entries:read', 'journal_entries:create', 'journal_entries:update', 'journal_entries:post', 'journal_entries:reverse',
    'employees:read', 'employees:create', 'employees:update',
    'salaries:read', 'salaries:create', 'salaries:update', 'salaries:process',
    'assets:read', 'assets:create', 'assets:update', 'assets:depreciate',
    'reports:read', 'reports:generate', 'reports:export',
    'organization:read'
  ],
  
  viewer: [
    // Read-only access to most data
    'accounts:read',
    'journal_entries:read',
    'employees:read',
    'salaries:read',
    'assets:read',
    'reports:read', 'reports:generate',
    'organization:read'
  ],
  
  auditor: [
    // Read access plus audit capabilities
    'accounts:read',
    'journal_entries:read',
    'employees:read',
    'salaries:read',
    'assets:read',
    'reports:read', 'reports:generate', 'reports:export',
    'organization:read',
    'system:audit_logs'
  ]
};

// =====================================
// SESSION MANAGEMENT
// =====================================

export interface AuthSession {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  sessionId: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: UserProfile | null;
  session: AuthSession | null;
  error: string | null;
  lastActivity: number;
}

// =====================================
// AUTHENTICATION ACTIONS
// =====================================

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  firstNameKa?: string;
  lastNameKa?: string;
  preferredLanguage?: 'en' | 'ka';
}

export interface ResetPasswordRequest {
  email: string;
}

export interface UpdatePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  firstNameKa?: string;
  lastNameKa?: string;
  preferredLanguage?: 'en' | 'ka';
  phone?: string;
  avatarUrl?: string;
}

// =====================================
// RESPONSE TYPES
// =====================================

export interface AuthResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface LoginResponse extends AuthResponse<AuthSession> {
  redirectTo?: string;
}

export interface RegisterResponse extends AuthResponse<UserProfile> {
  requiresEmailVerification?: boolean;
}

// =====================================
// UTILITY TYPES
// =====================================

export interface AuthContextType {
  state: AuthState;
  login: (credentials: LoginCredentials) => Promise<LoginResponse>;
  register: (credentials: RegisterCredentials) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  resetPassword: (request: ResetPasswordRequest) => Promise<AuthResponse>;
  updatePassword: (request: UpdatePasswordRequest) => Promise<AuthResponse>;
  updateProfile: (request: UpdateProfileRequest) => Promise<AuthResponse>;
  switchOrganization: (organizationId: string) => Promise<AuthResponse>;
  refreshSession: () => Promise<AuthResponse>;
  checkPermission: (permission: Permission) => boolean;
  hasRole: (role: UserRole) => boolean;
  getCurrentOrganization: () => UserOrganization | null;
}

// =====================================
// ERROR TYPES
// =====================================

export class AuthError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export const AUTH_ERROR_CODES = {
  INVALID_CREDENTIALS: 'invalid_credentials',
  EMAIL_NOT_VERIFIED: 'email_not_verified',
  ACCOUNT_LOCKED: 'account_locked',
  SESSION_EXPIRED: 'session_expired',
  INSUFFICIENT_PERMISSIONS: 'insufficient_permissions',
  ORGANIZATION_NOT_FOUND: 'organization_not_found',
  INVALID_TOKEN: 'invalid_token',
  NETWORK_ERROR: 'network_error',
  UNKNOWN_ERROR: 'unknown_error'
} as const;

export type AuthErrorCode = typeof AUTH_ERROR_CODES[keyof typeof AUTH_ERROR_CODES];

// =====================================
// VALIDATION HELPERS
// =====================================

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const isValidPassword = (password: string): boolean => {
  // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
  return passwordRegex.test(password);
};

export const hasPermission = (userRole: UserRole, permission: Permission): boolean => {
  return ROLE_PERMISSIONS[userRole].includes(permission);
};

export const getUserPermissions = (userRole: UserRole): Permission[] => {
  return ROLE_PERMISSIONS[userRole];
};