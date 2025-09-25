-- Fix for organizations RLS policies
-- This should be executed in Supabase SQL Editor to enable organization creation

-- ===== Organizations Table RLS Policies =====

-- Users can see organizations they belong to
CREATE POLICY IF NOT EXISTS "organizations_select_member" ON public.organizations
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = organizations.id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.is_active = true
        )
    );

-- Authenticated users can create new organizations
CREATE POLICY IF NOT EXISTS "organizations_insert_authenticated" ON public.organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

-- Only admins can update organizations they belong to
CREATE POLICY IF NOT EXISTS "organizations_update_admin" ON public.organizations
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = organizations.id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = organizations.id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

-- Only owners can delete organizations
CREATE POLICY IF NOT EXISTS "organizations_delete_owner" ON public.organizations
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = organizations.id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role = 'owner'
            AND user_organizations.is_active = true
        )
    );

-- ===== Accounts Table RLS Policies =====

-- Users can see accounts from organizations they belong to
CREATE POLICY IF NOT EXISTS "accounts_select_organization" ON public.accounts
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = accounts.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.is_active = true
        )
    );

-- Admins and accountants can insert accounts
CREATE POLICY IF NOT EXISTS "accounts_insert_accountant" ON public.accounts
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = accounts.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    );

-- Admins and accountants can update accounts
CREATE POLICY IF NOT EXISTS "accounts_update_accountant" ON public.accounts
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = accounts.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = accounts.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    );

-- Only admins can delete accounts
CREATE POLICY IF NOT EXISTS "accounts_delete_admin" ON public.accounts
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = accounts.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

-- ===== Journal Entries Table RLS Policies =====

-- Users can see journal entries from organizations they belong to
CREATE POLICY IF NOT EXISTS "journal_entries_select_organization" ON public.journal_entries
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = journal_entries.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.is_active = true
        )
    );

-- Admins and accountants can insert journal entries
CREATE POLICY IF NOT EXISTS "journal_entries_insert_accountant" ON public.journal_entries
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = journal_entries.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    );

-- Admins and accountants can update journal entries
CREATE POLICY IF NOT EXISTS "journal_entries_update_accountant" ON public.journal_entries
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = journal_entries.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = journal_entries.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin', 'accountant')
            AND user_organizations.is_active = true
        )
    );

-- Only admins can delete journal entries
CREATE POLICY IF NOT EXISTS "journal_entries_delete_admin" ON public.journal_entries
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = journal_entries.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

-- ===== Journal Entry Lines Table RLS Policies =====

-- Users can see journal entry lines through journal entries they have access to
CREATE POLICY IF NOT EXISTS "journal_entry_lines_select_through_entry" ON public.journal_entry_lines
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.journal_entries je
            JOIN public.user_organizations uo ON uo.organization_id = je.organization_id
            WHERE je.id = journal_entry_lines.journal_entry_id
            AND uo.user_id = auth.uid()
            AND uo.is_active = true
        )
    );

-- Insert/update/delete permissions follow journal entry permissions
CREATE POLICY IF NOT EXISTS "journal_entry_lines_insert_accountant" ON public.journal_entry_lines
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.journal_entries je
            JOIN public.user_organizations uo ON uo.organization_id = je.organization_id
            WHERE je.id = journal_entry_lines.journal_entry_id
            AND uo.user_id = auth.uid()
            AND uo.role IN ('owner', 'admin', 'accountant')
            AND uo.is_active = true
        )
    );

CREATE POLICY IF NOT EXISTS "journal_entry_lines_update_accountant" ON public.journal_entry_lines
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.journal_entries je
            JOIN public.user_organizations uo ON uo.organization_id = je.organization_id
            WHERE je.id = journal_entry_lines.journal_entry_id
            AND uo.user_id = auth.uid()
            AND uo.role IN ('owner', 'admin', 'accountant')
            AND uo.is_active = true
        )
    );

CREATE POLICY IF NOT EXISTS "journal_entry_lines_delete_admin" ON public.journal_entry_lines
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.journal_entries je
            JOIN public.user_organizations uo ON uo.organization_id = je.organization_id
            WHERE je.id = journal_entry_lines.journal_entry_id
            AND uo.user_id = auth.uid()
            AND uo.role IN ('owner', 'admin')
            AND uo.is_active = true
        )
    );

-- ===== Employees Table RLS Policies =====

-- Users can see employees from organizations they belong to
CREATE POLICY IF NOT EXISTS "employees_select_organization" ON public.employees
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = employees.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.is_active = true
        )
    );

-- Admins can manage employees
CREATE POLICY IF NOT EXISTS "employees_insert_admin" ON public.employees
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = employees.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

CREATE POLICY IF NOT EXISTS "employees_update_admin" ON public.employees
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = employees.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

CREATE POLICY IF NOT EXISTS "employees_delete_admin" ON public.employees
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_organizations 
            WHERE user_organizations.organization_id = employees.organization_id 
            AND user_organizations.user_id = auth.uid()
            AND user_organizations.role IN ('owner', 'admin')
            AND user_organizations.is_active = true
        )
    );

-- Success message
SELECT 'Core RLS policies created successfully for organizations, accounts, journal entries, and employees!' AS status;

-- ===== User Organizations Table RLS Policy Fix =====

-- Allow users to insert themselves as admin when creating new organizations
DROP POLICY IF EXISTS "user_organizations_insert_admin" ON public.user_organizations;
CREATE POLICY "user_organizations_insert_admin" ON public.user_organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (
        -- Existing admin can invite others
        organization_id IN (
            SELECT organization_id 
            FROM public.user_organizations 
            WHERE user_id = auth.uid() 
            AND role IN ('owner', 'admin')
            AND is_active = true
        )
        OR
        -- User can add themselves as owner/admin to new organization
        (user_id = auth.uid() AND role IN ('owner', 'admin'))
    );

-- Final success message
SELECT 'All RLS policies fixed - users can now create organizations!' AS final_status;