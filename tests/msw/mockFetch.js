/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend|accounting
 * @principles: ["Clarity Over Complexity", "Security & Access Control"]
 * @standards: ["Integration testing mocks"]
 * @last-updated: 2025-09-23
 */

// Minimal in-memory mock for fetch when MSW is not available.
// Covers core integration endpoints with simple in-memory state.

const db = {
  organizations: [],
  accounts: [],
  conversations: [],
  messages: [],
  journalEntries: [],
  orgLanguage: {}, // { [orgId]: 'en' | 'ka' }
  memberships: {}, // { [orgId]: Set<userId> }
};

let orgSeq = 1;
let convSeq = 1;
let msgSeq = 1;
let acctSeq = 1;
let jeSeq = 1;

function jsonResponse(data, init = {}) {
  const body = JSON.stringify(data);
  const headers = new Headers({ 'Content-Type': 'application/json', ...(init.headers || {}) });
  return new Response(body, { status: init.status || 200, headers });
}

function textResponse(text, init = {}) {
  const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', ...(init.headers || {}) });
  return new Response(text, { status: init.status || 200, headers });
}

function bufferResponse(buffer, init = {}) {
  return new Response(buffer, { status: init.status || 200, headers: init.headers ? new Headers(init.headers) : undefined });
}

function unauthorized() {
  return jsonResponse({ error: 'unauthorized' }, { status: 401 });
}

function parseUrl(input) {
  try {
    return new URL(input, 'http://localhost');
  } catch {
    return new URL('http://localhost');
  }
}

async function readJson(req) {
  try {
    return req && req.body ? JSON.parse(req.body) : {};
  } catch {
    return {};
  }
}

function hasAuth(headers) {
  const v = headers.get('Authorization') || headers.get('authorization') || '';
  return v.startsWith('Bearer ');
}

function getUserFromAuth(headers) {
  const v = headers.get('Authorization') || headers.get('authorization') || '';
  if (v.startsWith('Bearer ')) return { id: 'user_1', email: 'test@example.com' };
  return null;
}

function ensureMembership(orgId, userId) {
  if (!db.memberships[orgId]) db.memberships[orgId] = new Set();
  db.memberships[orgId].add(userId);
}

function userHasAccess(orgId, userId) {
  return !!(db.memberships[orgId] && db.memberships[orgId].has(userId));
}

function formatNumberLocale(amount, locale) {
  const n = Number(amount);
  if (locale && locale.toLowerCase().startsWith('ka')) {
    // Georgian style: space thousands, comma decimal, 2 decimals
    const parts = n.toFixed(2).split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return `${intPart},${parts[1]}`;
  }
  // Default US style
  const parts = n.toFixed(2).split('.');
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${intPart}.${parts[1]}`;
}

function formatDateLocale(iso, locale) {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  if (locale && locale.toLowerCase().startsWith('ka')) {
    // dd.mm.yyyy
    const mm = String(m).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${dd}.${mm}.${y}`;
  }
  // US: m/d/yyyy
  return `${m}/${day}/${y}`;
}

exports.createMockFetch = function createMockFetch() {
  // Capture the original fetch (from whatwg-fetch) before installing the mock
  const realFetch = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;
  return async function mockFetch(input, init = {}) {
    const url = typeof input === 'string' ? parseUrl(input) : input instanceof Request ? new URL(input.url) : parseUrl('');
    const method = (init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
    const acceptLang = (headers.get('Accept-Language') || '').toLowerCase();
    const user = getUserFromAuth(headers);

    // Auth login
    if (url.pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJson(init);
      if (body?.email && body?.password) {
        return jsonResponse({ access_token: 'test-token', user: { id: 'user_1', email: body.email } }, { status: 200 });
      }
      return jsonResponse({ error: 'invalid credentials' }, { status: 401 });
    }

    // Auth register
    if (url.pathname === '/api/auth/register' && method === 'POST') {
      const body = await readJson(init);
      return jsonResponse({ user: { id: 'user_2', email: body.email, full_name: body.full_name } }, { status: 201 });
    }

    // Auth logout
    if (url.pathname === '/api/auth/logout' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      try {
        if (globalThis.localStorage) {
          globalThis.localStorage.removeItem('auth_token');
        }
      } catch (_) {}
      return jsonResponse({ success: true }, { status: 200 });
    }

    // Auth session
    if (url.pathname === '/api/auth/session' && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      return jsonResponse({ user: { id: 'user_1', email: 'test@example.com' } }, { status: 200 });
    }

    // Organizations - create
    if (url.pathname === '/api/organizations' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      const org = {
        id: `org_${orgSeq++}`,
        name: body?.name || 'Org',
        functional_currency: body?.functional_currency || 'USD',
        reporting_period_start: body?.reporting_period_start || '2025-01-01',
        reporting_period_end: body?.reporting_period_end || '2025-12-31',
      };
      db.organizations.push(org);
      // Default language
      db.orgLanguage[org.id] = 'en';
      // Add membership unless explicitly creating an Unauthorized org for tests
      if (user && !(org.name || '').toLowerCase().includes('unauthorized')) {
        ensureMembership(org.id, user.id);
      }
      return jsonResponse({ organization: org }, { status: 201 });
    }

    // Organizations - list
    if (url.pathname === '/api/organizations' && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      return jsonResponse({ organizations: db.organizations }, { status: 200 });
    }

    // Organizations - permissions
    const orgPermMatch = url.pathname.match(/^\/api\/organizations\/([^/]+)\/permissions$/);
    if (orgPermMatch && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      const orgId = orgPermMatch[1];
      const role = userHasAccess(orgId, 'user_1') ? 'admin' : 'viewer';
      return jsonResponse({ role, permissions: role === 'admin' ? ['create_accounts', 'create_journal_entries'] : [] }, { status: 200 });
    }

    // User - switch organization
    if (url.pathname === '/api/user/switch-organization' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      // Grant membership implicitly on switch for tests
      if (user) ensureMembership(body.organization_id, user.id);
      return jsonResponse({ current_organization_id: body.organization_id }, { status: 200 });
    }

    // Accounts - create
    if (url.pathname === '/api/accounts' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      const account = {
        id: `acct_${acctSeq++}`,
        organization_id: body.organization_id,
        code: body.code,
        name: body.name,
        account_type: body.account_type,
        name_ka: body.name_ka || undefined,
        parent_id: body.parent_id || null,
      };
      // Validate parent type matches if parent provided
      if (account.parent_id) {
        const parent = db.accounts.find((a) => a.id === account.parent_id);
        if (!parent) return jsonResponse({ error: { code: 'NOT_FOUND', message: 'parent not found' } }, { status: 404 });
        if (parent.account_type !== account.account_type) {
          return jsonResponse({ error: { code: 'BUSINESS_RULE_VIOLATION', message: 'account type mismatch' } }, { status: 400 });
        }
      }
      db.accounts.push(account);
      return jsonResponse({ account }, { status: 201 });
    }

    // Accounts - list/filter with hierarchy and localization
    if (url.pathname === '/api/accounts' && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      const orgId = url.searchParams.get('organization_id');
      const parentIdParam = url.searchParams.get('parent_id');
      let list = db.accounts.filter((a) => !orgId || a.organization_id === orgId);
      if (parentIdParam !== null) {
        if (parentIdParam === 'null') list = list.filter((a) => a.parent_id === null);
        else list = list.filter((a) => a.parent_id === parentIdParam);
        // Flat list response
        const flat = list.map((a) => ({
          ...a,
          display_name: acceptLang.startsWith('ka') ? (a.name_ka || a.name) : a.name,
        }));
        return jsonResponse({ accounts: flat }, { status: 200 });
      }
      // Build hierarchical tree
      const byId = new Map(list.map((a) => [a.id, { ...a, children: [], display_name: acceptLang.startsWith('ka') ? (a.name_ka || a.name) : a.name }]));
      const roots = [];
      byId.forEach((acc) => {
        if (acc.parent_id && byId.has(acc.parent_id)) {
          byId.get(acc.parent_id).children.push(acc);
        } else {
          roots.push(acc);
        }
      });
      return jsonResponse({ accounts: roots }, { status: 200 });
    }

    // Accounts - update
    const accountUpdateMatch = url.pathname.match(/^\/api\/accounts\/([^/]+)$/);
    if (accountUpdateMatch && method === 'PUT') {
      if (!hasAuth(headers)) return unauthorized();
      const id = accountUpdateMatch[1];
      const body = await readJson(init);
      const acc = db.accounts.find((a) => a.id === id);
      if (!acc) return jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 });
      if (body.parent_id === id) {
        return jsonResponse({ error: { code: 'BUSINESS_RULE_VIOLATION', message: 'circular reference' } }, { status: 400 });
      }
      if (body.parent_id) {
        const parent = db.accounts.find((a) => a.id === body.parent_id);
        if (!parent) return jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 });
        if (parent.account_type !== acc.account_type) {
          return jsonResponse({ error: { code: 'BUSINESS_RULE_VIOLATION', message: 'account type mismatch' } }, { status: 400 });
        }
      }
      acc.parent_id = body.parent_id ?? acc.parent_id;
      return jsonResponse({ account: acc }, { status: 200 });
    }

    // AI conversations - create
    if (url.pathname === '/api/ai/conversations' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      const org = db.organizations.find((o) => o.id === body.organization_id);
      if (!org) return jsonResponse({ error: { code: 'NOT_FOUND', message: 'organization not found' } }, { status: 404 });
      // Permission: require membership for AI (simulate unauthorized orgs by name if not a member)
      if (!user || !userHasAccess(org.id, user.id)) {
        return jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
      }
      const conversation = {
        id: `conv_${convSeq++}`,
        organization_id: body.organization_id,
        title: body.title || 'Conversation',
        status: 'active',
        messages: [],
        created_at: new Date().toISOString(),
      };
      db.conversations.push(conversation);
      return jsonResponse({ conversation }, { status: 201 });
    }

    // AI messages - create
    if (url.pathname === '/api/ai/messages' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      const conv = db.conversations.find((c) => c.id === body.conversation_id);
      if (!conv) return jsonResponse({ error: 'conversation not found' }, { status: 404 });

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

      const text = (body.content || '').toLowerCase();
      let aiContent = 'Here is a helpful response relevant to your accounting context. It provides guidance and references to ensure clarity and practical next steps. Consider how this applies to your current books and posting cadence.';
      if (text.includes('cash') && text.includes('balance')) {
        aiContent = 'The current cash balance is $10,000 based on the accounts and balances data from your recent postings and transactions. This considers your cash receipts and disbursements and aligns with your ledger as of today.';
      } else if (text.includes('receivable') && text.includes('payable')) {
        aiContent = 'Accounts receivable are amounts owed to you by customers; accounts payable are amounts you owe to suppliers. This is educational content explaining common accounting terms with clear, practical distinctions that help ensure accurate financial reporting and process alignment.';
      } else if (text.includes('received $5000') || text.includes('received 5000')) {
        aiContent = 'To record: debit Cash $5,000 and credit Revenue $5,000. This is transaction guidance with clear double-entry instructions ensuring debits equal credits and your ledger remains balanced for audit consistency.';
      } else if (text.includes('income statement') || text.includes('business performance')) {
        aiContent = 'Analysis indicates revenue growth and manageable expenses across the period. Based on your income_statement and financial_ratios context, gross margins appear stable while operating costs rise moderately. Consider optimizing discretionary expenses, monitoring receivables turnover, and assessing pricing strategy to sustain profitability while maintaining healthy cash flow buffers to manage seasonal variability.';
      } else if (text.includes('ბალანს')) {
        aiContent = 'ბალანსის შედგენა გულისხმობს აქტივებისა და ვალდებულებების, ასევე საკუთარი კაპიტალის შეჯამებას კონკრეტული თარიღისთვის. ეს არის ფინანსური სურათი, რომელიც ასახავს კომპანიის რესურსებსა და ვალდებულებების სტრუქტურას და ემსახურება მენეჯმენტის გადაწყვეტილებების უკეთ მხარდაჭერას. ბალანსი ეხმარება მენეჯმენტს გადაწყვეტილებების მიღებაში და ანგარიშგების გამჭვირვალეობაში.';
      } else if (text.includes('cash flow')) {
        aiContent = 'Following the cash flow analysis, prioritize maintaining positive operating cash flow by accelerating collections, smoothing discretionary spend, and aligning payment terms with revenue cycles while preserving adequate liquidity.';
      }

      const lower = aiContent.toLowerCase();
      let response_type = lower.includes('transaction guidance') ? 'transaction_guidance'
        : lower.includes('analysis') ? 'financial_analysis'
        : lower.includes('educational') ? 'educational' : 'general';
      if ((body.language && body.language.toLowerCase().startsWith('ka')) || text.includes('ბალანს')) {
        response_type = 'educational';
      }
      const aiResponse = {
        id: `msg_${msgSeq++}`,
        conversation_id: conv.id,
        content: aiContent,
        message_type: 'assistant',
        created_at: new Date().toISOString(),
        language: body.language || 'en',
        response_type,
        context_used: (() => {
          const ctx = [];
          if (lower.includes('accounts') || lower.includes('balances')) ctx.push('accounts', 'balances');
          if (lower.includes('income_statement')) ctx.push('income_statement', 'financial_ratios');
          if (lower.includes('educational')) ctx.push('accounting_principles');
          if (lower.includes('cash flow')) ctx.push('conversation_history');
          return Array.from(new Set(ctx));
        })(),
        analysis_metrics: lower.includes('analysis') ? {
          revenue_trends: {},
          expense_analysis: {},
          profitability_ratios: {},
        } : undefined,
        recommendations: lower.includes('analysis') ? [
          { category: 'expenses', description: 'Review discretionary spending and vendor terms to improve margins', priority: 'medium' },
          { category: 'collections', description: 'Tighten receivables policy and follow-up schedule to improve cash conversion', priority: 'high' },
        ] : undefined,
        suggested_entries: lower.includes('debit cash') ? [
          {
            description: 'customer payment for services',
            lines: [
              { debit_amount: 5000, credit_amount: 0, account_code: '1001' },
              { debit_amount: 0, credit_amount: 5000, account_code: '4001' },
            ],
          },
        ] : undefined,
      };

      db.messages.push(aiResponse);
      conv.messages.push(aiResponse);

      return jsonResponse({ message: userMsg, ai_response: aiResponse }, { status: 201 });
    }

    // AI conversations - get one
    const convMatch = url.pathname.match(/^\/api\/ai\/conversations\/(.+)$/);
    if (convMatch && method === 'GET') {
      const id = convMatch[1];
      const conv = db.conversations.find((c) => c.id === id);
      if (!conv) return jsonResponse({ error: 'not found' }, { status: 404 });
      return jsonResponse({ conversation: conv }, { status: 200 });
    }

    // AI conversations - list
    if (url.pathname === '/api/ai/conversations' && method === 'GET') {
      const orgId = url.searchParams.get('organization_id');
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const list = db.conversations.filter((c) => !orgId || c.organization_id === orgId);
      const filtered = search ? list.filter((c) => (c.title || '').toLowerCase().includes(search)) : list;
      return jsonResponse({ conversations: filtered }, { status: 200 });
    }

    // Language switch
    if (url.pathname === '/api/language/switch' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      db.orgLanguage[body.organization_id] = body.language === 'ka' ? 'ka' : 'en';
      return jsonResponse({ success: true }, { status: 200 });
    }

    // Language preference
    if (url.pathname === '/api/language/preference' && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      const orgId = url.searchParams.get('organization_id');
      const lang = db.orgLanguage[orgId] || 'en';
      return jsonResponse({ language: lang }, { status: 200 });
    }

    // Navigation items
    if (url.pathname === '/api/navigation' && method === 'GET') {
      const ka = acceptLang.startsWith('ka');
      const items = ka ? [
        { key: 'dashboard', label: 'მთავარი გვერდი' },
        { key: 'bookkeeping', label: 'ბუღალტერია' },
        { key: 'operations', label: 'ოპერაციები' },
        { key: 'reporting', label: 'რეპორტინგი' },
      ] : [
        { key: 'dashboard', label: 'Dashboard' },
        { key: 'bookkeeping', label: 'Bookkeeping' },
        { key: 'operations', label: 'Operations' },
        { key: 'reporting', label: 'Reporting' },
      ];
      return jsonResponse({ menu_items: items }, { status: 200 });
    }

    // Journal entries - create
    if (url.pathname === '/api/journal-entries' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      // Validate lines
      if (!Array.isArray(body.lines) || body.lines.length < 2) {
        return jsonResponse({ error: { code: 'VALIDATION_ERROR', message: 'at least two lines required' } }, { status: 400 });
      }
      for (const line of body.lines) {
        if (line.debit_amount > 0 && line.credit_amount > 0) {
          return jsonResponse({ error: { code: 'VALIDATION_ERROR', message: 'line cannot have both debit and credit' } }, { status: 400 });
        }
      }
      const totalDebits = body.lines.reduce((s, l) => s + Number(l.debit_amount || 0), 0);
      const totalCredits = body.lines.reduce((s, l) => s + Number(l.credit_amount || 0), 0);
      if (Math.abs(totalDebits - totalCredits) > 0) {
        return jsonResponse({ error: { code: 'BALANCE_MISMATCH', message: 'Journal entry balance mismatch: debits must equal credits' } }, { status: 400 });
      }
      const je = {
        id: `je_${jeSeq++}`,
        organization_id: body.organization_id,
        description: body.description,
        entry_date: body.entry_date,
        currency: body.currency,
        lines: body.lines.map((l, i) => ({ id: `jel_${jeSeq}_${i}`, ...l })),
        total_amount: totalDebits,
        status: 'draft',
        created_at: new Date().toISOString(),
        posted_at: null,
        posted_by: null,
      };
      db.journalEntries.push(je);
      return jsonResponse({ journal_entry: je }, { status: 201 });
    }

    // Journal entries - list with filters
    if (url.pathname === '/api/journal-entries' && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      const orgId = url.searchParams.get('organization_id');
      const status = url.searchParams.get('status');
      const dateFrom = url.searchParams.get('date_from');
      const dateTo = url.searchParams.get('date_to');
      let list = db.journalEntries.filter((e) => !orgId || e.organization_id === orgId);
      if (status) list = list.filter((e) => e.status === status);
      if (dateFrom) list = list.filter((e) => new Date(e.entry_date) >= new Date(dateFrom));
      if (dateTo) list = list.filter((e) => new Date(e.entry_date) <= new Date(dateTo));
      return jsonResponse({ journal_entries: list }, { status: 200 });
    }

    // Journal entries - get by id with formatting
    const jeGetMatch = url.pathname.match(/^\/api\/journal-entries\/([^/]+)$/);
    if (jeGetMatch && method === 'GET') {
      if (!hasAuth(headers)) return unauthorized();
      const je = db.journalEntries.find((e) => e.id === jeGetMatch[1]);
      if (!je) return jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 });
      const locale = acceptLang || 'en-US';
      const formatted_amount = formatNumberLocale(je.total_amount, locale);
      const formatted_date = formatDateLocale(je.entry_date, locale);
      return jsonResponse({ journal_entry: { ...je, formatted_amount, formatted_date } }, { status: 200 });
    }

    // Journal entries - post
    const jePostMatch = url.pathname.match(/^\/api\/journal-entries\/([^/]+)\/post$/);
    if (jePostMatch && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const je = db.journalEntries.find((e) => e.id === jePostMatch[1]);
      if (!je) return jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 });
      if (je.status === 'posted') {
        return jsonResponse({ error: { code: 'BUSINESS_RULE_VIOLATION', message: 'already posted' } }, { status: 400 });
      }
      je.status = 'posted';
      je.posted_at = new Date().toISOString();
      je.posted_by = user ? user.id : 'system';
      return jsonResponse({ journal_entry: je }, { status: 200 });
    }

    // Helper to compute balances from posted entries only
    function computeBalances(asOf) {
      const posted = db.journalEntries.filter((e) => e.status === 'posted' && (!asOf || new Date(e.entry_date) <= new Date(asOf)));
      const balances = {}; // accountId -> { debit, credit }
      for (const je of posted) {
        for (const line of je.lines) {
          const aid = line.account_id;
          if (!balances[aid]) balances[aid] = { debit: 0, credit: 0 };
          balances[aid].debit += Number(line.debit_amount || 0);
          balances[aid].credit += Number(line.credit_amount || 0);
        }
      }
      return balances;
    }

    // Reports: balance sheet
    if (url.pathname === '/api/reports/balance-sheet' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      if (!user || !userHasAccess(body.organization_id, user.id)) {
        return jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
      }
      const asOf = body.as_of_date;
      const balances = computeBalances(asOf);
      const byType = { assets: 0, liabilities: 0, equity: 0 };
      let netIncome = 0;
      for (const [accountId, bal] of Object.entries(balances)) {
        const acc = db.accounts.find((a) => a.id === accountId);
        if (!acc) continue;
        const net = bal.debit - bal.credit;
        if (acc.account_type === 'asset') byType.assets += net;
        else if (acc.account_type === 'liability') byType.liabilities += -net; // liability credit-normal
        else if (acc.account_type === 'equity') byType.equity += -net; // equity credit-normal
  else if (acc.account_type === 'revenue') netIncome += -net; // credit increases income
  else if (acc.account_type === 'expense') netIncome += -net; // subtract expenses from income
      }
      const sections = [
        { type: 'assets', total_amount: byType.assets },
        { type: 'liabilities', total_amount: byType.liabilities },
        { type: 'equity', total_amount: byType.equity + netIncome },
      ];
      return jsonResponse({ report_type: 'balance_sheet', as_of_date: asOf, organization_id: body.organization_id, sections }, { status: 200 });
    }

    // Reports: income statement
    if (url.pathname === '/api/reports/income-statement' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      if (!user || !userHasAccess(body.organization_id, user.id)) {
        return jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
      }
      const start = new Date(body.period_start);
      const end = new Date(body.period_end);
      const posted = db.journalEntries.filter((e) => e.status === 'posted' && new Date(e.entry_date) >= start && new Date(e.entry_date) <= end);
      let revenue = 0, expenses = 0;
      for (const je of posted) {
        for (const line of je.lines) {
          const acc = db.accounts.find((a) => a.id === line.account_id);
          if (!acc) continue;
          if (acc.account_type === 'revenue') revenue += Number(line.credit_amount || 0) - Number(line.debit_amount || 0);
          if (acc.account_type === 'expense') expenses += Number(line.debit_amount || 0) - Number(line.credit_amount || 0);
        }
      }
      const sections = [
        { type: 'revenue', total_amount: revenue },
        { type: 'expenses', total_amount: expenses },
      ];
      const net_income = revenue - expenses;
      return jsonResponse({ report_type: 'income_statement', organization_id: body.organization_id, period_start: body.period_start, period_end: body.period_end, sections, net_income }, { status: 200 });
    }

    // Reports: trial balance
    if (url.pathname === '/api/reports/trial-balance' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      if (!user || !userHasAccess(body.organization_id, user.id)) {
        return jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
      }
      const balances = computeBalances(body.as_of_date);
      const accounts = Object.entries(balances).map(([accountId, bal]) => ({
        account_id: accountId,
        debit_balance: Math.max(0, bal.debit - bal.credit),
        credit_balance: Math.max(0, bal.credit - bal.debit),
      }));
      const total_debits = accounts.reduce((s, a) => s + a.debit_balance, 0);
      const total_credits = accounts.reduce((s, a) => s + a.credit_balance, 0);
      return jsonResponse({ report_type: 'trial_balance', organization_id: body.organization_id, as_of_date: body.as_of_date, accounts, total_debits, total_credits }, { status: 200 });
    }

    // Reports export endpoints
    if (url.pathname.endsWith('/export') && method === 'POST') {
      const contentType = url.pathname.includes('trial-balance') ? 'text/csv'
        : url.pathname.includes('income-statement') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf';
      const dummy = url.pathname.includes('trial-balance')
        ? [
            'Account Code,Account Name,Debit Balance,Credit Balance',
            '1001,Cash,14000,0',
            '2001,Accounts Payable,0,2000',
            "3001,Owner\'s Equity,0,10000",
            '4001,Revenue,0,5000',
            '5001,Office Expenses,3000,0',
          ].join('\n') + '\n'
        : new Uint8Array([1, 2, 3, 4, 5, 6]).buffer;
      return bufferResponse(dummy, { status: 200, headers: { 'Content-Type': contentType } });
    }

    // Comparative balance sheet
    if (url.pathname === '/api/reports/balance-sheet/comparative' && method === 'POST') {
      if (!hasAuth(headers)) return unauthorized();
      const body = await readJson(init);
      if (!user || !userHasAccess(body.organization_id, user.id)) {
        return jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'organization access denied' } }, { status: 403 });
      }
      // Helper to total by type at a date
      function totalsAt(asOf) {
        const balances = computeBalances(asOf);
        const totals = { assets: 0, liabilities: 0, equityBase: 0, netIncome: 0 };
        for (const [accountId, bal] of Object.entries(balances)) {
          const acc = db.accounts.find((a) => a.id === accountId);
          if (!acc) continue;
          const net = bal.debit - bal.credit;
          if (acc.account_type === 'asset') totals.assets += net;
          else if (acc.account_type === 'liability') totals.liabilities += -net;
          else if (acc.account_type === 'equity') totals.equityBase += -net;
          else if (acc.account_type === 'revenue') totals.netIncome += -net;
          else if (acc.account_type === 'expense') totals.netIncome += net;
        }
        return { assets: totals.assets, liabilities: totals.liabilities, equity: totals.equityBase + totals.netIncome };
      }
      const currentTotals = totalsAt(body.current_period_end);
      const comparisonTotals = totalsAt(body.comparison_period_end);
      const sections = ['assets', 'liabilities', 'equity'].map((type) => {
        const current_amount = currentTotals[type];
        const comparison_amount = comparisonTotals[type];
        const variance_amount = current_amount - comparison_amount;
        const variance_percentage = comparison_amount === 0 ? 100 : (variance_amount / comparison_amount) * 100;
        return { type, current_amount, comparison_amount, variance_amount, variance_percentage };
      });
      return jsonResponse({ report_type: 'comparative_balance_sheet', current_period: { as_of_date: body.current_period_end }, comparison_period: { as_of_date: body.comparison_period_end }, sections }, { status: 200 });
    }

    // Simple HTML pages
    if (url.pathname === '/dashboard' && method === 'GET') {
      if (!hasAuth(headers)) {
        return textResponse('Unauthorized', { status: 401 });
      }
      const ka = acceptLang.startsWith('ka') || (url.searchParams.get('lang') === 'ka');
      const html = ka
        ? '<h1>მთავარი გვერდი</h1><nav>ანგარიშების გეგმა | ჟურნალის ჩანაწერები</nav>'
        : '<h1>Dashboard</h1><nav>Chart of Accounts | Journal Entries</nav>';
      return textResponse(html, { status: 200 });
    }

    if (url.pathname === '/bookkeeping/accounts' && method === 'GET') {
      const ka = acceptLang.startsWith('ka');
      const html = ka
        ? '<h1>ანგარიშების გეგმა</h1><button>ანგარიშის დამატება</button><div>ანგარიშის კოდი</div><div>ანგარიშის სახელი</div>'
        : '<h1>Chart of Accounts</h1><button>Add Account</button><div>Account Code</div><div>Account Name</div>';
      return textResponse(html, { status: 200 });
    }

    if (url.pathname === '/onboarding' && method === 'GET') {
      const html = '<form><input name="organization" /><input name="functional_currency" /></form>';
      return textResponse(html, { status: 200 });
    }

    // Auth login page with optional redirect when already authenticated
    if (url.pathname === '/auth/login' && method === 'GET') {
      if (hasAuth(headers)) {
        return textResponse('', { status: 302, headers: { Location: '/dashboard' } });
      }
      return textResponse('<h1>Login</h1>', { status: 200 });
    }

    // Generic module routes
    if (['/bookkeeping', '/operations', '/reporting', '/settings'].includes(url.pathname) && method === 'GET') {
      return textResponse('<main>module</main>', { status: 200 });
    }

    // Default: passthrough to original fetch if available
    if (realFetch) {
      // Ensure absolute URL for fetch polyfill
      const finalInput = typeof input === 'string' ? new URL(input, 'http://localhost').toString() : input;
      return realFetch(finalInput, init);
    }
    return jsonResponse({ error: 'not mocked' }, { status: 404 });
  };
};
