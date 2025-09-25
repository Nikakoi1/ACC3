/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [component documentation, type safety]
 * @last-updated: 2025-09-25
 */

import { useQuery } from '@tanstack/react-query';
import { TrialBalanceAccount } from '@/lib/types/accounting';

export function useTrialBalance(periodId: string, organizationId: string) {
  return useQuery<TrialBalanceAccount[], Error>({
    queryKey: ['trial-balance', periodId, organizationId],
    queryFn: async () => {
      const res = await fetch(`/api/trial-balance?periodId=${periodId}&organizationId=${organizationId}`);
      if (!res.ok) throw new Error('Failed to fetch trial balance');
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });
}
