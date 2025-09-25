/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

interface SessionState {
  userId?: string;
  organizationId?: string;
  currentPage?: string;
  selectedAccounts?: string[];
  filterPreferences?: Record<string, any>;
  temporaryData?: Record<string, any>;
  lastActivity?: number;
  sessionId: string;
}

interface UseSessionSyncOptions {
  storageKey?: string;
  syncInterval?: number;
  maxInactivityTime?: number;
  enableBroadcast?: boolean;
  onStateChanged?: (state: SessionState) => void;
  onSessionExpired?: () => void;
}

interface SessionSyncReturn {
  sessionState: SessionState;
  updateSessionState: (updates: Partial<SessionState>) => void;
  clearSessionState: () => void;
  isSessionActive: boolean;
  lastSyncTime: number | null;
  connectedTabs: number;
  syncStatus: 'idle' | 'syncing' | 'error';
}

/**
 * Hook for session state synchronization across browser tabs and windows
 * Manages session data, tab coordination, and automatic cleanup
 */
export function useSessionSync(options: UseSessionSyncOptions = {}): SessionSyncReturn {
  const {
    storageKey = 'accounting-session-state',
    syncInterval = 5000, // 5 seconds
    maxInactivityTime = 1800000, // 30 minutes
    enableBroadcast = true,
    onStateChanged,
    onSessionExpired
  } = options;

  const queryClient = useQueryClient();
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef<string>(generateSessionId());
  const lastHeartbeatRef = useRef<number>(Date.now());

  const [sessionState, setSessionState] = useState<SessionState>(() => {
    const stored = loadSessionState(storageKey);
    return {
      ...stored,
      sessionId: sessionIdRef.current,
      lastActivity: Date.now()
    };
  });

  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);
  const [connectedTabs, setConnectedTabs] = useState(1);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');

  // Generate unique session ID
  function generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Load session state from localStorage
  function loadSessionState(key: string): Partial<SessionState> {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Check if session is expired
        if (parsed.lastActivity && Date.now() - parsed.lastActivity > maxInactivityTime) {
          localStorage.removeItem(key);
          return {};
        }
        return parsed;
      }
    } catch (error) {
      console.error('Failed to load session state:', error);
    }
    return {};
  }

  // Save session state to localStorage
  function saveSessionState(state: SessionState, key: string): void {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error('Failed to save session state:', error);
    }
  }

  // Update session state
  const updateSessionState = useCallback((updates: Partial<SessionState>) => {
    const newState: SessionState = {
      ...sessionState,
      ...updates,
      lastActivity: Date.now(),
      sessionId: sessionIdRef.current
    };

    setSessionState(newState);
    saveSessionState(newState, storageKey);

    // Broadcast changes to other tabs
    if (enableBroadcast && broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'SESSION_UPDATE',
        state: newState,
        senderId: sessionIdRef.current
      });
    }

    onStateChanged?.(newState);
  }, [sessionState, storageKey, enableBroadcast, onStateChanged]);

  // Clear session state
  const clearSessionState = useCallback(() => {
    const clearedState: SessionState = {
      sessionId: sessionIdRef.current,
      lastActivity: Date.now()
    };

    setSessionState(clearedState);
    localStorage.removeItem(storageKey);

    // Broadcast clear to other tabs
    if (enableBroadcast && broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'SESSION_CLEAR',
        senderId: sessionIdRef.current
      });
    }

    // Clear React Query cache
    queryClient.clear();

    onStateChanged?.(clearedState);
  }, [storageKey, enableBroadcast, queryClient, onStateChanged]);

  // Check if session is active
  const isSessionActive = sessionState.lastActivity 
    ? Date.now() - sessionState.lastActivity < maxInactivityTime
    : false;

  // Set up BroadcastChannel for tab communication
  useEffect(() => {
    if (!enableBroadcast || typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(`${storageKey}-sync`);
    broadcastChannelRef.current = channel;

    channel.onmessage = (event) => {
      const { type, state, senderId } = event.data;
      
      // Ignore messages from this tab
      if (senderId === sessionIdRef.current) return;

      switch (type) {
        case 'SESSION_UPDATE':
          console.log('🔄 Received session update from another tab');
          setSessionState(state);
          onStateChanged?.(state);
          break;
          
        case 'SESSION_CLEAR':
          console.log('🧹 Received session clear from another tab');
          clearSessionState();
          break;
          
        case 'HEARTBEAT':
          setConnectedTabs(prev => Math.max(prev, event.data.tabCount || 1));
          break;
          
        case 'TAB_CLOSED':
          setConnectedTabs(prev => Math.max(1, prev - 1));
          break;
      }
    };

    // Send initial heartbeat
    channel.postMessage({
      type: 'HEARTBEAT',
      senderId: sessionIdRef.current,
      tabCount: 1
    });

    return () => {
      channel.postMessage({
        type: 'TAB_CLOSED',
        senderId: sessionIdRef.current
      });
      channel.close();
      broadcastChannelRef.current = null;
    };
  }, [enableBroadcast, storageKey, onStateChanged, clearSessionState]);

  // Set up periodic sync and cleanup
  useEffect(() => {
    const syncAndCleanup = () => {
      setSyncStatus('syncing');
      
      try {
        // Update last activity
        const now = Date.now();
        lastHeartbeatRef.current = now;
        
        // Check for session expiration
        if (!isSessionActive) {
          console.warn('⏰ Session expired due to inactivity');
          clearSessionState();
          onSessionExpired?.();
          setSyncStatus('error');
          return;
        }

        // Update activity timestamp
        updateSessionState({ lastActivity: now });

        // Send heartbeat to other tabs
        if (enableBroadcast && broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            type: 'HEARTBEAT',
            senderId: sessionIdRef.current,
            tabCount: connectedTabs
          });
        }

        setLastSyncTime(now);
        setSyncStatus('idle');
        
      } catch (error) {
        console.error('Session sync error:', error);
        setSyncStatus('error');
      }
    };

    // Initial sync
    syncAndCleanup();

    // Set up interval
    syncIntervalRef.current = setInterval(syncAndCleanup, syncInterval);

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, [syncInterval, isSessionActive, clearSessionState, onSessionExpired, updateSessionState, enableBroadcast, connectedTabs]);

  // Handle page visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Tab became visible, refresh session state
        const stored = loadSessionState(storageKey);
        if (stored && Object.keys(stored).length > 0) {
          setSessionState(prev => ({
            ...prev,
            ...stored,
            sessionId: sessionIdRef.current,
            lastActivity: Date.now()
          }));
        }
      } else {
        // Tab hidden, update last activity
        updateSessionState({ lastActivity: Date.now() });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [storageKey, updateSessionState]);

  // Handle beforeunload (page refresh/close)
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Save final state before tab closes
      updateSessionState({ lastActivity: Date.now() });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [updateSessionState]);

  // Handle storage events (for non-BroadcastChannel browsers)
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue) {
        try {
          const newState = JSON.parse(event.newValue);
          if (newState.sessionId !== sessionIdRef.current) {
            setSessionState(newState);
            onStateChanged?.(newState);
          }
        } catch (error) {
          console.error('Failed to parse storage event:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [storageKey, onStateChanged]);

  return {
    sessionState,
    updateSessionState,
    clearSessionState,
    isSessionActive,
    lastSyncTime,
    connectedTabs,
    syncStatus
  };
}

/**
 * Hook for managing user activity tracking
 * Automatically updates session state based on user interactions
 */
export function useActivityTracker(sessionSync: SessionSyncReturn) {
  const { updateSessionState } = sessionSync;
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    const updateActivity = () => {
      const now = Date.now();
      // Throttle updates to prevent excessive state changes
      if (now - lastActivityRef.current > 10000) { // 10 seconds
        lastActivityRef.current = now;
        updateSessionState({ lastActivity: now });
      }
    };

    // Track various user activities
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.addEventListener(event, updateActivity, { passive: true });
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, updateActivity);
      });
    };
  }, [updateSessionState]);
}

/**
 * Hook for session-based cache management
 * Automatically invalidates React Query caches based on session changes
 */
export function useSessionCacheManager(sessionState: SessionState) {
  const queryClient = useQueryClient();
  const previousOrgIdRef = useRef<string | undefined>(sessionState.organizationId);

  useEffect(() => {
    // If organization changed, invalidate all organization-specific queries
    if (previousOrgIdRef.current !== sessionState.organizationId) {
      console.log('🗄️ Organization changed, invalidating caches');
      
      // Invalidate organization-specific query keys
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      
      previousOrgIdRef.current = sessionState.organizationId;
    }
  }, [sessionState.organizationId, queryClient]);
}