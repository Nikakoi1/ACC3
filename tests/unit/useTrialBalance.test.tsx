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
import { useTrialBalance } from '@/lib/hooks/useTrialBalance';

// Mock fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve([
      {
        id: '1',
        code: '1000',
        name: 'Cash',
        opening_balance: 1000,
        period_debits: 500,
        period_credits: 200,
        closing_balance: 1300,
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

describe('useTrialBalance', () => {
  it('fetches and returns trial balance data', async () => {
    const { result } = renderHook(() => useTrialBalance('period1', 'org1'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.[0].name).toBe('Cash');
  });

  it('handles fetch error', async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(() =>
      Promise.resolve({ ok: false })
    );
    const { result } = renderHook(() => useTrialBalance('period1', 'org1'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.error).toBeDefined());
  });
});
