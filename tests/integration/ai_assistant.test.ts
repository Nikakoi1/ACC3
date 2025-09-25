/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: accounting|frontend
 * @principles: Clarity Over Complexity, Security & Access Control
 * @standards: Integration testing, AI assistant functionality
 * @last-updated: 2025-09-22
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';

// T064 - Integration test AI assistant functionality
describe('AI Assistant Integration - Integration Test', () => {
  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  let authToken: string;
  let organizationId: string;
  let conversationId: string;
  
  beforeAll(async () => {
    console.log('Setting up AI assistant integration tests...');
    
    // Authenticate first
    const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'testpassword123'
      }),
    });
    
    const authResult = await loginResponse.json();
    authToken = authResult.access_token;

    // Create test organization
    const orgResponse = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'AI Assistant Test Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const orgResult = await orgResponse.json();
    organizationId = orgResult.organization.id;

    // Set up test data (accounts and transactions) for AI to analyze
    const accounts = [
      { code: '1001', name: 'Cash', type: 'asset' },
      { code: '4001', name: 'Sales Revenue', type: 'revenue' },
      { code: '5001', name: 'Office Expenses', type: 'expense' }
    ];

    for (const account of accounts) {
      await fetch(`${BASE_URL}/api/accounts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organization_id: organizationId,
          code: account.code,
          name: account.name,
          account_type: account.type
        }),
      });
    }
  });

  afterAll(async () => {
    console.log('Cleaning up AI assistant integration tests...');
  });

  test('should start new AI conversation', async () => {
    const conversationResponse = await fetch(`${BASE_URL}/api/ai/conversations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        title: 'Financial Analysis Help'
      }),
    });

    // Will FAIL initially - AI assistant API not implemented
    expect(conversationResponse.status).toBe(201);

    const conversation = await conversationResponse.json();
    expect(conversation.conversation).toHaveProperty('id');
    expect(conversation.conversation.title).toBe('Financial Analysis Help');
    expect(conversation.conversation.organization_id).toBe(organizationId);
    expect(conversation.conversation.status).toBe('active');
    expect(conversation.conversation.messages).toHaveLength(0);

    conversationId = conversation.conversation.id;
  });

  test('should send message to AI assistant and receive response', async () => {
    const messageData = {
      conversation_id: conversationId,
      content: 'Can you help me understand my cash flow? Show me the current cash balance.',
      message_type: 'user'
    };

    const messageResponse = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messageData),
    });

    expect(messageResponse.status).toBe(201);

    const messageResult = await messageResponse.json();
    expect(messageResult.message.content).toBe(messageData.content);
    expect(messageResult.message.message_type).toBe('user');
    expect(messageResult.message.conversation_id).toBe(conversationId);

    // Check that AI response was generated
    expect(messageResult.ai_response).toBeDefined();
    expect(messageResult.ai_response.message_type).toBe('assistant');
    expect(messageResult.ai_response.content).toContain('cash');
    expect(messageResult.ai_response.content.length).toBeGreaterThan(50);

    // Check that AI response includes data context
    expect(messageResult.ai_response.context_used).toEqual(
      expect.arrayContaining(['accounts', 'balances'])
    );
  });

  test('should handle accounting terminology questions', async () => {
    const terminologyQuestion = {
      conversation_id: conversationId,
      content: 'What is the difference between accounts receivable and accounts payable?',
      message_type: 'user'
    };

    const response = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(terminologyQuestion),
    });

    expect(response.status).toBe(201);

    const result = await response.json();
    const aiResponse = result.ai_response;

    // Verify AI provides educational content
    expect(aiResponse.content).toContain('receivable');
    expect(aiResponse.content).toContain('payable');
    expect(aiResponse.content.length).toBeGreaterThan(100);
    expect(aiResponse.message_type).toBe('assistant');

    // Should be marked as educational content
    expect(aiResponse.response_type).toBe('educational');
    expect(aiResponse.context_used).toEqual(
      expect.arrayContaining(['accounting_principles'])
    );
  });

  test('should provide transaction entry suggestions', async () => {
    const transactionQuestion = {
      conversation_id: conversationId,
      content: 'I received $5000 cash from a customer for services. How do I record this transaction?',
      message_type: 'user'
    };

    const response = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(transactionQuestion),
    });

    expect(response.status).toBe(201);

    const result = await response.json();
    const aiResponse = result.ai_response;

    // Verify AI suggests proper journal entry
    expect(aiResponse.content).toContain('debit');
    expect(aiResponse.content).toContain('credit');
    expect(aiResponse.content).toContain('Cash');
    expect(aiResponse.content).toContain('Revenue');
    expect(aiResponse.response_type).toBe('transaction_guidance');

    // Should include suggested journal entry structure
    expect(aiResponse.suggested_entries).toHaveLength(1);
    const suggestedEntry = aiResponse.suggested_entries[0];
    
    expect(suggestedEntry.description).toContain('customer');
    expect(suggestedEntry.lines).toHaveLength(2);
    expect(suggestedEntry.lines[0].debit_amount).toBe(5000);
    expect(suggestedEntry.lines[0].credit_amount).toBe(0);
    expect(suggestedEntry.lines[1].debit_amount).toBe(0);
    expect(suggestedEntry.lines[1].credit_amount).toBe(5000);
  });

  test('should analyze financial reports with AI insights', async () => {
    const reportQuestion = {
      conversation_id: conversationId,
      content: 'Can you analyze my income statement and provide insights on my business performance?',
      message_type: 'user'
    };

    const response = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reportQuestion),
    });

    expect(response.status).toBe(201);

    const result = await response.json();
    const aiResponse = result.ai_response;

    // Verify AI provides analytical insights
    expect(aiResponse.response_type).toBe('financial_analysis');
    expect(aiResponse.content.length).toBeGreaterThan(200);
    expect(aiResponse.context_used).toEqual(
      expect.arrayContaining(['income_statement', 'financial_ratios'])
    );

    // Should include specific financial metrics
    expect(aiResponse.analysis_metrics).toBeDefined();
    expect(aiResponse.analysis_metrics).toEqual(
      expect.objectContaining({
        revenue_trends: expect.any(Object),
        expense_analysis: expect.any(Object),
        profitability_ratios: expect.any(Object)
      })
    );

    // Should provide actionable recommendations
    expect(aiResponse.recommendations).toBeDefined();
    expect(aiResponse.recommendations.length).toBeGreaterThan(0);
    aiResponse.recommendations.forEach((rec: any) => {
      expect(rec).toHaveProperty('category');
      expect(rec).toHaveProperty('description');
      expect(rec).toHaveProperty('priority');
    });
  });

  test('should handle multilingual AI conversations', async () => {
    // Test Georgian language query
    const georgianQuestion = {
      conversation_id: conversationId,
      content: 'ახსენი რა არის ბალანსის შედგენა?', // "Explain what is balance sheet?"
      message_type: 'user',
      language: 'ka'
    };

    const response = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
        'Accept-Language': 'ka-GE'
      },
      body: JSON.stringify(georgianQuestion),
    });

    expect(response.status).toBe(201);

    const result = await response.json();
    const aiResponse = result.ai_response;

    // Verify AI responds in Georgian
    expect(aiResponse.language).toBe('ka');
    expect(aiResponse.content).toMatch(/[ა-ჰ]/); // Contains Georgian characters
    expect(aiResponse.content.length).toBeGreaterThan(100);
    expect(aiResponse.response_type).toBe('educational');
  });

  test('should maintain conversation context and history', async () => {
    // Send follow-up question that references previous conversation
    const followUpQuestion = {
      conversation_id: conversationId,
      content: 'Based on the cash flow analysis you just provided, what should I do next?',
      message_type: 'user'
    };

    const response = await fetch(`${BASE_URL}/api/ai/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(followUpQuestion),
    });

    expect(response.status).toBe(201);

    const result = await response.json();
    const aiResponse = result.ai_response;

    // Verify AI maintains context from previous messages
    expect(aiResponse.content).toContain('cash flow');
    expect(aiResponse.context_used).toEqual(
      expect.arrayContaining(['conversation_history'])
    );

    // Get full conversation to verify message history
    const conversationResponse = await fetch(`${BASE_URL}/api/ai/conversations/${conversationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(conversationResponse.status).toBe(200);
    const conversationData = await conversationResponse.json();
    
    // Should have multiple messages in conversation
    expect(conversationData.conversation.messages.length).toBeGreaterThan(8); // 4 user + 4 AI responses
    
    // Messages should be ordered chronologically
    const messages = conversationData.conversation.messages;
    for (let i = 1; i < messages.length; i++) {
      expect(new Date(messages[i].created_at).getTime()).toBeGreaterThanOrEqual(
        new Date(messages[i-1].created_at).getTime()
      );
    }
  });

  test('should handle AI assistant security and permissions', async () => {
    // Create another organization
    const org2Response = await fetch(`${BASE_URL}/api/organizations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Unauthorized AI Org',
        functional_currency: 'USD',
        reporting_period_start: '2025-01-01',
        reporting_period_end: '2025-12-31'
      }),
    });
    
    const org2Result = await org2Response.json();
    const unauthorizedOrgId = org2Result.organization.id;

    // Try to create conversation for organization user doesn't have access to
    const unauthorizedConversationResponse = await fetch(`${BASE_URL}/api/ai/conversations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: unauthorizedOrgId,
        title: 'Unauthorized Conversation'
      }),
    });

    // Should be denied
    expect(unauthorizedConversationResponse.status).toBe(403);

    const errorData = await unauthorizedConversationResponse.json();
    expect(errorData.error.code).toBe('PERMISSION_DENIED');
    expect(errorData.error.message).toContain('organization');
  });

  test('should list and filter AI conversations', async () => {
    // Create multiple conversations
    const conversations = [
      'Cash Flow Analysis',
      'Account Reconciliation Help',
      'Monthly Closing Process'
    ];

    const createdConversations = [];

    for (const title of conversations) {
      const response = await fetch(`${BASE_URL}/api/ai/conversations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organization_id: organizationId,
          title: title
        }),
      });

      expect(response.status).toBe(201);
      const result = await response.json();
      createdConversations.push(result.conversation);
    }

    // List all conversations for organization
    const listResponse = await fetch(`${BASE_URL}/api/ai/conversations?organization_id=${organizationId}`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(listResponse.status).toBe(200);
    const listResult = await listResponse.json();
    
    expect(listResult.conversations.length).toBeGreaterThanOrEqual(4); // Original + 3 new
    
    // Verify filtering by title
    const filterResponse = await fetch(`${BASE_URL}/api/ai/conversations?organization_id=${organizationId}&search=Cash`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
    });

    expect(filterResponse.status).toBe(200);
    const filterResult = await filterResponse.json();
    
    expect(filterResult.conversations.length).toBeGreaterThanOrEqual(1);
    filterResult.conversations.forEach((conv: any) => {
      expect(conv.title.toLowerCase()).toContain('cash');
    });
  });
});