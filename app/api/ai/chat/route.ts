/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [Data Reliability, Security & Access Control]
 * @standards: [<200ms API response time, comprehensive error handling, type safety]
 * @last-updated: 2025-09-22
 */

import { NextRequest, NextResponse } from 'next/server';
import { aiService } from '@/lib/services/aiService';
import { CreateAiConversationInput, CreateAiMessageInput } from '@/lib/types/ai-context';
import { z } from 'zod';

const chatRequestSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  conversation_id: z.string().uuid('Invalid conversation ID').optional(),
  message: z.string().min(1).max(2000, 'Message too long'),
  conversation_type: z.enum(['general', 'transaction_analysis', 'financial_advice', 'compliance_help']).optional().default('general'),
  context: z.object({
    current_page: z.string().optional(),
    selected_accounts: z.array(z.string().uuid()).optional(),
    date_range: z.object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    }).optional(),
    transaction_ids: z.array(z.string().uuid()).optional(),
  }).optional(),
  language: z.enum(['en', 'ka']).optional().default('en'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedRequest = chatRequestSchema.parse(body);

    if (!validatedRequest.organization_id) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Organization ID is required',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

    let conversationId = validatedRequest.conversation_id;

    // Create new conversation if no conversation_id provided
    if (!conversationId) {
      const conversationInput: CreateAiConversationInput = {
        title: validatedRequest.message.substring(0, 50) + '...',
        status: 'active',
        organization_id: validatedRequest.organization_id,
        user_id: 'system', // In real implementation, get from auth
        conversation_type: validatedRequest.conversation_type as any,
        context_data: validatedRequest.context || {},
        related_account_ids: validatedRequest.context?.selected_accounts || [],
        related_journal_entry_ids: [],
        related_report_ids: [],
      };

      const { data: conversation, error: conversationError } = await aiService.createConversation(conversationInput);

      if (conversationError || !conversation) {
        return NextResponse.json(
          {
            error: {
              code: 'CONVERSATION_CREATION_ERROR',
              message: conversationError || 'Failed to create conversation',
              details: {}
            },
            timestamp: new Date().toISOString(),
            request_id: crypto.randomUUID(),
          },
          { status: 500 }
        );
      }

      conversationId = conversation.id;
    }

    // Add user message
    const messageInput: CreateAiMessageInput = {
      content: validatedRequest.message,
      role: 'user',
      organization_id: validatedRequest.organization_id,
      conversation_id: conversationId,
      message_order: 1,
      tokens_used: validatedRequest.message.length, // Simplified
      attached_files: [],
    };

    const { data: userMessage, error: messageError } = await aiService.addMessage(conversationId, messageInput);

    if (messageError || !userMessage) {
      return NextResponse.json(
        {
          error: {
            code: 'MESSAGE_ERROR',
            message: messageError || 'Failed to add message',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    // Generate AI response (simplified - in a real implementation, you'd call an AI service)
    const aiResponseContent = `I understand your question: "${validatedRequest.message}". As your AI accounting assistant, I'm here to help with financial analysis, reporting, and compliance questions.`;

    const aiMessageInput: CreateAiMessageInput = {
      content: aiResponseContent,
      role: 'assistant',
      organization_id: validatedRequest.organization_id,
      conversation_id: conversationId,
      message_order: 2,
      tokens_used: aiResponseContent.length,
      attached_files: [],
    };

    const { data: aiMessage, error: aiMessageError } = await aiService.addMessage(conversationId, aiMessageInput);

    if (aiMessageError || !aiMessage) {
      return NextResponse.json(
        {
          error: {
            code: 'AI_RESPONSE_ERROR',
            message: aiMessageError || 'Failed to generate AI response',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      conversation: {
        conversation_id: conversationId,
        messages: [
          {
            id: userMessage.id,
            content: userMessage.content,
            role: userMessage.role,
            created_at: userMessage.created_at,
          },
          {
            id: aiMessage.id,
            content: aiMessage.content,
            role: aiMessage.role,
            created_at: aiMessage.created_at,
          },
        ],
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': crypto.randomUUID(),
        'Cache-Control': 'private, no-cache',
      },
    });
  } catch (error) {
    console.error('AI chat error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request parameters',
            details: error.issues.map(issue => ({ 
              field: issue.path.join('.'), 
              message: issue.message 
            })),
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 400 }
      );
    }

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