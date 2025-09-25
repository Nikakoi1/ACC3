/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Clarity Over Complexity, Data Reliability, Double-Entry Integrity
 * @standards: Financial reporting accuracy, Performance optimization, Audit compliance
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import {
  FinancialReport,
  CreateFinancialReportInput,
  UpdateFinancialReportInput,
  REPORT_TYPES,
  REPORT_STATUS,
  REPORT_FORMATS,
  financialReportSchema
} from '@/lib/types/report';
import {
  Account,
  AccountType
} from '@/lib/types/account';

// Define report data structures
interface AccountSummary {
  account_id: string;
  account_code: string;
  account_name: string;
  balance: number;
  parent_id?: string;
}

interface ReportPeriod {
  name: string;
  from_date: Date;
  to_date: Date;
  period_type: 'year' | 'quarter' | 'month' | 'custom';
}

interface BalanceSheetData {
  organization_id: string;
  as_of_date: Date;
  assets: AccountSummary[];
  liabilities: AccountSummary[];
  equity: AccountSummary[];
  total_assets: number;
  total_liabilities: number;
  total_equity: number;
  is_balanced: boolean;
}

interface IncomeStatementData {
  organization_id: string;
  period: ReportPeriod;
  revenue: AccountSummary[];
  expenses: AccountSummary[];
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  gross_profit: number;
}

interface TrialBalanceData {
  organization_id: string;
  as_of_date: Date;
  accounts: (AccountSummary & {
    account_type: AccountType;
    debit_balance: number;
    credit_balance: number;
  })[];
  total_debits: number;
  total_credits: number;
  is_balanced: boolean;
}

interface CashFlowData {
  organization_id: string;
  period: ReportPeriod;
  operating_activities: AccountSummary[];
  investing_activities: AccountSummary[];
  financing_activities: AccountSummary[];
  net_cash_flow: number;
  beginning_cash: number;
  ending_cash: number;
}

export class ReportService {
  private supabase = supabaseClient;
  private reportCache = new Map<string, any>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 10 * 60 * 1000; // 10 minutes

  /**
   * Generate Balance Sheet report
   */
  async generateBalanceSheet(
    organizationId: string,
    asOfDate: Date = new Date()
  ): Promise<{ data: BalanceSheetData | null; error: string | null }> {
    try {
      const cacheKey = `balance-sheet-${organizationId}-${asOfDate.toISOString()}`;
      
      // Check cache first
      if (this.isValidCache(cacheKey)) {
        return { data: this.reportCache.get(cacheKey), error: null };
      }

      // Get all accounts for the organization
      const { data: accounts, error: accountsError } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      if (accountsError || !accounts) {
        return { data: null, error: `Failed to fetch accounts: ${accountsError?.message || 'Unknown error'}` };
      }

      // Get journal entry lines for balance calculation
      const { data: journalLines, error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .select('*')
        .eq('organization_id', organizationId)
        .lte('date', asOfDate.toISOString()) as { data: any[] | null; error: any };

      if (linesError) {
        return { data: null, error: `Failed to fetch journal lines: ${linesError.message}` };
      }

      // Calculate balances for each account
      const accountBalances = accounts.map((account: any) => {
        const accountLines = (journalLines || []).filter((line: any) => line.account_id === account.id);
        const balance = this.calculateAccountBalance(account, accountLines);
        
        return {
          account_id: account.id,
          account_code: account.code,
          account_name: account.name,
          balance,
          parent_id: account.parent_id
        };
      });

      // Group accounts by type
      const assets = accountBalances.filter(item => 
        accounts.find((acc: any) => acc.id === item.account_id)?.account_type === 'asset'
      );
      
      const liabilities = accountBalances.filter(item => 
        accounts.find((acc: any) => acc.id === item.account_id)?.account_type === 'liability'
      );
      
      const equity = accountBalances.filter(item => 
        accounts.find((acc: any) => acc.id === item.account_id)?.account_type === 'equity'
      );

      // Calculate totals
      const totalAssets = assets.reduce((sum, item) => sum + item.balance, 0);
      const totalLiabilities = liabilities.reduce((sum, item) => sum + item.balance, 0);
      const totalEquity = equity.reduce((sum, item) => sum + item.balance, 0);

      const balanceSheet: BalanceSheetData = {
        organization_id: organizationId,
        as_of_date: asOfDate,
        assets,
        liabilities,
        equity,
        total_assets: totalAssets,
        total_liabilities: totalLiabilities,
        total_equity: totalEquity,
        is_balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01
      };

      // Cache the result
      this.setCache(cacheKey, balanceSheet);

      return { data: balanceSheet, error: null };
    } catch (error) {
      console.error('Unexpected error in generateBalanceSheet:', error);
      return { data: null, error: 'Failed to generate balance sheet' };
    }
  }

  /**
   * Generate Income Statement report
   */
  async generateIncomeStatement(
    organizationId: string,
    fromDate: Date,
    toDate: Date
  ): Promise<{ data: IncomeStatementData | null; error: string | null }> {
    try {
      const cacheKey = `income-statement-${organizationId}-${fromDate.toISOString()}-${toDate.toISOString()}`;
      
      // Check cache first
      if (this.isValidCache(cacheKey)) {
        return { data: this.reportCache.get(cacheKey), error: null };
      }

      // Get all accounts for the organization
      const { data: accounts, error: accountsError } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      if (accountsError || !accounts) {
        return { data: null, error: `Failed to fetch accounts: ${accountsError?.message || 'Unknown error'}` };
      }

      // Get journal entry lines for the period
      const { data: journalLines, error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('date', fromDate.toISOString())
        .lte('date', toDate.toISOString()) as { data: any[] | null; error: any };

      if (linesError) {
        return { data: null, error: `Failed to fetch journal lines: ${linesError.message}` };
      }

      // Calculate balances for each account
      const accountBalances = accounts.map((account: any) => {
        const accountLines = (journalLines || []).filter((line: any) => line.account_id === account.id);
        const balance = this.calculateAccountBalance(account, accountLines);
        
        return {
          account_id: account.id,
          account_code: account.code,
          account_name: account.name,
          balance,
          parent_id: account.parent_id
        };
      });

      // Group accounts by type
      const revenue = accountBalances.filter(item => 
        accounts.find((acc: any) => acc.id === item.account_id)?.account_type === 'revenue'
      );
      
      const expenses = accountBalances.filter(item => 
        accounts.find((acc: any) => acc.id === item.account_id)?.account_type === 'expense'
      );

      // Calculate totals
      const totalRevenue = revenue.reduce((sum, item) => sum + Math.abs(item.balance), 0);
      const totalExpenses = expenses.reduce((sum, item) => sum + item.balance, 0);
      const netIncome = totalRevenue - totalExpenses;

      const incomeStatement: IncomeStatementData = {
        organization_id: organizationId,
        period: {
          name: `${fromDate.toDateString()} to ${toDate.toDateString()}`,
          from_date: fromDate,
          to_date: toDate,
          period_type: 'custom'
        },
        revenue,
        expenses,
        total_revenue: totalRevenue,
        total_expenses: totalExpenses,
        net_income: netIncome,
        gross_profit: totalRevenue // Simplified - would need cost of goods sold calculation
      };

      // Cache the result
      this.setCache(cacheKey, incomeStatement);

      return { data: incomeStatement, error: null };
    } catch (error) {
      console.error('Unexpected error in generateIncomeStatement:', error);
      return { data: null, error: 'Failed to generate income statement' };
    }
  }

  /**
   * Generate Trial Balance report
   */
  async generateTrialBalance(
    organizationId: string,
    asOfDate: Date = new Date()
  ): Promise<{ data: TrialBalanceData | null; error: string | null }> {
    try {
      const cacheKey = `trial-balance-${organizationId}-${asOfDate.toISOString()}`;
      
      // Check cache first
      if (this.isValidCache(cacheKey)) {
        return { data: this.reportCache.get(cacheKey), error: null };
      }

      // Get all accounts for the organization
      const { data: accounts, error: accountsError } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      if (accountsError || !accounts) {
        return { data: null, error: `Failed to fetch accounts: ${accountsError?.message || 'Unknown error'}` };
      }

      // Get journal entry lines for balance calculation
      const { data: journalLines, error: linesError } = await this.supabase
        .from('journal_entry_lines')
        .select('*')
        .eq('organization_id', organizationId)
        .lte('date', asOfDate.toISOString()) as { data: any[] | null; error: any };

      if (linesError) {
        return { data: null, error: `Failed to fetch journal lines: ${linesError.message}` };
      }

      // Calculate balances for each account
      const accountDetails = accounts.map((account: any) => {
        const accountLines = (journalLines || []).filter((line: any) => line.account_id === account.id);
        const balance = this.calculateAccountBalance(account, accountLines);
        const isDebitBalance = ['asset', 'expense'].includes(account.account_type);
        
        return {
          account_id: account.id,
          account_code: account.code,
          account_name: account.name,
          account_type: account.account_type,
          balance,
          debit_balance: isDebitBalance && balance > 0 ? balance : 0,
          credit_balance: !isDebitBalance && balance > 0 ? balance : 0,
          parent_id: account.parent_id
        };
      });

      // Calculate totals
      const totalDebits = accountDetails.reduce((sum, item) => sum + item.debit_balance, 0);
      const totalCredits = accountDetails.reduce((sum, item) => sum + item.credit_balance, 0);

      const trialBalance: TrialBalanceData = {
        organization_id: organizationId,
        as_of_date: asOfDate,
        accounts: accountDetails,
        total_debits: totalDebits,
        total_credits: totalCredits,
        is_balanced: Math.abs(totalDebits - totalCredits) < 0.01
      };

      // Cache the result
      this.setCache(cacheKey, trialBalance);

      return { data: trialBalance, error: null };
    } catch (error) {
      console.error('Unexpected error in generateTrialBalance:', error);
      return { data: null, error: 'Failed to generate trial balance' };
    }
  }

  /**
   * Create financial report record
   */
  async createReport(
    reportData: CreateFinancialReportInput
  ): Promise<{ data: FinancialReport | null; error: string | null }> {
    try {
      const validatedData = financialReportSchema.parse({
        ...reportData,
        id: crypto.randomUUID(),
        created_at: new Date(),
        updated_at: new Date()
      });

      const { data, error } = await this.supabase
        .from('financial_reports')
        .insert(validatedData)
        .select()
        .single() as { data: FinancialReport | null; error: any };

      if (error) {
        return { data: null, error: `Failed to create report: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in createReport:', error);
      return { data: null, error: 'Failed to create report' };
    }
  }

  /**
   * Get reports for organization
   */
  async getReports(
    organizationId: string,
    filters: {
      report_type?: string;
      status?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ data: FinancialReport[]; error: string | null }> {
    try {
      let query = this.supabase
        .from('financial_reports')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (filters.report_type) {
        query = query.eq('report_type', filters.report_type);
      }

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      if (filters.limit) {
        query = query.limit(filters.limit);
      }

      if (filters.offset) {
        query = query.range(filters.offset, filters.offset + (filters.limit || 50) - 1);
      }

      const { data, error } = await query as { data: FinancialReport[] | null; error: any };

      if (error) {
        return { data: [], error: `Failed to fetch reports: ${error.message}` };
      }

      return { data: data || [], error: null };
    } catch (error) {
      console.error('Unexpected error in getReports:', error);
      return { data: [], error: 'Failed to fetch reports' };
    }
  }

  /**
   * Update report
   */
  async updateReport(
    reportId: string,
    updateData: UpdateFinancialReportInput
  ): Promise<{ data: FinancialReport | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('financial_reports')
        .update({
          ...updateData,
          updated_at: new Date()
        })
        .eq('id', reportId)
        .select()
        .single() as { data: FinancialReport | null; error: any };

      if (error) {
        return { data: null, error: `Failed to update report: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in updateReport:', error);
      return { data: null, error: 'Failed to update report' };
    }
  }

  /**
   * Delete report
   */
  async deleteReport(reportId: string): Promise<{ error: string | null }> {
    try {
      const { error } = await this.supabase
        .from('financial_reports')
        .delete()
        .eq('id', reportId);

      if (error) {
        return { error: `Failed to delete report: ${error.message}` };
      }

      return { error: null };
    } catch (error) {
      console.error('Unexpected error in deleteReport:', error);
      return { error: 'Failed to delete report' };
    }
  }

  // Private helper methods

  private calculateAccountBalance(account: any, lines: any[]): number {
    if (!lines || lines.length === 0) return 0;

    const totalDebits = lines.reduce((sum, line) => sum + (line.debit_amount || 0), 0);
    const totalCredits = lines.reduce((sum, line) => sum + (line.credit_amount || 0), 0);

    // Normal balance logic
    if (account.normal_balance === 'debit') {
      return totalDebits - totalCredits;
    } else {
      return totalCredits - totalDebits;
    }
  }

  private isValidCache(key: string): boolean {
    const expiry = this.cacheExpiry.get(key);
    return expiry ? expiry > Date.now() : false;
  }

  private setCache(key: string, data: any): void {
    this.reportCache.set(key, data);
    this.cacheExpiry.set(key, Date.now() + this.CACHE_DURATION);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.reportCache.clear();
    this.cacheExpiry.clear();
  }

  /**
   * Get report generation statistics
   */
  async getReportStats(organizationId: string): Promise<{
    total_reports: number;
    reports_by_type: Record<string, number>;
    recent_reports: number;
  }> {
    try {
      const { data: reports, error } = await this.supabase
        .from('financial_reports')
        .select('report_type, created_at')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      if (error || !reports) {
        return {
          total_reports: 0,
          reports_by_type: {},
          recent_reports: 0
        };
      }

      const totalReports = reports.length;
      const reportsByType = reports.reduce((acc: Record<string, number>, report: any) => {
        acc[report.report_type] = (acc[report.report_type] || 0) + 1;
        return acc;
      }, {});

      // Count reports from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentReports = reports.filter((report: any) => 
        new Date(report.created_at) > thirtyDaysAgo
      ).length;

      return {
        total_reports: totalReports,
        reports_by_type: reportsByType,
        recent_reports: recentReports
      };
    } catch (error) {
      console.error('Error getting report stats:', error);
      return {
        total_reports: 0,
        reports_by_type: {},
        recent_reports: 0
      };
    }
  }
}

// Singleton instance
export const reportService = new ReportService();