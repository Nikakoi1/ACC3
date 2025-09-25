-- scripts/trial_balance_raw.sql
-- Raw SQL to get trial balance for an organization (posted entries only)
SELECT
  a.id AS account_id,
  a.code AS account_code,
  a.name AS account_name,
  a.account_type,
  COALESCE(SUM(CASE WHEN jel.debit_amount IS NOT NULL THEN jel.debit_amount ELSE 0 END), 0) AS debit_balance,
  COALESCE(SUM(CASE WHEN jel.credit_amount IS NOT NULL THEN jel.credit_amount ELSE 0 END), 0) AS credit_balance
FROM accounts a
LEFT JOIN journal_entry_lines jel ON jel.account_id = a.id
LEFT JOIN journal_entries je ON je.id = jel.journal_entry_id AND je.status = 'posted' AND je.organization_id = a.organization_id
WHERE a.organization_id = '4289fbc1-4fc6-4268-80ed-8e0c57f8fe5d'
  AND a.is_active = true
GROUP BY a.id, a.code, a.name, a.account_type
ORDER BY a.code;