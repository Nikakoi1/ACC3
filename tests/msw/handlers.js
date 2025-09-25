/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend|accounting
 * @principles: ["Clarity Over Complexity", "Security & Access Control"]
 * @standards: ["Integration testing mocks"]
 * @last-updated: 2025-09-23
 */

const { http, HttpResponse, delay } = require('msw');

// In-memory store for organizations, conversations, and messages
const db = {
  organizations: [],
  accounts: [],
  conversations: [],
  messages: [],
};

let orgSeq = 1;
let convSeq = 1;
let msgSeq = 1;

function authOk(req) {
  const auth = req.headers.get('Authorization') || '';
  return auth.startsWith('Bearer ');
}

exports.handlers = [
  // Auth login
  http.post('/api/auth/login', async ({ request }) => {
    const body = await request.json();
    if (body?.email && body?.password) {
      return HttpResponse.json({ access_token: 'test-token' }, { status: 200 });
    }
    return HttpResponse.json({ error: 'invalid credentials' }, { status: 401 });
  }),

  // Organizations - create
  http.post('/api/organizations', async ({ request, cookies, params, requestId, ...ctx }) => {
    if (!authOk({ headers: request.headers })) {
      return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const org = {
      id: `org_${orgSeq++}`,
      name: body?.name || 'Org',
      functional_currency: body?.functional_currency || 'USD',
      reporting_period_start: body?.reporting_period_start || '2025-01-01',
      reporting_period_end: body?.reporting_period_end || '2025-12-31',
    };
    db.organizations.push(org);
    return HttpResponse.json({ organization: org }, { status: 201 });
  }),

  // Accounts - create
  http.post('/api/accounts', async ({ request }) => {
    if (!authOk({ headers: request.headers })) {
      return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const account = {
      id: `acct_${db.accounts.length + 1}`,
      organization_id: body.organization_id,
      code: body.code,
      name: body.name,
      account_type: body.account_type,
    };
    db.accounts.push(account);
    return HttpResponse.json({ account }, { status: 201 });
  }),

  // AI conversations - create
  http.post('/api/ai/conversations', async ({ request }) => {
    if (!authOk({ headers: request.headers })) {
      return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const orgId = body.organization_id;
    // Simple permission model: only orgs created in this session are accessible
    const org = db.organizations.find((o) => o.id === orgId);
    if (!org) {
      return HttpResponse.json({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
    }
    const conversation = {
      id: `conv_${convSeq++}`,
      organization_id: orgId,
      title: body.title || 'Conversation',
      status: 'active',
      messages: [],
      created_at: new Date().toISOString(),
    };
    db.conversations.push(conversation);
    return HttpResponse.json({ conversation }, { status: 201 });
  }),

  // AI messages - create and respond
  http.post('/api/ai/messages', async ({ request }) => {
    if (!authOk({ headers: request.headers })) {
      return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const conv = db.conversations.find((c) => c.id === body.conversation_id);
    if (!conv) {
      return HttpResponse.json({ error: 'conversation not found' }, { status: 404 });
    }

    const userMsg = {
      id: `msg_${msgSeq++}`,
      conversation_id: conv.id,
      content: body.content,
      message_type: 'user',
      created_at: new Date().toISOString(),
      language: body.language || 'en',
    };
    db.messages.push(userMsg);
    conv.messages.push(userMsg);

    // Fabricate a basic AI response
    const aiContent = (() => {
      const text = body.content.toLowerCase();
      if (text.includes('cash') && text.includes('balance')) {
        return 'The current cash balance is $10,000 based on the accounts and balances data.';
      }
      if (text.includes('receivable') && text.includes('payable')) {
        return 'Accounts receivable are amounts owed to you; accounts payable are amounts you owe. This is educational content.';
      }
      if (text.includes('received $5000') || text.includes('received 5000')) {
        return 'To record: debit Cash $5,000 and credit Revenue $5,000. This is transaction guidance.';
      }
      if (text.includes('income statement') || text.includes('business performance')) {
        return 'Analysis indicates revenue growth and manageable expenses. Include income_statement and financial_ratios context.';
      }
      if (text.includes('ბალანს')) { // Georgian
        return 'ბალანსის შედგენა გულისხმობს აქტივებისა და ვალდებულებების შეჯამებას კონკრეტული თარიღისთვის.';
      }
      if (text.includes('cash flow')) {
        return 'Following the cash flow analysis, prioritize maintaining positive operating cash flow.';
      }
      return 'Here is a helpful response.';
    })();

    const aiResponse = {
      id: `msg_${msgSeq++}`,
      conversation_id: conv.id,
      content: aiContent,
      message_type: 'assistant',
      created_at: new Date().toISOString(),
      language: body.language || 'en',
      response_type: (() => {
        const t = aiContent.toLowerCase();
        if (t.includes('transaction guidance')) return 'transaction_guidance';
        if (t.includes('analysis')) return 'financial_analysis';
        if (t.includes('educational')) return 'educational';
        return 'general';
      })(),
      context_used: (() => {
        const t = aiContent.toLowerCase();
        const ctx = [];
        if (t.includes('accounts') || t.includes('balances')) ctx.push('accounts', 'balances');
        if (t.includes('income_statement')) ctx.push('income_statement', 'financial_ratios');
        if (t.includes('educational')) ctx.push('accounting_principles');
        if (t.includes('cash flow')) ctx.push('conversation_history');
        return Array.from(new Set(ctx));
      })(),
      analysis_metrics: aiContent.toLowerCase().includes('analysis') ? {
        revenue_trends: {},
        expense_analysis: {},
        profitability_ratios: {},
      } : undefined,
      recommendations: aiContent.toLowerCase().includes('analysis') ? [
        { category: 'expenses', description: 'Review discretionary spending', priority: 'medium' },
      ] : undefined,
      suggested_entries: aiContent.toLowerCase().includes('debit cash') ? [
        {
          description: 'Customer payment for services',
          lines: [
            { debit_amount: 5000, credit_amount: 0, account_code: '1001' },
            { debit_amount: 0, credit_amount: 5000, account_code: '4001' },
          ],
        },
      ] : undefined,
    };

    db.messages.push(aiResponse);
    conv.messages.push(aiResponse);

    await delay(10);
    return HttpResponse.json({ message: userMsg, ai_response: aiResponse }, { status: 201 });
  }),

  // AI conversations - get one
  http.get('/api/ai/conversations/:id', async ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) return HttpResponse.json({ error: 'not found' }, { status: 404 });
    return HttpResponse.json({ conversation: conv }, { status: 200 });
  }),

  // AI conversations - list
  http.get('/api/ai/conversations', async ({ request }) => {
    const url = new URL(request.url);
    const orgId = url.searchParams.get('organization_id');
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const list = db.conversations.filter((c) => !orgId || c.organization_id === orgId);
    const filtered = search ? list.filter((c) => (c.title || '').toLowerCase().includes(search)) : list;
    return HttpResponse.json({ conversations: filtered }, { status: 200 });
  }),
];
