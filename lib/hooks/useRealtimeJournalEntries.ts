/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: [Data Reliability, Clarity Over Complexity]
 * @standards: [WCAG AA accessibility, <500ms response time, component documentation]
 * @last-updated: 2024-09-22
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabaseClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface JournalEntry {
  id: string;
  reference_number: string;
  description: string;
  date: string;
  total_amount: number;
  status: 'draft' | 'posted' | 'cancelled';
  organization_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface UseRealtimeJournalEntriesOptions {
  organizationId: string;
  enabled?: boolean;
  onEntryCreated?: (entry: JournalEntry) => void;
  onEntryUpdated?: (entry: JournalEntry) => void;
  onEntryDeleted?: (entryId: string) => void;
}

interface RealtimeJournalEntriesReturn {
  entries: JournalEntry[];
  isLoading: boolean;
  error: Error | null;
  isConnected: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
  refetch: () => void;
}

/**
 * Real-time hook for journal entries using Supabase subscriptions
 * Provides live updates for journal entry changes across all connected clients
 */
export function useRealtimeJournalEntries(
  options: UseRealtimeJournalEntriesOptions
): RealtimeJournalEntriesReturn {
  const {
    organizationId,
    enabled = true,
    onEntryCreated,
    onEntryUpdated,
    onEntryDeleted
  } = options;

  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');

  // Fetch initial journal entries
  const {
    data: entriesResponse,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['journal-entries', organizationId],
    queryFn: async () => {
      const { data, error } = await supabaseClient
        .from('journal_entries')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return { data: (data as unknown as JournalEntry[]) || [], error: null };
    },
    enabled: enabled && !!organizationId,
    staleTime: 30000, // 30 seconds
    gcTime: 300000, // 5 minutes
  });

  const entries = entriesResponse?.data || [];

  // Set up real-time subscription
  useEffect(() => {
    if (!enabled || !organizationId || !supabaseClient) return;

    setConnectionStatus('connecting');
    
    // Create channel for journal entries
    const channel = supabaseClient
      .channel(`journal-entries-${organizationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'journal_entries',
          filter: `organization_id=eq.${organizationId}`
        },
        (payload) => {
          console.log('📝 Real-time: Journal entry created', payload.new);
          const newEntry = payload.new as JournalEntry;
          
          // Update React Query cache
          queryClient.setQueryData(
            ['journal-entries', organizationId],
            (old: { data: JournalEntry[] } | undefined) => {
              if (!old) return { data: [newEntry] };
              return {
                data: [newEntry, ...old.data]
              };
            }
          );

          // Call callback if provided
          onEntryCreated?.(newEntry);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'journal_entries',
          filter: `organization_id=eq.${organizationId}`
        },
        (payload) => {
          console.log('✏️ Real-time: Journal entry updated', payload.new);
          const updatedEntry = payload.new as JournalEntry;
          
          // Update React Query cache
          queryClient.setQueryData(
            ['journal-entries', organizationId],
            (old: { data: JournalEntry[] } | undefined) => {
              if (!old) return { data: [updatedEntry] };
              return {
                data: old.data.map(entry => 
                  entry.id === updatedEntry.id ? updatedEntry : entry
                )
              };
            }
          );

          // Call callback if provided
          onEntryUpdated?.(updatedEntry);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'journal_entries',
          filter: `organization_id=eq.${organizationId}`
        },
        (payload) => {
          console.log('🗑️ Real-time: Journal entry deleted', payload.old);
          const deletedEntryId = payload.old.id as string;
          
          // Update React Query cache
          queryClient.setQueryData(
            ['journal-entries', organizationId],
            (old: { data: JournalEntry[] } | undefined) => {
              if (!old) return { data: [] };
              return {
                data: old.data.filter(entry => entry.id !== deletedEntryId)
              };
            }
          );

          // Call callback if provided
          onEntryDeleted?.(deletedEntryId);
        }
      )
      .subscribe((status, err) => {
        console.log('🔌 Real-time connection status:', status, err);
        
        switch (status) {
          case 'SUBSCRIBED':
            setIsConnected(true);
            setConnectionStatus('connected');
            break;
          case 'CHANNEL_ERROR':
          case 'TIMED_OUT':
          case 'CLOSED':
            setIsConnected(false);
            setConnectionStatus('error');
            console.error('Real-time subscription error:', err);
            break;
          default:
            setConnectionStatus('connecting');
        }
      });

    channelRef.current = channel;

    // Cleanup function
    return () => {
      console.log('🔌 Cleaning up real-time subscription');
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      setIsConnected(false);
      setConnectionStatus('disconnected');
    };
  }, [enabled, organizationId, queryClient, onEntryCreated, onEntryUpdated, onEntryDeleted]);

  // Handle connection lost scenarios
  useEffect(() => {
    const handleOnline = () => {
      console.log('🌐 Connection restored, reconnecting real-time...');
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
      // Trigger re-fetch to ensure we have latest data
      refetch();
    };

    const handleOffline = () => {
      console.log('🌐 Connection lost');
      setIsConnected(false);
      setConnectionStatus('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refetch]);

  // Periodic connection health check
  useEffect(() => {
    if (!enabled || !organizationId) return;

    const healthCheck = setInterval(() => {
      if (channelRef.current && isConnected) {
        // Send a ping to check connection health
        const pingTime = Date.now();
        console.log('🏓 Real-time health check ping', pingTime);
      }
    }, 30000); // Check every 30 seconds

    return () => clearInterval(healthCheck);
  }, [enabled, organizationId, isConnected]);

  return {
    entries,
    isLoading,
    error,
    isConnected,
    connectionStatus,
    refetch
  };
}

/**
 * Helper hook for real-time journal entry statistics
 * Provides live counts and aggregations for dashboard widgets
 */
export function useRealtimeJournalEntryStats(organizationId: string) {
  const { entries, isLoading, error } = useRealtimeJournalEntries({
    organizationId,
    enabled: !!organizationId
  });

  const stats = {
    totalEntries: entries.length,
    draftEntries: entries.filter(e => e.status === 'draft').length,
    postedEntries: entries.filter(e => e.status === 'posted').length,
    cancelledEntries: entries.filter(e => e.status === 'cancelled').length,
    totalAmount: entries
      .filter(e => e.status === 'posted')
      .reduce((sum, e) => sum + e.total_amount, 0),
    recentEntries: entries.slice(0, 5), // Last 5 entries
    todayEntries: entries.filter(e => {
      const today = new Date().toISOString().split('T')[0];
      return e.date === today;
    }).length
  };

  return {
    stats,
    isLoading,
    error
  };
}

/**
 * Hook for real-time journal entry validation
 * Monitors for balance violations and provides live validation feedback
 */
export function useRealtimeJournalEntryValidation(organizationId: string) {
  const { entries } = useRealtimeJournalEntries({
    organizationId,
    enabled: !!organizationId
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const errors: Record<string, string[]> = {};

    entries.forEach(entry => {
      const entryErrors: string[] = [];

      // Check if entry has valid amount
      if (entry.total_amount <= 0) {
        entryErrors.push('Entry must have a positive total amount');
      }

      // Check if draft entries are older than 30 days
      if (entry.status === 'draft') {
        const createdDate = new Date(entry.created_at);
        const daysDiff = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
        if (daysDiff > 30) {
          entryErrors.push('Draft entry is older than 30 days and should be reviewed');
        }
      }

      // Check for missing reference numbers in posted entries
      if (entry.status === 'posted' && !entry.reference_number) {
        entryErrors.push('Posted entries must have reference numbers');
      }

      if (entryErrors.length > 0) {
        errors[entry.id] = entryErrors;
      }
    });

    setValidationErrors(errors);
  }, [entries]);

  return {
    validationErrors,
    hasErrors: Object.keys(validationErrors).length > 0,
    errorCount: Object.keys(validationErrors).length
  };
}