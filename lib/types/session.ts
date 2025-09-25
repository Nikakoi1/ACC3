/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend|backend
 * @principles: Security & Access Control, Data Reliability
 * @standards: Session management, Authentication security
 * @last-updated: 2025-09-22
 */

import { z } from 'zod';

// Session status
export const SESSION_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  EXPIRED: 'expired',
  TERMINATED: 'terminated'
} as const;

// Session types
export const SESSION_TYPES = {
  WEB: 'web',
  MOBILE: 'mobile',
  API: 'api',
  SYSTEM: 'system'
} as const;

// Activity types for tracking
export const ACTIVITY_TYPES = {
  LOGIN: 'login',
  LOGOUT: 'logout',
  PAGE_VIEW: 'page_view',
  JOURNAL_ENTRY: 'journal_entry',
  REPORT_GENERATION: 'report_generation',
  ACCOUNT_CREATION: 'account_creation',
  USER_MANAGEMENT: 'user_management',
  SETTINGS_CHANGE: 'settings_change',
  DATA_EXPORT: 'data_export',
  AI_INTERACTION: 'ai_interaction',
  ERROR_OCCURRED: 'error_occurred'
} as const;

// User session schema
export const userSessionSchema = z.object({
  id: z.string().uuid('Invalid session ID format'),
  user_id: z.string().uuid('Invalid user ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Session identification
  session_token: z.string()
    .min(32, 'Session token too short')
    .max(255, 'Session token too long'),
  refresh_token: z.string()
    .min(32, 'Refresh token too short')
    .max(255, 'Refresh token too long')
    .optional(),
  
  // Session metadata
  session_type: z.enum([
    SESSION_TYPES.WEB,
    SESSION_TYPES.MOBILE,
    SESSION_TYPES.API,
    SESSION_TYPES.SYSTEM
  ]).default(SESSION_TYPES.WEB),
  status: z.enum([
    SESSION_STATUS.ACTIVE,
    SESSION_STATUS.INACTIVE,
    SESSION_STATUS.EXPIRED,
    SESSION_STATUS.TERMINATED
  ]).default(SESSION_STATUS.ACTIVE),
  
  // Device and browser information
  user_agent: z.string()
    .max(1000, 'User agent too long')
    .optional(),
  ip_address: z.string()
    .regex(/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/, 'Invalid IP address')
    .optional(),
  device_type: z.string()
    .max(50, 'Device type too long')
    .optional(),
  browser_name: z.string()
    .max(50, 'Browser name too long')
    .optional(),
  browser_version: z.string()
    .max(20, 'Browser version too long')
    .optional(),
  operating_system: z.string()
    .max(50, 'Operating system too long')
    .optional(),
  
  // Geolocation (optional)
  country: z.string()
    .length(2, 'Country code must be 2 characters')
    .regex(/^[A-Z]{2}$/, 'Country code must be uppercase letters')
    .optional(),
  city: z.string()
    .max(100, 'City name too long')
    .optional(),
  timezone: z.string()
    .max(50, 'Timezone too long')
    .optional(),
  
  // Session timing
  created_at: z.date().default(() => new Date()),
  updated_at: z.date().default(() => new Date()),
  last_activity_at: z.date().default(() => new Date()),
  expires_at: z.date(),
  
  // Session termination
  terminated_at: z.date().optional(),
  termination_reason: z.enum([
    'user_logout',
    'session_timeout',
    'admin_termination',
    'security_violation',
    'token_refresh',
    'system_maintenance'
  ]).optional(),
  
  // Security flags
  is_suspicious: z.boolean().default(false),
  failed_attempts: z.number().int().min(0).default(0),
  requires_mfa: z.boolean().default(false),
  mfa_verified_at: z.date().optional(),
  
  // Activity tracking
  page_views: z.number().int().min(0).default(0),
  actions_performed: z.number().int().min(0).default(0),
  total_duration_minutes: z.number().min(0).default(0)
}).refine(
  (data) => data.expires_at > data.created_at,
  {
    message: 'Session expiry date must be after creation date',
    path: ['expires_at']
  }
).refine(
  (data) => {
    if (data.terminated_at) {
      return data.terminated_at >= data.created_at;
    }
    return true;
  },
  {
    message: 'Session termination date must be after creation date',
    path: ['terminated_at']
  }
);

// User activity schema
export const userActivitySchema = z.object({
  id: z.string().uuid('Invalid activity ID format'),
  session_id: z.string().uuid('Invalid session ID'),
  user_id: z.string().uuid('Invalid user ID'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Activity details
  activity_type: z.enum([
    ACTIVITY_TYPES.LOGIN,
    ACTIVITY_TYPES.LOGOUT,
    ACTIVITY_TYPES.PAGE_VIEW,
    ACTIVITY_TYPES.JOURNAL_ENTRY,
    ACTIVITY_TYPES.REPORT_GENERATION,
    ACTIVITY_TYPES.ACCOUNT_CREATION,
    ACTIVITY_TYPES.USER_MANAGEMENT,
    ACTIVITY_TYPES.SETTINGS_CHANGE,
    ACTIVITY_TYPES.DATA_EXPORT,
    ACTIVITY_TYPES.AI_INTERACTION,
    ACTIVITY_TYPES.ERROR_OCCURRED
  ]),
  description: z.string()
    .max(1000, 'Activity description too long'),
  
  // Context information
  page_url: z.string()
    .url('Invalid page URL')
    .optional(),
  page_title: z.string()
    .max(255, 'Page title too long')
    .optional(),
  referrer_url: z.string()
    .url('Invalid referrer URL')
    .optional(),
  
  // Related entities
  related_entity_type: z.enum([
    'journal_entry',
    'account',
    'report',
    'user',
    'organization',
    'transaction',
    'conversation'
  ]).optional(),
  related_entity_id: z.string().uuid().optional(),
  
  // Activity metadata
  metadata: z.record(z.string(), z.any()).default({}),
  duration_ms: z.number().int().min(0).optional(),
  
  // System information
  ip_address: z.string()
    .regex(/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/, 'Invalid IP address')
    .optional(),
  user_agent: z.string().max(1000).optional(),
  
  // Timestamp
  created_at: z.date().default(() => new Date())
});

// Session analytics schema
export const sessionAnalyticsSchema = z.object({
  id: z.string().uuid('Invalid analytics ID format'),
  organization_id: z.string().uuid('Invalid organization ID'),
  
  // Time period
  period_start: z.date(),
  period_end: z.date(),
  
  // Session metrics
  total_sessions: z.number().int().min(0).default(0),
  unique_users: z.number().int().min(0).default(0),
  active_sessions: z.number().int().min(0).default(0),
  average_session_duration_minutes: z.number().min(0).default(0),
  bounce_rate: z.number().min(0).max(1).default(0),
  
  // Device breakdown
  device_breakdown: z.record(z.string(), z.number()).default({}),
  browser_breakdown: z.record(z.string(), z.number()).default({}),
  os_breakdown: z.record(z.string(), z.number()).default({}),
  
  // Geographic breakdown
  country_breakdown: z.record(z.string(), z.number()).default({}),
  timezone_breakdown: z.record(z.string(), z.number()).default({}),
  
  // Activity metrics
  total_page_views: z.number().int().min(0).default(0),
  total_actions: z.number().int().min(0).default(0),
  most_visited_pages: z.array(z.object({
    page_url: z.string(),
    page_title: z.string(),
    view_count: z.number().int()
  })).default([]),
  
  // Popular activities
  activity_breakdown: z.record(z.string(), z.number()).default({}),
  
  // Security metrics
  suspicious_sessions: z.number().int().min(0).default(0),
  failed_login_attempts: z.number().int().min(0).default(0),
  mfa_usage_rate: z.number().min(0).max(1).default(0),
  
  // Peak usage times
  peak_hours: z.array(z.object({
    hour: z.number().int().min(0).max(23),
    session_count: z.number().int()
  })).default([]),
  
  // System fields
  created_at: z.date().default(() => new Date()),
  calculated_at: z.date().default(() => new Date())
}).refine(
  (data) => data.period_end >= data.period_start,
  {
    message: 'Period end date must be on or after start date',
    path: ['period_end']
  }
);

// Create schemas
export const createUserSessionSchema = userSessionSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  last_activity_at: true,
  terminated_at: true,
  termination_reason: true,
  page_views: true,
  actions_performed: true,
  total_duration_minutes: true
});

export const updateUserSessionSchema = userSessionSchema.partial().omit({
  id: true,
  user_id: true,
  organization_id: true,
  session_token: true,
  created_at: true
}).extend({
  updated_at: z.date().default(() => new Date()),
  last_activity_at: z.date().default(() => new Date())
});

export const createUserActivitySchema = userActivitySchema.omit({
  id: true,
  created_at: true
});

export const createSessionAnalyticsSchema = sessionAnalyticsSchema.omit({
  id: true,
  created_at: true,
  calculated_at: true
});

// Type definitions
export type UserSession = z.infer<typeof userSessionSchema>;
export type UserActivity = z.infer<typeof userActivitySchema>;
export type SessionAnalytics = z.infer<typeof sessionAnalyticsSchema>;
export type CreateUserSessionInput = z.infer<typeof createUserSessionSchema>;
export type UpdateUserSessionInput = z.infer<typeof updateUserSessionSchema>;
export type CreateUserActivityInput = z.infer<typeof createUserActivitySchema>;
export type CreateSessionAnalyticsInput = z.infer<typeof createSessionAnalyticsSchema>;

// Session types
export type SessionStatus = typeof SESSION_STATUS[keyof typeof SESSION_STATUS];
export type SessionType = typeof SESSION_TYPES[keyof typeof SESSION_TYPES];
export type ActivityType = typeof ACTIVITY_TYPES[keyof typeof ACTIVITY_TYPES];

// Helper interfaces
export interface SessionSummary {
  session_id: string;
  user_id: string;
  status: SessionStatus;
  duration_minutes: number;
  page_views: number;
  actions_performed: number;
  last_activity: Date;
  device_info: string;
}

export interface ActivitySummary {
  activity_type: ActivityType;
  count: number;
  last_occurrence: Date;
  average_duration_ms?: number;
}

// Helper functions
export const isActiveSession = (session: UserSession): boolean => {
  return session.status === SESSION_STATUS.ACTIVE && 
         session.expires_at > new Date();
};

export const isExpiredSession = (session: UserSession): boolean => {
  return session.expires_at <= new Date() || 
         session.status === SESSION_STATUS.EXPIRED;
};

export const isTerminatedSession = (session: UserSession): boolean => {
  return session.status === SESSION_STATUS.TERMINATED;
};

export const isSuspiciousSession = (session: UserSession): boolean => {
  return session.is_suspicious || session.failed_attempts > 3;
};

export const getSessionDuration = (session: UserSession): number => {
  const endTime = session.terminated_at || session.last_activity_at;
  return Math.round((endTime.getTime() - session.created_at.getTime()) / 60000);
};

export const generateSessionToken = (): string => {
  // In a real implementation, use crypto.randomBytes or similar
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

export const generateRefreshToken = (): string => {
  // In a real implementation, use crypto.randomBytes or similar
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

export const calculateSessionExpiry = (
  sessionType: SessionType = SESSION_TYPES.WEB,
  rememberMe = false
): Date => {
  const now = new Date();
  const hours = rememberMe ? 720 : // 30 days
                sessionType === SESSION_TYPES.API ? 24 : // 1 day
                sessionType === SESSION_TYPES.MOBILE ? 168 : // 7 days
                8; // 8 hours for web
  
  return new Date(now.getTime() + hours * 60 * 60 * 1000);
};

export const parseUserAgent = (userAgent: string): {
  browser_name?: string;
  browser_version?: string;
  operating_system?: string;
  device_type?: string;
} => {
  // Simplified user agent parsing - in production use a proper library
  const result: any = {};
  
  if (userAgent.includes('Chrome')) {
    result.browser_name = 'Chrome';
    const match = userAgent.match(/Chrome\/([0-9.]+)/);
    if (match && match[1]) result.browser_version = match[1].split('.')[0];
  } else if (userAgent.includes('Firefox')) {
    result.browser_name = 'Firefox';
    const match = userAgent.match(/Firefox\/([0-9.]+)/);
    if (match && match[1]) result.browser_version = match[1].split('.')[0];
  } else if (userAgent.includes('Safari')) {
    result.browser_name = 'Safari';
    const match = userAgent.match(/Version\/([0-9.]+)/);
    if (match && match[1]) result.browser_version = match[1].split('.')[0];
  }
  
  if (userAgent.includes('Windows')) {
    result.operating_system = 'Windows';
  } else if (userAgent.includes('Mac')) {
    result.operating_system = 'macOS';
  } else if (userAgent.includes('Linux')) {
    result.operating_system = 'Linux';
  } else if (userAgent.includes('Android')) {
    result.operating_system = 'Android';
  } else if (userAgent.includes('iOS')) {
    result.operating_system = 'iOS';
  }
  
  if (userAgent.includes('Mobile') || userAgent.includes('Android')) {
    result.device_type = 'mobile';
  } else if (userAgent.includes('Tablet') || userAgent.includes('iPad')) {
    result.device_type = 'tablet';
  } else {
    result.device_type = 'desktop';
  }
  
  return result;
};

export const shouldRefreshSession = (session: UserSession): boolean => {
  const now = new Date();
  const timeUntilExpiry = session.expires_at.getTime() - now.getTime();
  const refreshThreshold = 30 * 60 * 1000; // 30 minutes
  
  return isActiveSession(session) && timeUntilExpiry < refreshThreshold;
};

export const createSessionActivity = (
  sessionId: string,
  userId: string,
  organizationId: string,
  activityType: ActivityType,
  description: string,
  metadata?: Record<string, any>
): CreateUserActivityInput => {
  return {
    session_id: sessionId,
    user_id: userId,
    organization_id: organizationId,
    activity_type: activityType,
    description,
    metadata: metadata || {}
  };
};

export const getActivityTypeDisplayName = (activityType: ActivityType): string => {
  const displayNames: Record<ActivityType, string> = {
    [ACTIVITY_TYPES.LOGIN]: 'User Login',
    [ACTIVITY_TYPES.LOGOUT]: 'User Logout',
    [ACTIVITY_TYPES.PAGE_VIEW]: 'Page View',
    [ACTIVITY_TYPES.JOURNAL_ENTRY]: 'Journal Entry',
    [ACTIVITY_TYPES.REPORT_GENERATION]: 'Report Generation',
    [ACTIVITY_TYPES.ACCOUNT_CREATION]: 'Account Creation',
    [ACTIVITY_TYPES.USER_MANAGEMENT]: 'User Management',
    [ACTIVITY_TYPES.SETTINGS_CHANGE]: 'Settings Change',
    [ACTIVITY_TYPES.DATA_EXPORT]: 'Data Export',
    [ACTIVITY_TYPES.AI_INTERACTION]: 'AI Interaction',
    [ACTIVITY_TYPES.ERROR_OCCURRED]: 'Error Occurred'
  };
  return displayNames[activityType];
};

export const filterSessionsByStatus = (
  sessions: UserSession[],
  status: SessionStatus
): UserSession[] => {
  return sessions.filter(s => s.status === status);
};

export const getActiveSessionsForUser = (
  sessions: UserSession[],
  userId: string
): UserSession[] => {
  return sessions.filter(s => 
    s.user_id === userId && 
    isActiveSession(s)
  );
};

export const calculateBounceRate = (sessions: UserSession[]): number => {
  if (sessions.length === 0) return 0;
  
  const bouncedSessions = sessions.filter(s => 
    s.page_views <= 1 && 
    s.actions_performed === 0
  ).length;
  
  return bouncedSessions / sessions.length;
};

export const getSessionsByTimeRange = (
  sessions: UserSession[],
  startDate: Date,
  endDate: Date
): UserSession[] => {
  return sessions.filter(s => 
    s.created_at >= startDate && 
    s.created_at <= endDate
  );
};

export const groupSessionsByHour = (sessions: UserSession[]): Record<number, number> => {
  const hourCounts: Record<number, number> = {};
  
  for (let i = 0; i < 24; i++) {
    hourCounts[i] = 0;
  }
  
  sessions.forEach(session => {
    const hour = session.created_at.getHours();
    if (hourCounts[hour] !== undefined) {
      hourCounts[hour]++;
    }
  });
  
  return hourCounts;
};

export const detectSuspiciousActivity = (
  session: UserSession,
  activities: UserActivity[]
): boolean => {
  // Multiple rapid actions
  const recentActivities = activities.filter(a => 
    a.session_id === session.id &&
    a.created_at > new Date(Date.now() - 5 * 60 * 1000) // Last 5 minutes
  );
  
  if (recentActivities.length > 50) return true;
  
  // Login from different countries in short time
  if (session.failed_attempts > 5) return true;
  
  // Other suspicious patterns can be added here
  return false;
};

export const updateSessionActivity = (
  session: UserSession,
  activityType: ActivityType
): Partial<UpdateUserSessionInput> => {
  const updates: Partial<UpdateUserSessionInput> = {
    last_activity_at: new Date()
  };
  
  if (activityType === ACTIVITY_TYPES.PAGE_VIEW) {
    updates.page_views = (session.page_views || 0) + 1;
  } else if (activityType !== ACTIVITY_TYPES.LOGIN && activityType !== ACTIVITY_TYPES.LOGOUT) {
    updates.actions_performed = (session.actions_performed || 0) + 1;
  }
  
  return updates;
};

// Validation helpers
export const validateUserSession = (data: unknown): UserSession => {
  return userSessionSchema.parse(data);
};

export const validateCreateUserSession = (data: unknown): CreateUserSessionInput => {
  return createUserSessionSchema.parse(data);
};

export const validateUserActivity = (data: unknown): UserActivity => {
  return userActivitySchema.parse(data);
};

export const validateCreateUserActivity = (data: unknown): CreateUserActivityInput => {
  return createUserActivitySchema.parse(data);
};

export const validateSessionAnalytics = (data: unknown): SessionAnalytics => {
  return sessionAnalyticsSchema.parse(data);
};

// Default configurations
export const DEFAULT_SESSION_CONFIG = {
  webSessionHours: 8,
  mobileSessionHours: 168, // 7 days
  apiSessionHours: 24,
  rememberMeHours: 720, // 30 days
  maxFailedAttempts: 5,
  suspiciousActivityThreshold: 50,
  activityTrackingEnabled: true,
  geolocationTrackingEnabled: false
};

export const CRITICAL_ACTIVITIES = [
  ACTIVITY_TYPES.USER_MANAGEMENT,
  ACTIVITY_TYPES.SETTINGS_CHANGE,
  ACTIVITY_TYPES.DATA_EXPORT
];

export const HIGH_FREQUENCY_ACTIVITIES = [
  ACTIVITY_TYPES.PAGE_VIEW,
  ACTIVITY_TYPES.AI_INTERACTION
];