/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability", "security-access-control"]
 * @standards: ["comprehensive-error-handling", "wcag-aa-accessibility"]
 * @last-updated: 2025-09-23
 */

'use client';

import { useEffect, useState } from 'react';
import { supabaseClient } from '@/lib/supabase/client';

interface UseCurrentOrganizationResult {
  organizationId: string | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * Resolve the current organization id for the logged-in user.
 * Order of precedence:
 * 1) localStorage.currentOrganizationId
 * 2) Primary membership in user_organizations
 * 3) First org from SECURITY DEFINER RPC get_organizations_for_user
 */
export function useCurrentOrganization(): UseCurrentOrganizationResult {
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function resolveOrg() {
      try {
        setIsLoading(true);
        setError(null);

        // 1) Try localStorage
        const lsCurrent = typeof window !== 'undefined' ? window.localStorage.getItem('currentOrganizationId') : null;
        const lsLast = typeof window !== 'undefined' ? window.localStorage.getItem('lastOrgId') : null;
        const candidate = lsCurrent || lsLast;
        if (candidate) {
          if (!cancelled) {
            setOrganizationId(candidate);
            setIsLoading(false);
          }
          return;
        }

        // 2) Try membership table
        const { data: user } = await supabaseClient.auth.getUser();
        const userId = user.user?.id;
        if (!userId) {
          if (!cancelled) {
            setError('Not authenticated');
            setIsLoading(false);
          }
          return;
        }

        const { data: memberships, error: membershipsError } = await (supabaseClient as any)
          .from('user_organizations')
          // Use simple selection to avoid strict relationship inference issues in this client-only hook
          .select('organization_id, is_primary')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('is_primary', { ascending: false });

        if (!membershipsError && Array.isArray(memberships) && memberships.length > 0) {
          const first = memberships[0] as any;
          const orgId = first?.organization_id as string | undefined;
          if (!orgId) {
            // fall through to RPC
          } else {
            if (!cancelled) {
              setOrganizationId(orgId);
              setIsLoading(false);
            }
            if (typeof window !== 'undefined') {
              window.localStorage.setItem('currentOrganizationId', orgId);
            }
            return;
          }
        }

        // 3) Fallback RPC (SECURITY DEFINER)
        const { data: rpcOrgs, error: rpcErr } = await supabaseClient.rpc('get_organizations_for_user', {});
        if (rpcErr) {
          if (!cancelled) {
            setError(rpcErr.message || 'Failed to fetch organizations');
            setIsLoading(false);
          }
          return;
        }
        if (rpcOrgs && rpcOrgs.length > 0) {
          const orgId = rpcOrgs[0].id as string;
          if (!cancelled) {
            setOrganizationId(orgId);
            setIsLoading(false);
          }
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('currentOrganizationId', orgId);
          }
          return;
        }

        if (!cancelled) {
          setError('No organizations available');
          setIsLoading(false);
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || 'Failed to resolve organization');
          setIsLoading(false);
        }
      }
    }

    // Listen for localStorage changes
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'currentOrganizationId' && e.newValue !== organizationId) {
        resolveOrg();
      }
    };

    // Listen for custom events (for same-tab changes)
    const handleOrgChange = () => {
      resolveOrg();
    };

    resolveOrg();

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('organizationChanged', handleOrgChange);
    }

    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('organizationChanged', handleOrgChange);
      }
    };
  }, [organizationId]);

  return { organizationId, isLoading, error };
}
