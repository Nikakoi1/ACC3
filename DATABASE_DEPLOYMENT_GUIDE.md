# Database Deployment Guide

## Overview
This guide will help you deploy all 14 database migrations to your Supabase instance:
- URL: https://pnzvvfnzoitmzyyuorwg.supabase.co
- Database: Supabase PostgreSQL

## Option 1: Supabase Dashboard SQL Editor (Recommended)

1. **Navigate to Supabase SQL Editor**:
   - Go to https://pnzvvfnzoitmzyyuorwg.supabase.co
   - Open the SQL Editor tab

2. **Execute migrations in order**:
   Execute each migration file in the `supabase/migrations/` folder in numerical order:

   ```
   001_create_profiles.sql
   002_create_organizations.sql  
   003_create_user_organizations.sql
   004_create_accounts.sql
   005_create_journal_entries.sql
   006_create_journal_entry_lines.sql
   007_create_employees.sql
   008_create_salary_records.sql
   009_create_assets.sql
   010_create_depreciation_schedules.sql
   011_create_translations.sql
   012_create_financial_reports.sql
   013_create_user_sessions.sql
   014_create_rls_policies.sql  (MUST BE LAST)
   ```

3. **Copy and paste each migration file content** into the SQL Editor and run them one by one.

## Option 2: Using psql (Command Line)

If you have PostgreSQL client tools installed:

```bash
# Connect to your Supabase database
psql "postgresql://postgres:[YOUR_PASSWORD]@db.pnzvvfnzoitmzyyuorwg.supabase.co:5432/postgres"

# Execute each migration
\i supabase/migrations/001_create_profiles.sql
\i supabase/migrations/002_create_organizations.sql
# ... continue for all migrations
```

## Option 3: Supabase CLI (Alternative Installation)

If you want to use the official CLI:

```bash
# Download the binary directly
# Windows: https://github.com/supabase/cli/releases
# Or use Scoop: scoop install supabase

# Initialize Supabase project
supabase init

# Link to your project
supabase link --project-ref pnzvvfnzoitmzyyuorwg

# Deploy migrations
supabase db push
```

## Migration Order Importance

⚠️ **CRITICAL**: Execute migrations in exact numerical order!

- Migrations 001-007: Core infrastructure 
- Migrations 008-013: Business logic tables
- Migration 014: Row Level Security policies (MUST BE LAST)

## Verification Steps

After deployment, verify with these queries:

```sql
-- Check all tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- Check RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = true;

-- Check functions exist
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_type = 'FUNCTION';
```

Expected tables:
- profiles
- organizations  
- user_organizations
- accounts
- journal_entries
- journal_entry_lines
- employees
- salary_records
- assets
- depreciation_schedules
- translations
- financial_reports
- report_executions
- user_sessions
- ai_conversations
- ai_messages
- context_memory

## Common Issues & Solutions

### Issue: Permission Denied
- Ensure you're using the service role key, not the anon key
- Check your database password is correct

### Issue: Table Already Exists
- The migrations use `CREATE TABLE IF NOT EXISTS` - safe to re-run
- Drop tables manually if needed: `DROP TABLE IF EXISTS table_name CASCADE;`

### Issue: RLS Policies Fail
- Make sure migration 014 runs last
- Dependencies must exist before creating policies

### Issue: Function Dependencies
- Some functions reference other tables/functions
- Re-run the migration if dependency errors occur

## Post-Deployment Setup

1. **Create default organization**:
```sql
INSERT INTO public.organizations (name, name_ka, created_by) 
VALUES ('Default Organization', 'ნაგულისხმევი ორგანიზაცია', auth.uid());
```

2. **Create standard chart of accounts** (run after user login):
```sql
SELECT public.create_default_chart_of_accounts('[organization_id]');
```

3. **Create standard financial reports**:
```sql
SELECT public.create_standard_financial_reports('[organization_id]');
```

4. **Populate default translations**:
```sql
SELECT public.create_default_translations('[organization_id]');
```

## Next Steps After Deployment

1. ✅ Database foundation complete
2. 🔄 Test database connections in app
3. 🔄 Implement authentication pages
4. 🔄 Create UI components
5. 🔄 Setup translation system

## Support

If you encounter issues:
1. Check the Supabase logs in the dashboard
2. Verify table relationships and constraints
3. Ensure proper user permissions
4. Review RLS policies are correctly applied

The database schema supports:
- ✅ Multi-tenant organizations with RLS security
- ✅ Hierarchical chart of accounts
- ✅ Double-entry accounting with validation
- ✅ Automated salary processing and journal entries
- ✅ Asset management with depreciation schedules
- ✅ Template-based financial reporting
- ✅ Georgian/English internationalization
- ✅ AI conversation tracking and context memory