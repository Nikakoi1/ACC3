/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Double-Entry Integrity, Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { journalEntryService } from '@/lib/services/journalEntryService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: entryId } = await params;
    
    if (!entryId || typeof entryId !== 'string') {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Journal entry ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    // Post journal entry (change status from draft to posted)
    const { success, error } = await journalEntryService.postJournalEntry(entryId);

    if (!success || error) {
      return NextResponse.json(
        {
          error: {
            code: 'BUSINESS_RULE_VIOLATION',
            message: error || 'Failed to post journal entry',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    const response = {
      journal_entry: {
        id: entryId,
        status: 'posted',
        posted_at: new Date().toISOString(),
        posted_by: 'system', // TODO: Get from authentication context
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'no-cache, no-store',
      },
    });
  } catch (error) {
    console.error('Post journal entry error:', error);

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
          details: {},
        },
        timestamp: new Date().toISOString(),
        request_id: crypto.randomUUID(),
      },
      { status: 500 }
    );
  }
}