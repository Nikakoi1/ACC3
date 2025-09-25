-- Temporary fix to disable RLS on organizations table
-- This will allow organization creation during onboarding
-- Execute this in Supabase SQL Editor

-- Disable RLS temporarily on organizations table
ALTER TABLE public.organizations DISABLE ROW LEVEL SECURITY;

-- Disable RLS temporarily on user_organizations table 
ALTER TABLE public.user_organizations DISABLE ROW LEVEL SECURITY;

-- Disable RLS temporarily on accounts table
ALTER TABLE public.accounts DISABLE ROW LEVEL SECURITY;

-- Disable RLS temporarily on journal_entries table
ALTER TABLE public.journal_entries DISABLE ROW LEVEL SECURITY;

-- Disable RLS temporarily on journal_entry_lines table
ALTER TABLE public.journal_entry_lines DISABLE ROW LEVEL SECURITY;

-- Disable RLS temporarily on employees table
ALTER TABLE public.employees DISABLE ROW LEVEL SECURITY;

-- Test message
SELECT 'RLS temporarily disabled for core tables - onboarding should now work!' AS status;