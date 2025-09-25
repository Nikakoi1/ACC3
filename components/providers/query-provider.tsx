/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["data-reliability", "user-value"]
 * @standards: ["response-time-500ms", "comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState, type ReactNode } from 'react'

interface QueryProviderProps {
  children: ReactNode
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Stale time for accounting data (5 minutes)
            staleTime: 5 * 60 * 1000,
            // Cache time for accounting data (10 minutes)
            gcTime: 10 * 60 * 1000,
            // Retry failed requests 2 times
            retry: 2,
            // Retry with exponential backoff
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
            // Refetch on window focus for data accuracy
            refetchOnWindowFocus: true,
            // Refetch on network reconnect
            refetchOnReconnect: true,
          },
          mutations: {
            // Retry mutations once
            retry: 1,
            // Show error notifications for failed mutations
            onError: (error: unknown) => {
              console.error('Mutation error:', error)
              // TODO: Add toast notification for user feedback
            },
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools 
        initialIsOpen={false} 
        buttonPosition="bottom-right"
      />
    </QueryClientProvider>
  )
}