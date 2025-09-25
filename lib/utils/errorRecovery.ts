/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [clarity-over-complexity, data-reliability]
 * @standards: [type-safety, comprehensive-error-handling, <500ms response time]
 * @last-updated: 2024-12-20
 */

'use client';

import { Component, ReactNode, ErrorInfo, createContext, useContext, useState, useCallback, createElement } from 'react';
import { QueryClient } from '@tanstack/react-query';

/**
 * Error types for the accounting application
 */
export enum ErrorType {
  NETWORK = 'network',
  VALIDATION = 'validation',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  BUSINESS_LOGIC = 'business_logic',
  CALCULATION = 'calculation',
  DATA_INTEGRITY = 'data_integrity',
  SYSTEM = 'system',
  UNKNOWN = 'unknown',
}

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export interface ErrorDetails {
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  code?: string | undefined;
  timestamp: Date;
  userId?: string | undefined;
  organizationId?: string | undefined;
  context?: Record<string, unknown> | undefined;
  stack?: string | undefined;
  recoverable: boolean;
}

export interface ErrorRecoveryAction {
  label: string;
  action: () => void | Promise<void>;
  primary?: boolean;
}

/**
 * Error context for managing application errors
 */
interface ErrorContextValue {
  errors: ErrorDetails[];
  reportError: (error: Error | ErrorDetails, context?: Record<string, unknown>) => void;
  clearError: (index: number) => void;
  clearAllErrors: () => void;
  getErrorsByType: (type: ErrorType) => ErrorDetails[];
  getErrorsBySeverity: (severity: ErrorSeverity) => ErrorDetails[];
}

const ErrorContext = createContext<ErrorContextValue | null>(null);

/**
 * Error provider component
 */
export function ErrorProvider({ children }: { children: ReactNode }) {
  const [errors, setErrors] = useState<ErrorDetails[]>([]);

  const reportError = useCallback((error: Error | ErrorDetails, context?: Record<string, unknown>) => {
    const errorDetails: ErrorDetails = isErrorDetails(error) ? error : {
      type: classifyError(error),
      severity: determineSeverity(error),
      message: error.message,
      timestamp: new Date(),
      context: context || undefined,
      stack: error.stack || undefined,
      recoverable: isRecoverable(error),
    };

    setErrors(prev => [...prev, errorDetails]);

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Application Error:', errorDetails);
    }

    // Report to external service in production
    if (process.env.NODE_ENV === 'production') {
      reportToExternalService(errorDetails);
    }
  }, []);

  const clearError = useCallback((index: number) => {
    setErrors(prev => prev.filter((_, i) => i !== index));
  }, []);

  const clearAllErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const getErrorsByType = useCallback((type: ErrorType) => {
    return errors.filter(error => error.type === type);
  }, [errors]);

  const getErrorsBySeverity = useCallback((severity: ErrorSeverity) => {
    return errors.filter(error => error.severity === severity);
  }, [errors]);

  return createElement(
    ErrorContext.Provider,
    {
      value: {
        errors,
        reportError,
        clearError,
        clearAllErrors,
        getErrorsByType,
        getErrorsBySeverity,
      }
    },
    children
  );
}

export function useErrorHandler() {
  const context = useContext(ErrorContext);
  if (!context) {
    throw new Error('useErrorHandler must be used within an ErrorProvider');
  }
  return context;
}

/**
 * React Error Boundary Component
 */
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, errorInfo: ErrorInfo, retry: () => void) => ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  isolate?: boolean; // Whether to isolate this boundary from parent boundaries
  level?: 'page' | 'section' | 'component';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private retryTimeoutId: NodeJS.Timeout | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    });

    // Report error
    this.props.onError?.(error, errorInfo);

    // Log error details
    console.error('React Error Boundary caught an error:', error, errorInfo);

    // Classify and report the error
    const errorDetails: ErrorDetails = {
      type: ErrorType.SYSTEM,
      severity: ErrorSeverity.HIGH,
      message: error.message,
      timestamp: new Date(),
      context: { errorInfo },
      stack: error.stack || undefined,
      recoverable: true,
    };

    // Report to external service
    reportToExternalService(errorDetails);
  }

  override componentWillUnmount() {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }
  }

  retry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  override render() {
    if (this.state.hasError && this.state.error && this.state.errorInfo) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.state.errorInfo, this.retry);
      }

      // Return simple error message without complex JSX
      return createElement('div', 
        { 
          style: { 
            padding: '20px', 
            textAlign: 'center',
            backgroundColor: '#fee',
            border: '1px solid #fcc',
            borderRadius: '4px',
            margin: '20px'
          } 
        },
        createElement('h3', {}, 'Something went wrong'),
        createElement('p', {}, this.state.error.message),
        createElement('button', 
          { 
            onClick: this.retry,
            style: {
              padding: '8px 16px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }
          }, 
          'Try Again'
        )
      );
    }

    return this.props.children;
  }
}

/**
 * Recovery strategies
 */
export class RecoveryManager {
  constructor(private queryClient: QueryClient) {}

  /**
   * Recover from network errors
   */
  async recoverFromNetworkError(queryKey: unknown[]) {
    // Clear failed queries and retry
    await this.queryClient.invalidateQueries({ queryKey });
    await this.queryClient.refetchQueries({ queryKey, type: 'active' });
  }

  /**
   * Recover from authentication errors
   */
  async recoverFromAuthError() {
    // Clear all cached data and redirect to login
    this.queryClient.clear();
    
    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  /**
   * Recover from data integrity errors
   */
  async recoverFromDataIntegrityError(organizationId: string) {
    // Invalidate all organization data and refetch
    await this.queryClient.invalidateQueries({
      predicate: (query) => {
        const queryKey = query.queryKey;
        return Array.isArray(queryKey) && queryKey.includes(organizationId);
      },
    });
  }

  /**
   * Graceful degradation for critical errors
   */
  enableGracefulDegradation() {
    // Switch to offline mode with cached data
    this.queryClient.setDefaultOptions({
      queries: {
        networkMode: 'offlineFirst',
        retry: false,
      },
      mutations: {
        networkMode: 'offlineFirst',
        retry: false,
      },
    });
  }

  /**
   * Auto-recovery mechanism
   */
  setupAutoRecovery() {
    // Monitor network status
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        // Re-enable network requests when back online
        this.queryClient.setDefaultOptions({
          queries: {
            networkMode: 'online',
          },
          mutations: {
            networkMode: 'online',
          },
        });
        
        // Refetch all active queries
        this.queryClient.refetchQueries({ type: 'active' });
      });

      window.addEventListener('offline', () => {
        // Enable graceful degradation when offline
        this.enableGracefulDegradation();
      });
    }
  }
}

/**
 * Error classification utilities
 */
function classifyError(error: Error): ErrorType {
  const message = error.message.toLowerCase();
  
  if (message.includes('network') || message.includes('fetch')) {
    return ErrorType.NETWORK;
  }
  
  if (message.includes('validation') || message.includes('invalid')) {
    return ErrorType.VALIDATION;
  }
  
  if (message.includes('unauthorized') || message.includes('401')) {
    return ErrorType.AUTHENTICATION;
  }
  
  if (message.includes('forbidden') || message.includes('403')) {
    return ErrorType.AUTHORIZATION;
  }
  
  if (message.includes('balance') || message.includes('debit') || message.includes('credit')) {
    return ErrorType.BUSINESS_LOGIC;
  }
  
  return ErrorType.UNKNOWN;
}

function determineSeverity(error: Error): ErrorSeverity {
  const message = error.message.toLowerCase();
  
  if (message.includes('critical') || message.includes('fatal')) {
    return ErrorSeverity.CRITICAL;
  }
  
  if (message.includes('balance') || message.includes('calculation') || message.includes('integrity')) {
    return ErrorSeverity.HIGH;
  }
  
  if (message.includes('validation') || message.includes('network')) {
    return ErrorSeverity.MEDIUM;
  }
  
  return ErrorSeverity.LOW;
}

function isRecoverable(error: Error): boolean {
  const message = error.message.toLowerCase();
  
  // Network errors are usually recoverable
  if (message.includes('network') || message.includes('fetch')) {
    return true;
  }
  
  // Validation errors are recoverable by fixing input
  if (message.includes('validation')) {
    return true;
  }
  
  // System errors might not be recoverable
  if (message.includes('system') || message.includes('fatal')) {
    return false;
  }
  
  return true;
}

function isErrorDetails(obj: unknown): obj is ErrorDetails {
  return typeof obj === 'object' && obj !== null && 'type' in obj && 'severity' in obj;
}

async function reportToExternalService(error: ErrorDetails) {
  try {
    // In a real application, this would send to an error tracking service
    // like Sentry, Bugsnag, or a custom logging service
    
    if (process.env.NODE_ENV === 'production') {
      await fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(error),
      });
    }
  } catch (reportError) {
    console.error('Failed to report error to external service:', reportError);
  }
}

/**
 * Hook for handling async errors
 */
export function useAsyncErrorHandler() {
  const { reportError } = useErrorHandler();
  
  return useCallback((error: Error, context?: Record<string, unknown>) => {
    reportError(error, context);
  }, [reportError]);
}

/**
 * Higher-order component for wrapping components with error boundaries
 */
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<ErrorBoundaryProps, 'children'>
) {
  return function WrappedComponent(props: P) {
    return createElement(
      ErrorBoundary,
      { ...errorBoundaryProps, children: createElement(Component, props) }
    );
  };
}

// Export recovery manager factory
export function createRecoveryManager(queryClient: QueryClient) {
  const recoveryManager = new RecoveryManager(queryClient);
  recoveryManager.setupAutoRecovery();
  return recoveryManager;
}