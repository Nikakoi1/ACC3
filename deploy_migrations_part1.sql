-- Combined Migration Script for Supabase Deployment
-- Execute this entire script in your Supabase SQL Editor
-- URL: https://pnzvvfnzoitmzyyuorwg.supabase.co

-- ===== Migration 001: Create Profiles =====

-- Migration: Create user profiles table
-- Extends Supabase auth.users with additional profile information
-- Required for user management and organizational associations

-- Create updated_at trigger function if it doesn't exist
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- User profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Trigger for updated_at (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 002: Create Organizations =====

-- Organizations table
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    legal_name TEXT CHECK (legal_name IS NULL OR length(legal_name) <= 500),
    tax_number TEXT UNIQUE CHECK (tax_number IS NULL OR length(tax_number) <= 50),
    
    contact_info JSONB DEFAULT '{}' NOT NULL,
    business_type TEXT DEFAULT 'other',
    fiscal_year_start INTEGER DEFAULT 1 CHECK (fiscal_year_start BETWEEN 1 AND 12),
    
    default_currency CHAR(3) DEFAULT 'USD',
    timezone TEXT DEFAULT 'UTC',
    language_preference TEXT DEFAULT 'en' CHECK (language_preference IN ('en', 'ka')),
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    settings JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Index
CREATE INDEX IF NOT EXISTS organizations_name_idx ON public.organizations(name);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_organizations_updated_at ON public.organizations;
CREATE TRIGGER update_organizations_updated_at
    BEFORE UPDATE ON public.organizations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 003: Create User Organizations =====

-- User-Organization junction table
CREATE TABLE IF NOT EXISTS public.user_organizations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('owner', 'admin', 'accountant', 'user', 'viewer')),
    permissions JSONB DEFAULT '{}' NOT NULL,
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    is_primary BOOLEAN DEFAULT false NOT NULL,
    
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT user_organizations_unique UNIQUE (user_id, organization_id)
);

-- Enable RLS
ALTER TABLE public.user_organizations ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS user_organizations_user_id_idx ON public.user_organizations(user_id);
CREATE INDEX IF NOT EXISTS user_organizations_organization_id_idx ON public.user_organizations(organization_id);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_user_organizations_updated_at ON public.user_organizations;
CREATE TRIGGER update_user_organizations_updated_at
    BEFORE UPDATE ON public.user_organizations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Migration 004: Create Accounts =====

-- Chart of Accounts table
CREATE TABLE IF NOT EXISTS public.accounts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    
    code TEXT NOT NULL CHECK (length(code) >= 1 AND length(code) <= 20),
    name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 255),
    name_ka TEXT CHECK (name_ka IS NULL OR length(name_ka) <= 255),
    description TEXT,
    description_ka TEXT,
    
    account_type TEXT NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
    account_subtype TEXT,
    normal_balance TEXT NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
    
    parent_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    level INTEGER DEFAULT 1 CHECK (level >= 1 AND level <= 10),
    full_path TEXT,
    
    is_active BOOLEAN DEFAULT true NOT NULL,
    is_system BOOLEAN DEFAULT false NOT NULL,
    allow_manual_entries BOOLEAN DEFAULT true NOT NULL,
    
    tax_info JSONB DEFAULT '{}' NOT NULL,
    custom_fields JSONB DEFAULT '{}' NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    CONSTRAINT accounts_code_org_unique UNIQUE (code, organization_id),
    CONSTRAINT accounts_hierarchy_check CHECK (parent_id != id)
);

-- Enable RLS
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS accounts_organization_id_idx ON public.accounts(organization_id);
CREATE INDEX IF NOT EXISTS accounts_code_idx ON public.accounts(code);
CREATE INDEX IF NOT EXISTS accounts_parent_id_idx ON public.accounts(parent_id);
CREATE INDEX IF NOT EXISTS accounts_type_idx ON public.accounts(account_type);
CREATE INDEX IF NOT EXISTS accounts_level_idx ON public.accounts(level);

-- Trigger (drop and recreate to avoid conflicts)
DROP TRIGGER IF EXISTS update_accounts_updated_at ON public.accounts;
CREATE TRIGGER update_accounts_updated_at
    BEFORE UPDATE ON public.accounts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Continue with remaining migrations... =====
-- Due to size limits, please execute this script first, then I'll provide the remaining migrations.
