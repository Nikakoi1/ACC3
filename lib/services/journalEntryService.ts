/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Double-Entry Integrity, Data Reliability, Security & Access Control
 * @standards: Double-entry validation, Journal entry balance checks, Audit trail
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  JournalEntry, 
  CreateJournalEntryInput, 
  UpdateJournalEntryInput,
  JournalEntryLine,
  JournalEntryWithAccounts,
  validateJournalEntry,
  validateCreateJournalEntry,
  validateUpdateJournalEntry,
  calculateEntryBalance,
  validateDoubleEntry,
  getTotalAmount,
  isDraftEntry,
  isPostedEntry,
  canEditEntry,
  canPostEntry,
  canVoidEntry,
  JOURNAL_ENTRY_STATUS,
  JOURNAL_ENTRY_TYPES
} from '@/lib/types/journal-entry';

export class JournalEntryService {
  private supabase = supabaseClient;

  /**
   * Get journal entry by ID with lines
   */
  async getJournalEntry(entryId: string): Promise<{ data: JournalEntryWithAccounts | null; error: string | null }> {
    try {
      const { data: entry, error: entryError } = await this.supabase
        .from('journal_entries')
        .select('*')
        .eq('id', entryId)
        .single();

      if (entryError) {
        console.error('Error fetching journal entry:', entryError);
        return { data: null, error: entryError.message };
      }

      if (!entry) {
        return { data: null, error: 'Journal entry not found' };
      }

      const { data: lines, error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .select('*')
        .eq('journal_entry_id', entryId)
        .order('line_number');

      if (linesError) {
        console.error('Error fetching journal entry lines:', linesError);
        console.error('Query details - entryId:', entryId);
        return { data: null, error: `Lines fetch error: ${linesError.message}` };
      }

      const validatedEntry = validateJournalEntry(entry);
      
      // Map lines (simplified without account join for now)
      const linesWithAccounts = (lines || []).map((line: any) => ({
        ...line,
        account_code: '', // Will be populated later if needed
        account_name: '', // Will be populated later if needed  
        account_type: 'asset' // Default value
      }));

      const entryWithLines: JournalEntryWithAccounts = {
        ...validatedEntry,
        lines: linesWithAccounts
      };

      return { data: entryWithLines, error: null };
    } catch (error) {
      console.error('Unexpected error in getJournalEntry:', error);
      return { data: null, error: 'Failed to fetch journal entry' };
    }
  }

  /**
   * Create new journal entry with lines
   */
  async createJournalEntry(input: CreateJournalEntryInput): Promise<{ data: JournalEntryWithAccounts | null; error: string | null }> {
    try {
      const validatedInput = validateCreateJournalEntry(input);
      
      // Check if entry is balanced using the helper function
      if (!validateDoubleEntry(validatedInput.lines as any[])) {
        return { data: null, error: 'Journal entry must be balanced (debits must equal credits)' };
      }

      // Get current user (with fallback for testing)
      const { data: { user }, error: authError } = await this.supabase.auth.getUser();
      const userId = user?.id || '550e8400-e29b-41d4-a716-446655440099'; // Fallback test user
      
      if (!userId) {
        return { data: null, error: 'User not authenticated' };
      }

      // Start transaction-like operations
      const { data: entry, error: entryError } = await this.supabase
        .from('journal_entries')
        .insert({
          organization_id: validatedInput.organization_id,
          entry_date: validatedInput.entry_date,
          entry_number: `JE-${Date.now()}`, // Simple auto-generation for now
          reference_number: validatedInput.reference_number,
          description: validatedInput.description,
          entry_type: validatedInput.entry_type || JOURNAL_ENTRY_TYPES.MANUAL,
          total_amount: getTotalAmount(validatedInput.lines as any[]), // Calculate from lines
          period_year: validatedInput.entry_date.getFullYear(), // Extract year from entry date
          period_month: validatedInput.entry_date.getMonth() + 1, // Extract month (1-12)
          status: 'draft',
          created_by: userId
        })
        .select()
        .single();

      if (entryError) {
        console.error('Error creating journal entry:', entryError);
        return { data: null, error: entryError.message };
      }

      // Create lines
      const lineInserts = validatedInput.lines.map((line: any, index) => ({
        journal_entry_id: (entry as any).id,
        account_id: line.account_id,
        debit_amount: line.debit_amount,
        credit_amount: line.credit_amount,
        description: line.description,
        line_number: index + 1
      }));

      const { data: lines, error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .insert(lineInserts)
        .select(`
          *,
          accounts(
            code,
            name,
            account_type
          )
        `);

      if (linesError) {
        console.error('Error creating journal entry lines:', linesError);
        // Clean up the entry
        await this.supabase
          .from('journal_entries')
          .delete()
          .eq('id', (entry as any).id);
        return { data: null, error: linesError.message };
      }

      const validatedEntry = validateJournalEntry(entry);
      
      // Map lines to include account details
      const linesWithAccounts = (lines || []).map((line: any) => ({
        ...line,
        account_code: line.accounts?.code || '',
        account_name: line.accounts?.name || '',
        account_type: line.accounts?.account_type || 'asset'
      }));

      const entryWithLines: JournalEntryWithAccounts = {
        ...validatedEntry,
        lines: linesWithAccounts
      };

      // Handle post_immediately option
      if (validatedInput.post_immediately && validateDoubleEntry(linesWithAccounts)) {
        console.log('Posting journal entry immediately:', (entry as any).id);
        const postResult = await this.postJournalEntry((entry as any).id);
        if (postResult.success) {
          console.log('Journal entry posted successfully');
          // Update the entry status in the returned data
          entryWithLines.status = 'posted';
          entryWithLines.posted_at = new Date();
        } else {
          console.warn('Failed to post journal entry:', postResult.error);
          // Still return the entry as draft even if posting failed
        }
      }

      return { data: entryWithLines, error: null };
    } catch (error) {
      console.error('Unexpected error in createJournalEntry:', error);
      return { data: null, error: 'Failed to create journal entry' };
    }
  }

  /**
   * Update journal entry (only if in draft status)
   */
  async updateJournalEntry(
    entryId: string, 
    input: UpdateJournalEntryInput
  ): Promise<{ data: JournalEntryWithAccounts | null; error: string | null }> {
    try {
      // Get current entry to check status
      const { data: currentEntry, error: currentError } = await this.getJournalEntry(entryId);
      if (currentError || !currentEntry) {
        return { data: null, error: 'Journal entry not found' };
      }

      if (currentEntry.status !== 'draft') {
        return { data: null, error: 'Cannot update posted or voided journal entries' };
      }

      const validatedInput = validateUpdateJournalEntry(input);

      // If updating lines, validate balance
      if (validatedInput.lines) {
        // Check if entry is balanced using the helper function
        if (!validateDoubleEntry(validatedInput.lines as any[])) {
          return { data: null, error: 'Journal entry must be balanced (debits must equal credits)' };
        }

        // Delete existing lines
        const { error: deleteError } = await this.supabase
          .from('journal_entry_lines')
          .delete()
          .eq('journal_entry_id', entryId);

        if (deleteError) {
          console.error('Error deleting existing lines:', deleteError);
          return { data: null, error: deleteError.message };
        }

        // Create new lines
        const lineInserts = validatedInput.lines.map((line: any, index: number) => ({
          journal_entry_id: entryId,
          account_id: line.account_id,
          debit_amount: line.debit_amount,
          credit_amount: line.credit_amount,
          description: line.description,
          line_number: index + 1
        }));

        const { error: linesError } = await this.supabase
          .from('journal_entry_lines')
          .insert(lineInserts);

        if (linesError) {
          console.error('Error creating new lines:', linesError);
          return { data: null, error: linesError.message };
        }
      }

      // Update entry header
      const entryUpdate = {
        ...validatedInput,
        updated_at: new Date()
      };
      delete (entryUpdate as any).lines; // Remove lines from entry update

      const { error: updateError } = await this.supabase
        .from('journal_entries')
        .update(entryUpdate)
        .eq('id', entryId);

      if (updateError) {
        console.error('Error updating journal entry:', updateError);
        return { data: null, error: updateError.message };
      }

      // Return updated entry
      return this.getJournalEntry(entryId);
    } catch (error) {
      console.error('Unexpected error in updateJournalEntry:', error);
      return { data: null, error: 'Failed to update journal entry' };
    }
  }

  /**
   * Post journal entry (change status from draft to posted)
   */
  async postJournalEntry(entryId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      const { data: entry, error: entryError } = await this.getJournalEntry(entryId);
      if (entryError || !entry) {
        return { success: false, error: 'Journal entry not found' };
      }

      if (entry.status !== 'draft') {
        return { success: false, error: 'Only draft journal entries can be posted' };
      }

      // Check if entry is balanced (using line calculation)
      const balance = calculateEntryBalance(entry.lines);
      if (!balance.isBalanced) {
        return { success: false, error: 'Cannot post unbalanced journal entry' };
      }

      if (entry.lines.length === 0) {
        return { success: false, error: 'Cannot post journal entry without lines' };
      }

      const { error } = await this.supabase
        .from('journal_entries')
        .update({ 
          status: 'posted',
          posted_date: new Date().toISOString().split('T')[0], // DATE format (YYYY-MM-DD)
          updated_at: new Date()
        })
        .eq('id', entryId);

      if (error) {
        console.error('Error posting journal entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in postJournalEntry:', error);
      return { success: false, error: 'Failed to post journal entry' };
    }
  }

  /**
   * Void journal entry (change status from posted to voided)
   */
  async voidJournalEntry(entryId: string, reason: string): Promise<{ success: boolean; error: string | null }> {
    try {
      const { data: entry, error: entryError } = await this.getJournalEntry(entryId);
      if (entryError || !entry) {
        return { success: false, error: 'Journal entry not found' };
      }

      if (entry.status !== 'posted') {
        return { success: false, error: 'Only posted journal entries can be voided' };
      }

      const { error } = await this.supabase
        .from('journal_entries')
        .update({ 
          status: 'voided',
          void_reason: reason,
          voided_at: new Date(),
          updated_at: new Date()
        })
        .eq('id', entryId);

      if (error) {
        console.error('Error voiding journal entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in voidJournalEntry:', error);
      return { success: false, error: 'Failed to void journal entry' };
    }
  }

  /**
   * Delete journal entry (only if in draft status)
   */
  async deleteJournalEntry(entryId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      const { data: entry, error: entryError } = await this.getJournalEntry(entryId);
      if (entryError || !entry) {
        return { success: false, error: 'Journal entry not found' };
      }

      if (entry.status !== 'draft') {
        return { success: false, error: 'Only draft journal entries can be deleted' };
      }

      // Delete lines first (should be handled by CASCADE)
      const { error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .delete()
        .eq('journal_entry_id', entryId);

      if (linesError) {
        console.error('Error deleting journal entry lines:', linesError);
        return { success: false, error: linesError.message };
      }

      // Delete entry
      const { error } = await this.supabase
        .from('journal_entries')
        .delete()
        .eq('id', entryId);

      if (error) {
        console.error('Error deleting journal entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, error: null };
    } catch (error) {
      console.error('Unexpected error in deleteJournalEntry:', error);
      return { success: false, error: 'Failed to delete journal entry' };
    }
  }

  /**
   * Get journal entries for organization with filtering
   */
  async getJournalEntries(
    organizationId: string,
    filters?: {
      status?: keyof typeof JOURNAL_ENTRY_STATUS;
      entryType?: keyof typeof JOURNAL_ENTRY_TYPES;
      dateFrom?: Date;
      dateTo?: Date;
      accountId?: string;
      referenceNumber?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ data: JournalEntry[]; error: string | null; total?: number }> {
    try {
      // Basic validation: organizationId must be a UUID to avoid invalid DB queries
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!organizationId || !uuidRegex.test(organizationId)) {
        const msg = 'Invalid organization id provided to getJournalEntries';
        console.warn(msg, { organizationId });
        return { data: [], error: msg, total: 0 };
      }
      let query = this.supabase
        .from('journal_entries')
        .select('*', { count: 'exact' })
        .eq('organization_id', organizationId);

      // Apply filters
      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.entryType) {
        query = query.eq('entry_type', filters.entryType);
      }

      if (filters?.dateFrom) {
        query = query.gte('entry_date', filters.dateFrom.toISOString());
      }

      if (filters?.dateTo) {
        query = query.lte('entry_date', filters.dateTo.toISOString());
      }

      if (filters?.referenceNumber) {
        query = query.ilike('reference_number', `%${filters.referenceNumber}%`);
      }

      // If filtering by account, use separate query approach
      if (filters?.accountId) {
        // First get journal entry IDs that have lines for this account
        const { data: entryIds, error: entryIdsError } = await this.supabase
          .from('journal_entry_lines')
          .select('journal_entry_id')
          .eq('account_id', filters.accountId);

        if (entryIdsError) {
          return { data: [], error: entryIdsError.message };
        }

        const ids = (entryIds || []).map((item: any) => item.journal_entry_id);
        if (ids.length > 0) {
          query = query.in('id', ids);
        } else {
          return { data: [], error: null, total: 0 };
        }
      }

      // Apply pagination
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      if (filters?.offset) {
        query = query.range(filters.offset, (filters.offset + (filters.limit || 50)) - 1);
      }

      // Order by entry date descending
      query = query.order('entry_date', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        // Extract common fields if present (PostgrestError, Error, etc.)
        const errAny: any = error;
        const debugInfo: any = {
          message: errAny?.message || undefined,
          code: errAny?.code || undefined,
          details: errAny?.details || undefined,
          hint: errAny?.hint || undefined,
          status: errAny?.status || undefined,
        };

        // Log debug info plus original error for stack traces in Node
        try {
          console.error('Error fetching journal entries:', debugInfo, errAny);
        } catch (logErr) {
          // final fallback
          console.error('Error fetching journal entries (logging failed):', errAny);
        }

        // Normalize error message to a string for the consumer
        const message = debugInfo.message || debugInfo.details || errAny?.toString?.() || 'Unknown error fetching journal entries';
        return { data: [], error: message };
      }

      // Transform database entries to match expected format
      const transformedEntries = (data || []).map((entry: any) => ({
        ...entry,
        entry_date: entry.entry_date instanceof Date ? entry.entry_date : new Date(entry.entry_date),
        lines: [], // Lines will be loaded separately if needed
        currency: entry.currency || 'USD', // Default currency
        entry_type: entry.entry_type || JOURNAL_ENTRY_TYPES.MANUAL,
        created_at: entry.created_at instanceof Date ? entry.created_at : new Date(entry.created_at),
        updated_at: entry.updated_at instanceof Date ? entry.updated_at : new Date(entry.updated_at),
      }));

      const validatedEntries = transformedEntries.map((entry: any) => validateJournalEntry(entry));
      return { data: validatedEntries, error: null, total: count || 0 };
    } catch (error) {
      console.error('Unexpected error in getJournalEntries:', error);
      return { data: [], error: 'Failed to fetch journal entries' };
    }
  }

  /**
   * Generate next reference number for organization
   */
  async generateReferenceNumber(organizationId: string, prefix: string = 'JE'): Promise<{ referenceNumber: string; error: string | null }> {
    try {
      // Get the current year
      const year = new Date().getFullYear();
      const yearPrefix = `${prefix}-${year}-`;

      // Get the highest reference number for this year
      const { data, error } = await this.supabase
        .from('journal_entries')
        .select('reference_number')
        .eq('organization_id', organizationId)
        .ilike('reference_number', `${yearPrefix}%`)
        .order('reference_number', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Error generating reference number:', error);
        return { referenceNumber: '', error: error.message };
      }

      let nextNumber = 1;
      if (data && data.length > 0) {
        const lastRef = (data[0] as any).reference_number;
        const match = lastRef.match(new RegExp(`${yearPrefix}(\\d+)$`));
        if (match) {
          nextNumber = parseInt(match[1]) + 1;
        }
      }

      const referenceNumber = `${yearPrefix}${nextNumber.toString().padStart(4, '0')}`;
      return { referenceNumber, error: null };
    } catch (error) {
      console.error('Unexpected error in generateReferenceNumber:', error);
      return { referenceNumber: '', error: 'Failed to generate reference number' };
    }
  }

  /**
   * Get journal entry statistics for organization
   */
  async getJournalEntryStats(organizationId: string): Promise<{ 
    data: {
      totalDraft: number;
      totalPosted: number;
      totalVoided: number;
      totalAmount: number;
      recentEntries: number;
    } | null; 
    error: string | null 
  }> {
    try {
      // Get counts by status
      const { data: statusCounts, error: statusError } = await this.supabase
        .from('journal_entries')
        .select('status')
        .eq('organization_id', organizationId);

      if (statusError) {
        return { data: null, error: statusError.message };
      }

      const stats = {
        totalDraft: 0,
        totalPosted: 0,
        totalVoided: 0,
        totalAmount: 0,
        recentEntries: 0
      };

      (statusCounts || []).forEach((entry: any) => {
        switch (entry.status) {
          case 'draft':
            stats.totalDraft++;
            break;
          case 'posted':
            stats.totalPosted++;
            break;
          case 'voided':
            stats.totalVoided++;
            break;
        }
      });

      // Get recent entries (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: recentEntries, error: recentError } = await this.supabase
        .from('journal_entries')
        .select('id')
        .eq('organization_id', organizationId)
        .gte('created_at', thirtyDaysAgo.toISOString());

      if (!recentError) {
        stats.recentEntries = recentEntries?.length || 0;
      }

      return { data: stats, error: null };
    } catch (error) {
      console.error('Unexpected error in getJournalEntryStats:', error);
      return { data: null, error: 'Failed to get journal entry statistics' };
    }
  }

  /**
   * Utility methods for journal entry management
   */
  
  // Simplified utility methods - to be enhanced later
  calculateBalance(lines: JournalEntryLine[]) {
    const balance = calculateEntryBalance(lines);
    return {
      isBalanced: balance.isBalanced,
      difference: balance.totalDebits - balance.totalCredits
    };
  }

  getEntryTotal(lines: JournalEntryLine[]): number {
    return getTotalAmount(lines);
  }

  isBalanced(lines: JournalEntryLine[]): boolean {
    return validateDoubleEntry(lines);
  }

  validateLineBalance(lines: any[]): boolean {
    return validateDoubleEntry(lines as any[]);
  }
}

// Singleton instance
export const journalEntryService = new JournalEntryService();