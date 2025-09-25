# Deployment Checklist

This checklist ensures a safe, repeatable release of the Accounting app to production.

## 1) Preconditions
- [ ] CI green on main (type-check, lint, unit, integration, critical coverage)
- [ ] Version bump committed (CHANGELOG updated)
- [ ] Environment variables configured in hosting (see Env Vars section)
- [ ] Supabase migrations applied to staging and validated

## 2) Build & Artifacts
- [ ] Build succeeds locally: `npm run build`
- [ ] Optional: Create a tagged release and attach build metadata

## 3) Database
- [ ] Run latest migrations on production
- [ ] Verify RLS policies are enabled and correct
- [ ] Validate critical functions exist and are secured (see `check-functions-*.sql` helpers)
- [ ] Seed or backfill data if required

## 4) Environment Variables
Set these in production (no values committed to source):
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (only in server/edge, never client)
- NEXT_PUBLIC_APP_ENV=production
- Optional: SENTRY_DSN, LOG_LEVEL, FEATURE_FLAGS

## 5) Smoke Tests (post-deploy)
- [ ] Login flow works (email/password)
- [ ] Organization context loads (primary org)
- [ ] Chart of Accounts list renders
- [ ] Create Journal Entry (debit=credit) succeeds
- [ ] AccountForm validates and submits
- [ ] Reports pages load (Balance Sheet, Income Statement)

## 6) Monitoring & Alerts
- [ ] Error tracking wired (e.g., Sentry) and release tagged
- [ ] Basic uptime probe configured
- [ ] Database error rate and slow query alerts

## 7) Rollback Plan
- [ ] Keep previous build artifact available
- [ ] Migrations reversible or down scripts ready
- [ ] Document manual rollback steps

## 8) Post-Release Verification
- [ ] Review logs and metrics for the first hour
- [ ] Verify real-time updates (if used) function correctly
- [ ] Confirm translations load for target languages

## References
- `docs/focused-testing-sessions-plan.md`
- `docs/testing-guide.md`
- `supabase/migrations/`
