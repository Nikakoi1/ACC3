/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "security", "accessibility"]
 * @standards: ["wcag-aa", "response-time-500ms", "component-documentation"]
 * @last-updated: 2025-09-21
 */

import type { Metadata } from 'next'
import './globals.css'
import { QueryProvider } from '@/components/providers/query-provider'

export const metadata: Metadata = {
  title: 'Accounting Application',
  description: 'Full-stack accounting application with modular multi-panel interface',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans antialiased">
        <QueryProvider>
          {children}
        </QueryProvider>
      </body>
    </html>
  )
}