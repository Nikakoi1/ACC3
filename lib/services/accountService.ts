/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|backend
 * @principles: Double-Entry Integrity, Data Reliability, Clarity Over Complexity
 * @standards: Hierarchical chart of accounts, Account validation, Double-entry compliance
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import { 
  Account, 
  CreateAccountInput, 
  UpdateAccountInput,
  AccountWithHierarchy,
  AccountBalance,
  validateAccount,
  validateCreateAccount,
  validateUpdateAccount,
  getNormalBalance,
  isAssetAccount,
  isLiabilityAccount,
  isEquityAccount,
  isRevenueAccount,
  isExpenseAccount,
  isBalanceSheetAccount,
  isIncomeStatementAccount,
  calculateNetBalance,
  formatAccountCode,
  generateAccountPath,
  validateAccountHierarchy,
  sortAccountsByCode,
  sortAccountsByName,
  filterActiveAccounts,
  filterAccountsByType,
  ACCOUNT_TYPES
} from '@/lib/types/account';

export class AccountService {
  private supabase = supabaseClient;

  /**
   * Get account by ID with RLS enforcement
   */
  async getAccount(accountId: string): Promise<{ data: Account | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('id', accountId)
        .single();

      if (error) {
        console.error('Error fetching account:', error);
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: null, error: 'Account not found' };
      }

      const validatedAccount = validateAccount(data);
      return { data: validatedAccount, error: null };
    } catch (error) {
      console.error('Unexpected error in getAccount:', error);
      return { data: null, error: 'Failed to fetch account' };
    }
  }

  /**
   * Create new account with hierarchy validation
   */
  async createAccount(input: CreateAccountInput): Promise<{ data: Account | null; error: string | null }> {
    try {
      const validatedInput = validateCreateAccount(input);
      
      // Validate hierarchy if parent is specified
      if (validatedInput.parent_id) {
        const { data: parentAccount, error: parentError } = await this.getAccount(validatedInput.parent_id);
        if (parentError || !parentAccount) {
          return { data: null, error: 'Invalid parent account' };
        }

        // Validate account hierarchy rules
        const tempAccount = {
          ...validatedInput,
          id: 'temp',
          created_at: new Date(),
          updated_at: new Date(),
          level: 0,
          sort_order: 0,
          current_balance: 0,
          allow_manual_entries: true,
          require_reconciliation: false
        } as Account;

        if (!validateAccountHierarchy(tempAccount, parentAccount)) {
          return { data: null, error: 'Invalid account hierarchy: child account must be same type as parent' };
        }

        // Calculate level
        const level = parentAccount.level + 1;
        (validatedInput as any).level = level;
      }

      // Check for duplicate account code within organization
      const { data: existingAccount, error: duplicateError } = await this.supabase
        .from('accounts')
        .select('id')
        .eq('organization_id', validatedInput.organization_id)
        .eq('code', formatAccountCode(validatedInput.code))
        .single();

      if (existingAccount) {
        return { data: null, error: 'Account code already exists in this organization' };
      }

      // Create account
      const { data, error } = await this.supabase
        .from('accounts')
        .insert({
          ...validatedInput,
          code: formatAccountCode(validatedInput.code),
          normal_balance: getNormalBalance(validatedInput.account_type),
          created_at: new Date(),
          updated_at: new Date()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating account:', error);
        return { data: null, error: error.message };
      }

      const validatedAccount = validateAccount(data);
      return { data: validatedAccount, error: null };
    } catch (error) {
      console.error('Unexpected error in createAccount:', error);
      return { data: null, error: 'Failed to create account' };
    }
  }

  /**
   * Update account with validation
   */
  async updateAccount(
    accountId: string, 
    input: UpdateAccountInput
  ): Promise<{ data: Account | null; error: string | null }> {
    try {
      const validatedInput = validateUpdateAccount(input);
      
      // Get current account for validation
      const { data: currentAccount, error: currentError } = await this.getAccount(accountId);
      if (currentError || !currentAccount) {
        return { data: null, error: 'Account not found' };
      }

      // If changing parent, validate hierarchy
      if (validatedInput.parent_id && validatedInput.parent_id !== currentAccount.parent_id) {
        const { data: parentAccount, error: parentError } = await this.getAccount(validatedInput.parent_id);
        if (parentError || !parentAccount) {
          return { data: null, error: 'Invalid parent account' };
        }

        const updatedAccount = { ...currentAccount, ...validatedInput } as Account;
        if (!validateAccountHierarchy(updatedAccount, parentAccount)) {
          return { data: null, error: 'Invalid account hierarchy: child account must be same type as parent' };
        }
      }

      // If changing account code, check for duplicates
      if (validatedInput.code && validatedInput.code !== currentAccount.code) {
        const formattedCode = formatAccountCode(validatedInput.code);
        const { data: existingAccount } = await this.supabase
          .from('accounts')
          .select('id')
          .eq('organization_id', currentAccount.organization_id)
          .eq('code', formattedCode)
          .neq('id', accountId)
          .single();

        if (existingAccount) {
          return { data: null, error: 'Account code already exists in this organization' };
        }

        validatedInput.code = formattedCode;
      }

      const { data, error } = await this.supabase
        .from('accounts')
        .update({
          ...validatedInput,
          updated_at: new Date()
        })
        .eq('id', accountId)
        .select()
        .single();

      if (error) {
        console.error('Error updating account:', error);
        return { data: null, error: error.message };
      }

      const validatedAccount = validateAccount(data);
      return { data: validatedAccount, error: null };
    } catch (error) {
      console.error('Unexpected error in updateAccount:', error);
      return { data: null, error: 'Failed to update account' };
    }
  }

  /**
   * Delete account (soft delete by marking inactive)
   */
  async deleteAccount(accountId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Check if account has children
      const { data: children, error: childrenError } = await this.supabase
        .from('accounts')
        .select('id')
        .eq('parent_id', accountId)
        .eq('is_active', true);

      if (childrenError) {
        return { success: false, error: childrenError.message };
      }

      if (children && children.length > 0) {
        return { success: false, error: 'Cannot delete account with active child accounts' };
      }

      // Check if account has journal entry lines
      const { data: journalLines, error: journalError } = await this.supabase
        .from('journal_entry_lines')
        .select('id')
        .eq('account_id', accountId)
        .limit(1);

      if (journalError) {
        return { success: false, error: journalError.message };
      }

      if (journalLines && journalLines.length > 0) {
        // Soft delete - mark as inactive
        const { error } = await this.supabase
          .from('accounts')
          .update({ 
            is_active: false,
            updated_at: new Date()
          })
          .eq('id', accountId);

        if (error) {
          console.error('Error soft deleting account:', error);
          return { success: false, error: error.message };
        }

        return { success: true, error: null };
      } else {
        // Hard delete if no journal entries
        const { error } = await this.supabase
          .from('accounts')
          .delete()
          .eq('id', accountId);

        if (error) {
          console.error('Error deleting account:', error);
          return { success: false, error: error.message };
        }

        return { success: true, error: null };
      }
    } catch (error) {
      console.error('Unexpected error in deleteAccount:', error);
      return { success: false, error: 'Failed to delete account' };
    }
  }

  /**
   * Get chart of accounts with hierarchy for organization
   */
  async getChartOfAccounts(organizationId: string): Promise<{ data: AccountWithHierarchy[]; error: string | null }> {
    try {
      // Use recursive query to get account hierarchy
      const { data, error } = await this.supabase
        // SQL function signature is get_account_hierarchy(organization_id UUID)
        .rpc('get_account_hierarchy', { organization_id: organizationId });

      if (error) {
        const message = (error as any)?.message || 'Failed to fetch chart of accounts via RPC';
        const errInfo = {
          code: (error as any)?.code,
          message,
          details: (error as any)?.details,
          hint: (error as any)?.hint,
        };
        console.warn('Error fetching chart of accounts (RPC):', errInfo);
        try {
          console.warn('Error fetching chart of accounts (RPC) [json]:', JSON.stringify(errInfo, null, 2));
        } catch (_) {
          // no-op if stringify fails
        }

        // Fallback to simple query if RPC returns an error
        try {
          const { data: accounts, error: fallbackError } = await this.supabase
            .from('accounts')
            .select('*')
            .eq('organization_id', organizationId)
            .eq('is_active', true)
            .order('code');

          if (fallbackError) {
            return { data: [], error: message + `; fallback failed: ${fallbackError.message}` };
          }

          // Build hierarchy manually
          const accountMap = new Map<string, AccountWithHierarchy>();
          const rootAccounts: AccountWithHierarchy[] = [];

          // First pass: create all accounts
          (accounts || []).forEach((account: any) => {
            const accountWithHierarchy: AccountWithHierarchy = {
              ...account,
              children: [],
              full_path: account.name,
              has_children: false
            };
            accountMap.set(account.id, accountWithHierarchy);
          });

          // Second pass: build hierarchy
          accountMap.forEach((account) => {
            if (account.parent_id) {
              const parent = accountMap.get(account.parent_id);
              if (parent) {
                parent.children.push(account);
                parent.has_children = true;
                account.full_path = `${parent.full_path} > ${account.name}`;
              }
            } else {
              rootAccounts.push(account);
            }
          });

          return { data: rootAccounts, error: null };
        } catch (fallbackError) {
          console.error('Fallback query also failed:', fallbackError);
          return { data: [], error: message };
        }
      }

      return { data: data || [], error: null };
    } catch (error) {
      console.error('Unexpected error in getChartOfAccounts:', error);
      
      // Fallback to simple query if RPC fails
      try {
        const { data: accounts, error: fallbackError } = await this.supabase
          .from('accounts')
          .select('*')
          .eq('organization_id', organizationId)
          .eq('is_active', true)
          .order('code');

        if (fallbackError) {
          return { data: [], error: fallbackError.message };
        }

        // Build hierarchy manually
        const accountMap = new Map<string, AccountWithHierarchy>();
        const rootAccounts: AccountWithHierarchy[] = [];

        // First pass: create all accounts
        (accounts || []).forEach((account: any) => {
          const accountWithHierarchy: AccountWithHierarchy = {
            ...account,
            children: [],
            full_path: account.name,
            has_children: false
          };
          accountMap.set(account.id, accountWithHierarchy);
        });

        // Second pass: build hierarchy
        accountMap.forEach((account) => {
          if (account.parent_id) {
            const parent = accountMap.get(account.parent_id);
            if (parent) {
              parent.children.push(account);
              parent.has_children = true;
              account.full_path = `${parent.full_path} > ${account.name}`;
            }
          } else {
            rootAccounts.push(account);
          }
        });

        return { data: rootAccounts, error: null };
      } catch (fallbackError) {
        console.error('Fallback query also failed:', fallbackError);
        return { data: [], error: 'Failed to fetch chart of accounts' };
      }
    }
  }

  /**
   * Get accounts by type
   */
  async getAccountsByType(
    organizationId: string, 
    accountType: keyof typeof ACCOUNT_TYPES
  ): Promise<{ data: Account[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('account_type', accountType)
        .eq('is_active', true)
        .order('code');

      if (error) {
        console.error('Error fetching accounts by type:', error);
        return { data: [], error: error.message };
      }

      const validatedAccounts = (data || []).map((account: any) => validateAccount(account));
      return { data: validatedAccounts, error: null };
    } catch (error) {
      console.error('Unexpected error in getAccountsByType:', error);
      return { data: [], error: 'Failed to fetch accounts by type' };
    }
  }

  /**
   * Search accounts by code or name
   */
  async searchAccounts(
    organizationId: string, 
    query: string, 
    limit: number = 20
  ): Promise<{ data: Account[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('is_active', true)
        .or(`code.ilike.%${query}%,name.ilike.%${query}%,name_ka.ilike.%${query}%`)
        .order('code')
        .limit(limit);

      if (error) {
        console.error('Error searching accounts:', error);
        return { data: [], error: error.message };
      }

      const validatedAccounts = (data || []).map((account: any) => validateAccount(account));
      return { data: validatedAccounts, error: null };
    } catch (error) {
      console.error('Unexpected error in searchAccounts:', error);
      return { data: [], error: 'Failed to search accounts' };
    }
  }

  /**
   * Get account balance
   */
  async getAccountBalance(accountId: string, asOfDate?: Date): Promise<{ data: AccountBalance | null; error: string | null }> {
    try {
      const { data: account, error: accountError } = await this.getAccount(accountId);
      if (accountError || !account) {
        return { data: null, error: 'Account not found' };
      }


      // Restore original join logic to journal_entries
      let query = this.supabase
        .from('journal_entry_lines')
        .select(`
          debit_amount,
          credit_amount,
          journal_entry_id(
            entry_date,
            status,
            organization_id
          )
        `)
        .eq('account_id', accountId)
        .eq('journal_entries.status', 'posted')
        .eq('journal_entries.organization_id', account.organization_id);

      if (asOfDate) {
        query = query.lte('journal_entries.entry_date', asOfDate.toISOString());
      }

      if (asOfDate) {
        query = query.lte('journal_entries.entry_date', asOfDate.toISOString());
      }

      console.log('Account balance query for account:', accountId, 'asOfDate:', asOfDate?.toISOString());

      const { data: lines, error: linesError } = await query;

      console.log('Lines found for account', accountId, ':', lines?.length || 0);
      if (lines && lines.length > 0) {
        console.log('First few lines:', lines.slice(0, 3));
      }

      if (linesError) {
        console.error('Error fetching account balance:', linesError);
        return { data: null, error: linesError.message };
      }

      // Calculate balances
      let debitTotal = 0;
      let creditTotal = 0;

      (lines || []).forEach((line: any) => {
        debitTotal += line.debit_amount || 0;
        creditTotal += line.credit_amount || 0;
      });

      const netBalance = calculateNetBalance(debitTotal, creditTotal, account.normal_balance);

      const accountBalance: AccountBalance = {
        account_id: account.id,
        account_code: account.code,
        account_name: account.name,
        account_type: account.account_type,
        debit_balance: debitTotal,
        credit_balance: creditTotal,
        net_balance: netBalance,
        balance_date: asOfDate || new Date(),
        organization_id: account.organization_id
      };

      return { data: accountBalance, error: null };
    } catch (error) {
      console.error('Unexpected error in getAccountBalance:', error);
      return { data: null, error: 'Failed to get account balance' };
    }
  }

  /**
   * Get trial balance for organization
   */
  /**
   * Get period-based trial balance for organization (returns opening/period/closing balances)
   */
  async getTrialBalance(
    organizationId: string,
    asOfDate?: Date
  ): Promise<{ data: import('../types/accounting').TrialBalanceAccount[]; error: string | null }> {
    try {
      // Use the period-based RPC to get all required fields
      // For single date, use date as both from/to
      const dateStr = asOfDate ? asOfDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
      const { data, error } = await this.supabase.rpc('trial_balance_period', {
        org_id: organizationId,
        date_from: dateStr,
        date_to: dateStr,
      });
      if (error) {
        return { data: [], error: error.message };
      }
      // Remove duplicates by account id
      const seen = new Set();
      const result = (data || []).map((row: any) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        account_type: row.account_type,
        parent_id: row.parent_id,
        opening_balance: Number(row.opening_balance),
        period_debits: Number(row.period_debits),
        period_credits: Number(row.period_credits),
        closing_balance: Number(row.closing_balance),
      })).filter((row: any) => {
        if (seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
      });
      return { data: result, error: null };
    } catch (error: any) {
      return { data: [], error: error.message || 'Failed to get trial balance (period)' };
    }
  }

  /**
   * Utility methods for account management
   */
  
  // Account classification helpers
  classifyAsBalanceSheet(account: Account): boolean {
    return isBalanceSheetAccount(account);
  }

  classifyAsIncomeStatement(account: Account): boolean {
    return isIncomeStatementAccount(account);
  }

  getAccountNormalBalance(accountType: Account['account_type']): 'debit' | 'credit' {
    return getNormalBalance(accountType);
  }

  // Account formatting helpers
  formatCode(code: string): string {
    return formatAccountCode(code);
  }

  generatePath(account: Account, parentPath?: string): string {
    return generateAccountPath(account, parentPath);
  }

  // Account sorting helpers
  sortByCode(accounts: Account[]): Account[] {
    return sortAccountsByCode(accounts);
  }

  sortByName(accounts: Account[]): Account[] {
    return sortAccountsByName(accounts);
  }

  // Account filtering helpers
  filterActive(accounts: Account[]): Account[] {
    return filterActiveAccounts(accounts);
  }

  filterByType(accounts: Account[], accountType: Account['account_type']): Account[] {
    return filterAccountsByType(accounts, accountType);
  }

  // Account type helpers
  isAsset(account: Account): boolean {
    return isAssetAccount(account);
  }

  isLiability(account: Account): boolean {
    return isLiabilityAccount(account);
  }

  isEquity(account: Account): boolean {
    return isEquityAccount(account);
  }

  isRevenue(account: Account): boolean {
    return isRevenueAccount(account);
  }

  isExpense(account: Account): boolean {
    return isExpenseAccount(account);
  }

  /**
   * Get period-based trial balance using Postgres RPC
   */
  async getTrialBalancePeriod(
    organizationId: string,
    dateFrom: string,
    dateTo: string
  ): Promise<{ data: import('../types/accounting').TrialBalanceAccount[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase.rpc('trial_balance_period', {
        org_id: organizationId,
        date_from: dateFrom,
        date_to: dateTo,
      });
      if (error) {
        return { data: [], error: error.message };
      }
      return {
        data: (data || []).map((row: any) => ({
          id: row.id,
          code: row.code,
          name: row.name,
          account_type: row.account_type,
          parent_id: row.parent_id,
          opening_balance: Number(row.opening_balance),
          period_debits: Number(row.period_debits),
          period_credits: Number(row.period_credits),
          closing_balance: Number(row.closing_balance),
        })),
        error: null
      };
    } catch (error: any) {
      return { data: [], error: error.message || 'Failed to get trial balance (period)' };
    }
  }

  /**
   * Get general ledger drill-down for an account using Postgres RPC
   */
  async getGeneralLedgerDrilldown(
    organizationId: string,
    accountId: string,
    dateFrom: string,
    dateTo: string
  ): Promise<{ data: import('../types/accounting').GeneralLedgerTransaction[]; error: string | null }> {
    try {
      const { data, error } = await this.supabase.rpc('general_ledger_drilldown', {
        org_id: organizationId,
        account_id: accountId,
        date_from: dateFrom,
        date_to: dateTo,
      });
      if (error) {
        return { data: [], error: error.message };
      }
      return {
        data: (data || []).map((row: any) => ({
          journal_entry_id: row.journal_entry_id,
          entry_date: row.entry_date,
          description: row.description,
          debit: Number(row.debit),
          credit: Number(row.credit),
          balance: Number(row.balance),
        })),
        error: null
      };
    } catch (error: any) {
      return { data: [], error: error.message || 'Failed to get general ledger (drilldown)' };
    }
  }
}

// Singleton instance
export const accountService = new AccountService();