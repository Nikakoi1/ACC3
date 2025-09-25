--
-- @constitution-meta
-- @version: 1.0.0
-- @context: [accounting|database]
-- @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
-- @standards: [query optimization, RLS policies, migration version control]
-- @last-updated: 2025-09-24
--

-- Trial Balance RPC: Returns opening, period, and closing balances for all accounts in an org for a date range
CREATE OR REPLACE FUNCTION public.trial_balance_period(
  org_id uuid,
  date_from date,
  date_to date
)
RETURNS TABLE (
  id uuid,
  code text,
  name text,
  account_type text,
  parent_id uuid,
  opening_balance numeric,
  period_debits numeric,
  period_credits numeric,
  closing_balance numeric
) AS $$
BEGIN
  RETURN QUERY
  WITH account_base AS (
    SELECT id, code, name, account_type, parent_id
    FROM accounts
    WHERE organization_id = org_id AND is_active = true
  ),
  opening AS (
    SELECT l.account_id, SUM(l.debit_amount - l.credit_amount) AS opening_balance
    FROM journal_entry_lines l
    JOIN journal_entries e ON l.journal_entry_id = e.id
    WHERE e.organization_id = org_id
      AND e.status = 'posted'
      AND e.entry_date < date_from
    GROUP BY l.account_id
  ),
  period AS (
    SELECT l.account_id,
      SUM(l.debit_amount) AS period_debits,
      SUM(l.credit_amount) AS period_credits
    FROM journal_entry_lines l
    JOIN journal_entries e ON l.journal_entry_id = e.id
    WHERE e.organization_id = org_id
      AND e.status = 'posted'
      AND e.entry_date >= date_from AND e.entry_date <= date_to
    GROUP BY l.account_id
  )
  SELECT
    a.id, a.code, a.name, a.account_type, a.parent_id,
    COALESCE(o.opening_balance, 0) AS opening_balance,
    COALESCE(p.period_debits, 0) AS period_debits,
    COALESCE(p.period_credits, 0) AS period_credits,
    COALESCE(o.opening_balance, 0) + COALESCE(p.period_debits, 0) - COALESCE(p.period_credits, 0) AS closing_balance
  FROM account_base a
  LEFT JOIN opening o ON a.id = o.account_id
  LEFT JOIN period p ON a.id = p.account_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.trial_balance_period(uuid, date, date) TO authenticated;
