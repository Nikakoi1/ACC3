/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [component documentation, type safety]
 * @last-updated: 2025-09-25
 */

import { useQuery } from '@tanstack/react-query';
import { GeneralLedgerTransaction } from '@/lib/types/accounting';

export function useGeneralLedger(accountId: string, periodId: string, organizationId: string) {
  return useQuery<GeneralLedgerTransaction[], Error>({
    queryKey: ['general-ledger', accountId, periodId, organizationId],
    queryFn: async () => {
      const res = await fetch(`/api/general-ledger?accountId=${accountId}&periodId=${periodId}&organizationId=${organizationId}`);
      if (!res.ok) throw new Error('Failed to fetch general ledger');
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });
}
