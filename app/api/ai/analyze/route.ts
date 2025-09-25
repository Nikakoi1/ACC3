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
import { AiRequest } from '@/lib/types/ai-context';
import { z } from 'zod';

const analyzeRequestSchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  analysis_type: z.enum(['financial_health', 'cash_flow', 'profit_analysis', 'budget_variance', 'trend_analysis']),
  data_context: z.object({
    period_start: z.string().datetime().optional(),
    period_end: z.string().datetime().optional(),
    accounts: z.array(z.string().uuid()).optional(),
    include_forecasting: z.boolean().optional().default(false),
    comparison_period: z.object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    }).optional(),
  }),
  prompt: z.string().min(1).max(2000).optional(),
  language: z.enum(['en', 'ka']).optional().default('en'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedRequest = analyzeRequestSchema.parse(body);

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

    // Generate AI analysis using available service methods
    let analysis;
    let error;

    if (validatedRequest.analysis_type === 'financial_health' || 
        validatedRequest.analysis_type === 'cash_flow' || 
        validatedRequest.analysis_type === 'profit_analysis') {
      const result = await aiService.generateFinancialInsights(validatedRequest.organization_id);
      analysis = result.data;
      error = result.error;
    } else {
      const result = await aiService.generateRecommendations(validatedRequest.organization_id);
      analysis = result.data;
      error = result.error;
    }

    if (error) {
      return NextResponse.json(
        {
          error: {
            code: 'ANALYSIS_ERROR',
            message: error,
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    if (!analysis) {
      return NextResponse.json(
        {
          error: {
            code: 'ANALYSIS_FAILED',
            message: 'Failed to generate analysis',
            details: {}
          },
          timestamp: new Date().toISOString(),
          request_id: crypto.randomUUID(),
        },
        { status: 500 }
      );
    }

    const response = {
      analysis: {
        analysis_type: validatedRequest.analysis_type,
        organization_id: validatedRequest.organization_id,
        generated_at: new Date().toISOString(),
        language: validatedRequest.language,
        results: analysis, // This will be an array of insights or recommendations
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
    console.error('AI analysis error:', error);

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