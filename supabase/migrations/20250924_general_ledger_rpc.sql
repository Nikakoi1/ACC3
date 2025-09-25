--
-- @constitution-meta
-- @version: 1.0.0
-- @context: [accounting|database]
-- @principles: [Clarity Over Complexity, Double-Entry Integrity, Data Reliability, Security & Access Control]
-- @standards: [query optimization, RLS policies, migration version control]
-- @last-updated: 2025-09-24
--

-- General Ledger Drill-Down RPC: Returns all posted transactions for an account in a period, with running balance
CREATE OR REPLACE FUNCTION public.general_ledger_drilldown(
  org_id uuid,
  account_id uuid,
  date_from date,
  date_to date
)
RETURNS TABLE (
  journal_entry_id uuid,
  entry_date date,
  description text,
  debit numeric,
  credit numeric,
  balance numeric
) AS $$
DECLARE
  running_balance numeric := 0;
BEGIN
  RETURN QUERY
  WITH ordered_lines AS (
    SELECT l.id, l.journal_entry_id, e.entry_date, e.description,
           l.debit_amount, l.credit_amount
    FROM journal_entry_lines l
    JOIN journal_entries e ON l.journal_entry_id = e.id
    WHERE e.organization_id = org_id
      AND l.account_id = account_id
      AND e.status = 'posted'
      AND e.entry_date >= date_from AND e.entry_date <= date_to
    ORDER BY e.entry_date, l.id
  ),
  opening AS (
    SELECT COALESCE(SUM(l.debit_amount - l.credit_amount), 0) AS opening_balance
    FROM journal_entry_lines l
    JOIN journal_entries e ON l.journal_entry_id = e.id
    WHERE e.organization_id = org_id
      AND l.account_id = account_id
      AND e.status = 'posted'
      AND e.entry_date < date_from
  )
  SELECT
    ol.journal_entry_id,
    ol.entry_date,
    ol.description,
    ol.debit_amount AS debit,
    ol.credit_amount AS credit,
    SUM(ol.debit_amount - ol.credit_amount) OVER (ORDER BY ol.entry_date, ol.id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) + o.opening_balance AS balance
  FROM ordered_lines ol
  CROSS JOIN opening o
  ORDER BY ol.entry_date, ol.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.general_ledger_drilldown(uuid, uuid, date, date) TO authenticated;
