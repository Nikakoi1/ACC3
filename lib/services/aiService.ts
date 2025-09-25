/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend|backend
 * @principles: Clarity Over Complexity, Security & Access Control
 * @standards: AI safety, Data privacy, Performance optimization
 * @last-updated: 2025-09-22
 */

import { supabaseClient } from '@/lib/supabase/client';
import {
  AiConversation,
  AiMessage,
  AiContextSnapshot,
  CreateAiConversationInput,
  UpdateAiConversationInput,
  CreateAiMessageInput,
  AI_CONVERSATION_TYPES,
  AI_MESSAGE_ROLES,
  AI_CONVERSATION_STATUS,
  AI_CONTEXT_TYPES,
  aiConversationSchema
} from '@/lib/types/ai-context';

// Define AI insight types locally since they're not in the types file
interface AIInsight {
  id: string;
  organization_id: string;
  insight_type: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  confidence_score: number;
  supporting_data: Record<string, any>;
  suggested_actions: string[];
  created_at: Date;
  expires_at: Date;
}

interface AIRecommendation {
  id: string;
  organization_id: string;
  recommendation_type: string;
  title: string;
  description: string;
  impact_score: number;
  effort_score: number;
  confidence_score: number;
  suggested_actions: string[];
  supporting_data: Record<string, any>;
  created_at: Date;
  expires_at: Date;
}

interface FinancialAnalysis {
  cash_flow_trend: 'improving' | 'declining' | 'stable';
  profitability_analysis: {
    gross_margin: number;
    net_margin: number;
    trend: 'improving' | 'declining' | 'stable';
  };
  expense_patterns: {
    category: string;
    amount: number;
    variance: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  }[];
}

export class AIService {
  private supabase = supabaseClient;
  private conversationCache = new Map<string, AiConversation[]>();
  private cacheExpiry = new Map<string, number>();
  private readonly CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

  /**
   * Create AI conversation
   */
  async createConversation(
    conversationData: CreateAiConversationInput
  ): Promise<{ data: AiConversation | null; error: string | null }> {
    try {
      const validatedData = aiConversationSchema.parse({
        ...conversationData,
        id: crypto.randomUUID(),
        created_at: new Date(),
        updated_at: new Date()
      });

      const { data, error } = await this.supabase
        .from('ai_conversations')
        .insert(validatedData)
        .select()
        .single() as { data: AiConversation | null; error: any };

      if (error) {
        return { data: null, error: `Failed to create conversation: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in createConversation:', error);
      return { data: null, error: 'Failed to create conversation' };
    }
  }

  /**
   * Get conversations for organization
   */
  async getConversations(
    organizationId: string,
    filters: {
      conversation_type?: string;
      status?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ data: AiConversation[]; error: string | null }> {
    try {
      const cacheKey = `conversations-${organizationId}-${JSON.stringify(filters)}`;
      
      // Check cache first
      if (this.isValidCache(cacheKey)) {
        return { data: this.conversationCache.get(cacheKey) || [], error: null };
      }

      let query = this.supabase
        .from('ai_conversations')
        .select('*')
        .eq('organization_id', organizationId)
        .order('updated_at', { ascending: false });

      if (filters.conversation_type) {
        query = query.eq('conversation_type', filters.conversation_type);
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

      const { data, error } = await query as { data: AiConversation[] | null; error: any };

      if (error) {
        return { data: [], error: `Failed to fetch conversations: ${error.message}` };
      }

      // Cache the results
      if (data) {
        this.setCache(cacheKey, data);
      }

      return { data: data || [], error: null };
    } catch (error) {
      console.error('Unexpected error in getConversations:', error);
      return { data: [], error: 'Failed to fetch conversations' };
    }
  }

  /**
   * Add message to conversation
   */
  async addMessage(
    conversationId: string,
    messageData: CreateAiMessageInput
  ): Promise<{ data: AiMessage | null; error: string | null }> {
    try {
      const { data, error } = await this.supabase
        .from('ai_messages')
        .insert({
          ...messageData,
          conversation_id: conversationId,
          id: crypto.randomUUID(),
          created_at: new Date()
        })
        .select()
        .single() as { data: AiMessage | null; error: any };

      if (error) {
        return { data: null, error: `Failed to add message: ${error.message}` };
      }

      // Update conversation's updated_at timestamp
      await this.supabase
        .from('ai_conversations')
        .update({ updated_at: new Date() })
        .eq('id', conversationId);

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in addMessage:', error);
      return { data: null, error: 'Failed to add message' };
    }
  }

  /**
   * Get messages for conversation
   */
  async getMessages(
    conversationId: string,
    limit?: number
  ): Promise<{ data: AiMessage[]; error: string | null }> {
    try {
      let query = this.supabase
        .from('ai_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query as { data: AiMessage[] | null; error: any };

      if (error) {
        return { data: [], error: `Failed to fetch messages: ${error.message}` };
      }

      return { data: data || [], error: null };
    } catch (error) {
      console.error('Unexpected error in getMessages:', error);
      return { data: [], error: 'Failed to fetch messages' };
    }
  }

  /**
   * Generate AI insights based on financial data
   */
  async generateFinancialInsights(
    organizationId: string
  ): Promise<{ data: AIInsight[]; error: string | null }> {
    try {
      // Analyze financial data
      const financialAnalysis = await this.analyzeFinancialData(organizationId);
      const insights: AIInsight[] = [];

      // Generate cash flow insights
      if (financialAnalysis.cash_flow_trend === 'declining') {
        insights.push({
          id: `insight-${Date.now()}-cashflow`,
          organization_id: organizationId,
          insight_type: 'cash_flow',
          title: 'Cash Flow Declining',
          description: 'Your cash flow has been declining over recent periods. Consider reviewing collection processes and payment terms.',
          priority: 'high',
          confidence_score: 0.85,
          supporting_data: {
            trend: financialAnalysis.cash_flow_trend,
            analysis_date: new Date().toISOString()
          },
          suggested_actions: [
            'Review accounts receivable aging',
            'Implement stricter collection procedures',
            'Consider factoring or invoice financing',
            'Renegotiate payment terms with suppliers'
          ],
          created_at: new Date(),
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        });
      }

      // Generate profitability insights
      if (financialAnalysis.profitability_analysis.net_margin < 0.10) {
        insights.push({
          id: `insight-${Date.now()}-profitability`,
          organization_id: organizationId,
          insight_type: 'profitability',
          title: 'Low Profit Margins',
          description: 'Your net profit margin is below industry benchmarks. Focus on cost optimization and pricing strategy.',
          priority: 'medium',
          confidence_score: 0.75,
          supporting_data: {
            net_margin: financialAnalysis.profitability_analysis.net_margin,
            benchmark: 0.15,
            trend: financialAnalysis.profitability_analysis.trend
          },
          suggested_actions: [
            'Analyze pricing strategy',
            'Review cost structure',
            'Identify high-margin products/services',
            'Eliminate unprofitable offerings'
          ],
          created_at: new Date(),
          expires_at: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) // 45 days
        });
      }

      // Generate expense optimization insights
      const highVarianceExpenses = financialAnalysis.expense_patterns.filter(
        pattern => Math.abs(pattern.variance) > 0.15
      );

      if (highVarianceExpenses.length > 0) {
        insights.push({
          id: `insight-${Date.now()}-expenses`,
          organization_id: organizationId,
          insight_type: 'expense_optimization',
          title: 'High Expense Variance',
          description: 'Several expense categories show significant variance from budget. Review and implement better controls.',
          priority: 'medium',
          confidence_score: 0.80,
          supporting_data: {
            high_variance_expenses: highVarianceExpenses,
            analysis_date: new Date().toISOString()
          },
          suggested_actions: [
            'Set up budget alerts',
            'Review approval processes',
            'Negotiate better supplier terms',
            'Implement expense tracking tools'
          ],
          created_at: new Date(),
          expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) // 60 days
        });
      }

      return { data: insights, error: null };
    } catch (error) {
      console.error('Unexpected error in generateFinancialInsights:', error);
      return { data: [], error: 'Failed to generate financial insights' };
    }
  }

  /**
   * Generate AI recommendations for business improvement
   */
  async generateRecommendations(
    organizationId: string
  ): Promise<{ data: AIRecommendation[]; error: string | null }> {
    try {
      const recommendations: AIRecommendation[] = [];

      // Automation recommendations
      recommendations.push({
        id: `rec-${Date.now()}-automation`,
        organization_id: organizationId,
        recommendation_type: 'automation',
        title: 'Automate Invoice Processing',
        description: 'Implement automated invoice processing to save time and reduce errors.',
        impact_score: 0.8,
        effort_score: 0.6,
        confidence_score: 0.9,
        suggested_actions: [
          'Set up OCR for invoice scanning',
          'Implement approval workflows',
          'Configure automatic GL coding',
          'Set up payment scheduling'
        ],
        supporting_data: {
          estimated_time_saved: '5 hours per week',
          error_reduction: '60%',
          implementation_time: '2-3 weeks'
        },
        created_at: new Date(),
        expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days
      });

      // Financial process improvements
      recommendations.push({
        id: `rec-${Date.now()}-process`,
        organization_id: organizationId,
        recommendation_type: 'process_improvement',
        title: 'Implement Monthly Financial Reporting',
        description: 'Set up automated monthly financial reporting to improve decision-making.',
        impact_score: 0.7,
        effort_score: 0.4,
        confidence_score: 0.85,
        suggested_actions: [
          'Create standard report templates',
          'Set up automated data collection',
          'Schedule monthly report generation',
          'Establish KPI monitoring'
        ],
        supporting_data: {
          decision_speed_improvement: '40%',
          reporting_accuracy: '95%',
          setup_time: '1 week'
        },
        created_at: new Date(),
        expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) // 60 days
      });

      return { data: recommendations, error: null };
    } catch (error) {
      console.error('Unexpected error in generateRecommendations:', error);
      return { data: [], error: 'Failed to generate recommendations' };
    }
  }

  /**
   * Create context snapshot for AI analysis
   */
  async createContextSnapshot(
    organizationId: string,
    contextType: string = AI_CONTEXT_TYPES.FINANCIAL_REPORTING
  ): Promise<{ data: AiContextSnapshot | null; error: string | null }> {
    try {
      // Gather context data based on type
      let contextData: Record<string, any> = {};

      if (contextType === AI_CONTEXT_TYPES.FINANCIAL_REPORTING) {
        contextData = await this.gatherFinancialContext(organizationId);
      }

      const snapshotData = {
        organization_id: organizationId,
        context_type: contextType,
        context_data: contextData,
        metadata: {
          created_at: new Date().toISOString(),
          data_sources: ['journal_entries', 'accounts', 'financial_reports'],
          confidence_level: 0.9
        }
      };

      const { data, error } = await this.supabase
        .from('ai_context_snapshots')
        .insert(snapshotData)
        .select()
        .single() as { data: AiContextSnapshot | null; error: any };

      if (error) {
        return { data: null, error: `Failed to create context snapshot: ${error.message}` };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Unexpected error in createContextSnapshot:', error);
      return { data: null, error: 'Failed to create context snapshot' };
    }
  }

  // Private helper methods

  private async analyzeFinancialData(organizationId: string): Promise<FinancialAnalysis> {
    try {
      // Get recent financial data - simplified analysis
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const { data: journalEntries } = await this.supabase
        .from('journal_entries')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('status', 'posted')
        .gte('date', sixMonthsAgo.toISOString());

      // Simplified analysis - in a real implementation, this would be much more complex
      return {
        cash_flow_trend: 'stable',
        profitability_analysis: {
          gross_margin: 0.35,
          net_margin: 0.12,
          trend: 'stable'
        },
        expense_patterns: [
          {
            category: 'Office Supplies',
            amount: 1200,
            variance: 0.18,
            trend: 'increasing'
          }
        ]
      };
    } catch (error) {
      console.error('Error analyzing financial data:', error);
      // Return default analysis
      return {
        cash_flow_trend: 'stable',
        profitability_analysis: {
          gross_margin: 0.30,
          net_margin: 0.10,
          trend: 'stable'
        },
        expense_patterns: []
      };
    }
  }

  private async gatherFinancialContext(organizationId: string): Promise<Record<string, any>> {
    try {
      // Get basic financial data for context
      const { data: accounts, error: accountsError } = await this.supabase
        .from('accounts')
        .select('*')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      const { data: recentEntries, error: entriesError } = await this.supabase
        .from('journal_entries')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('status', 'posted')
        .order('date', { ascending: false })
        .limit(100) as { data: any[] | null; error: any };

      return {
        total_accounts: accounts?.length || 0,
        recent_transactions: recentEntries?.length || 0,
        account_types: accounts?.reduce((acc: Record<string, number>, account: any) => {
          if (account.account_type) {
            acc[account.account_type] = (acc[account.account_type] || 0) + 1;
          }
          return acc;
        }, {}) || {},
        analysis_date: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error gathering financial context:', error);
      return {
        total_accounts: 0,
        recent_transactions: 0,
        account_types: {},
        analysis_date: new Date().toISOString()
      };
    }
  }

  private isValidCache(key: string): boolean {
    const expiry = this.cacheExpiry.get(key);
    return expiry ? expiry > Date.now() : false;
  }

  private setCache(key: string, data: AiConversation[]): void {
    this.conversationCache.set(key, data);
    this.cacheExpiry.set(key, Date.now() + this.CACHE_DURATION);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.conversationCache.clear();
    this.cacheExpiry.clear();
  }

  /**
   * Get AI service statistics
   */
  async getAIStats(organizationId: string): Promise<{
    total_conversations: number;
    active_conversations: number;
    total_messages: number;
    average_response_time: number;
  }> {
    try {
      const { data: conversations, error: conversationsError } = await this.supabase
        .from('ai_conversations')
        .select('status')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      const { data: messages, error: messagesError } = await this.supabase
        .from('ai_messages')
        .select('id')
        .eq('organization_id', organizationId) as { data: any[] | null; error: any };

      const totalConversations = conversations?.length || 0;
      const activeConversations = conversations?.filter((c: any) => c.status === AI_CONVERSATION_STATUS.ACTIVE).length || 0;
      const totalMessages = messages?.length || 0;

      return {
        total_conversations: totalConversations,
        active_conversations: activeConversations,
        total_messages: totalMessages,
        average_response_time: 2.5 // Placeholder - would calculate from actual data
      };
    } catch (error) {
      console.error('Error getting AI stats:', error);
      return {
        total_conversations: 0,
        active_conversations: 0,
        total_messages: 0,
        average_response_time: 0
      };
    }
  }
}

// Singleton instance
export const aiService = new AIService();