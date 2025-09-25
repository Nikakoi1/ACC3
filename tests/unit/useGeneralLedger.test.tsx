/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [accounting|frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [90% test coverage, component documentation]
 * @last-updated: 2025-09-25
 */

import * as React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useGeneralLedger } from '@/lib/hooks/useGeneralLedger';

// Mock fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve([
      {
        journal_entry_id: 'je1',
        entry_date: '2025-09-25',
        description: 'Invoice Payment',
        debit: 1000,
        credit: 0,
        balance: 1000,
      },
    ]),
  })
) as jest.Mock;

const createWrapper = () => {
  const queryClient = new QueryClient();
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
};

describe('useGeneralLedger', () => {
  it('fetches and returns general ledger data', async () => {
    const { result } = renderHook(() => useGeneralLedger('acc1', 'period1', 'org1'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.[0].description).toBe('Invoice Payment');
  });

  it('handles fetch error', async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(() =>
      Promise.resolve({ ok: false })
    );
    const { result } = renderHook(() => useGeneralLedger('acc1', 'period1', 'org1'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.error).toBeDefined());
  });
});
