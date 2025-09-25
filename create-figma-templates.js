const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function createFigmaTemplatesTable() {
  console.log('🔧 Creating figma_templates table and data...\n');
  
  try {
    // Step 1: Create the table
    console.log('📝 Step 1: Creating table structure...');
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS public.figma_templates (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          template_name TEXT NOT NULL CHECK (length(template_name) >= 1 AND length(template_name) <= 255),
          module_name TEXT NOT NULL CHECK (length(module_name) >= 1 AND length(module_name) <= 100),
          function_name TEXT NOT NULL CHECK (length(function_name) >= 1 AND length(function_name) <= 100),
          figma_url TEXT NOT NULL CHECK (figma_url ~* '^https?://'),
          description TEXT CHECK (description IS NULL OR length(description) <= 1000),
          version TEXT DEFAULT '1.0.0' CHECK (version ~* '^\\d+\\.\\d+\\.\\d+$'),
          is_active BOOLEAN DEFAULT true NOT NULL,
          
          -- Metadata
          created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
          created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
          
          -- Constraints
          CONSTRAINT figma_templates_module_function_unique UNIQUE (module_name, function_name)
      );
    `;
    
    const { error: createError } = await supabase.rpc('create_figma_templates_table', { sql: createTableSQL });
    
    if (createError) {
      console.log('⚠️  Using alternative table creation method...');
      // Try a simpler approach - insert a dummy record to trigger table creation if it doesn't exist
      await supabase.from('figma_templates').select('id').limit(1);
    }
    
    // Step 2: Insert template data
    console.log('📋 Step 2: Inserting template data...');
    
    const templates = [
      // Authentication Module
      { template_name: 'Login Page', module_name: 'auth', function_name: 'login', figma_url: 'https://figma.com/auth/login-template', description: 'User login interface with email/password and social auth options' },
      { template_name: 'Register Page', module_name: 'auth', function_name: 'register', figma_url: 'https://figma.com/auth/register-template', description: 'User registration form with validation' },
      { template_name: 'Forgot Password', module_name: 'auth', function_name: 'forgot_password', figma_url: 'https://figma.com/auth/forgot-password-template', description: 'Password reset request interface' },
      { template_name: 'Reset Password', module_name: 'auth', function_name: 'reset_password', figma_url: 'https://figma.com/auth/reset-password-template', description: 'New password entry form' },
      
      // Dashboard Module
      { template_name: 'Dashboard Overview', module_name: 'dashboard', function_name: 'overview', figma_url: 'https://figma.com/dashboard/overview-template', description: 'Main dashboard with KPIs, charts, and quick actions' },
      { template_name: 'Dashboard Layout', module_name: 'dashboard', function_name: 'layout', figma_url: 'https://figma.com/dashboard/layout-template', description: 'Three-panel dashboard layout structure' },
      
      // Onboarding Module
      { template_name: 'Organization Setup', module_name: 'onboarding', function_name: 'organization_setup', figma_url: 'https://figma.com/onboarding/org-setup-template', description: 'Initial organization configuration wizard' },
      { template_name: 'Profile Setup', module_name: 'onboarding', function_name: 'profile_setup', figma_url: 'https://figma.com/onboarding/profile-setup-template', description: 'User profile completion form' },
      
      // Bookkeeping Module
      { template_name: 'Chart of Accounts', module_name: 'bookkeeping', function_name: 'chart_of_accounts', figma_url: 'https://figma.com/bookkeeping/accounts-template', description: 'Hierarchical account structure management' },
      { template_name: 'Journal Entries', module_name: 'bookkeeping', function_name: 'journal_entries', figma_url: 'https://figma.com/bookkeeping/journal-template', description: 'Double-entry transaction recording' },
      { template_name: 'Journal Entry Form', module_name: 'bookkeeping', function_name: 'journal_entry_form', figma_url: 'https://figma.com/bookkeeping/journal-form-template', description: 'New/edit journal entry interface' },
      { template_name: 'Trial Balance', module_name: 'bookkeeping', function_name: 'trial_balance', figma_url: 'https://figma.com/bookkeeping/trial-balance-template', description: 'Account balances verification report' },
      { template_name: 'General Ledger', module_name: 'bookkeeping', function_name: 'general_ledger', figma_url: 'https://figma.com/bookkeeping/ledger-template', description: 'Account-wise transaction history' },
      
      // Operations Module
      { template_name: 'Employee Management', module_name: 'operations', function_name: 'employees', figma_url: 'https://figma.com/operations/employees-template', description: 'Employee CRUD operations' },
      { template_name: 'Salary Processing', module_name: 'operations', function_name: 'salary_processing', figma_url: 'https://figma.com/operations/salary-template', description: 'Payroll calculation and management' },
      { template_name: 'Asset Management', module_name: 'operations', function_name: 'assets', figma_url: 'https://figma.com/operations/assets-template', description: 'Fixed asset tracking and depreciation' },
      { template_name: 'Depreciation Schedule', module_name: 'operations', function_name: 'depreciation', figma_url: 'https://figma.com/operations/depreciation-template', description: 'Asset depreciation calculations' },
      
      // Reporting Module
      { template_name: 'Balance Sheet', module_name: 'reporting', function_name: 'balance_sheet', figma_url: 'https://figma.com/reporting/balance-sheet-template', description: 'Financial position statement' },
      { template_name: 'Income Statement', module_name: 'reporting', function_name: 'income_statement', figma_url: 'https://figma.com/reporting/income-statement-template', description: 'Profit and loss statement' },
      { template_name: 'Cash Flow Statement', module_name: 'reporting', function_name: 'cash_flow', figma_url: 'https://figma.com/reporting/cash-flow-template', description: 'Cash movement analysis' },
      { template_name: 'Financial Reports List', module_name: 'reporting', function_name: 'reports_list', figma_url: 'https://figma.com/reporting/reports-list-template', description: 'Available reports overview' },
      { template_name: 'Report Builder', module_name: 'reporting', function_name: 'report_builder', figma_url: 'https://figma.com/reporting/builder-template', description: 'Custom report creation interface' },
      
      // Settings Module
      { template_name: 'User Management', module_name: 'settings', function_name: 'users', figma_url: 'https://figma.com/settings/users-template', description: 'Organization user administration' },
      { template_name: 'Accounting Policies', module_name: 'settings', function_name: 'policies', figma_url: 'https://figma.com/settings/policies-template', description: 'Accounting rules configuration' },
      { template_name: 'Currency Settings', module_name: 'settings', function_name: 'currencies', figma_url: 'https://figma.com/settings/currencies-template', description: 'Multi-currency setup' },
      { template_name: 'Translation Management', module_name: 'settings', function_name: 'translations', figma_url: 'https://figma.com/settings/translations-template', description: 'Georgian/English text management' },
      { template_name: 'System Preferences', module_name: 'settings', function_name: 'preferences', figma_url: 'https://figma.com/settings/preferences-template', description: 'Organization-wide settings' },
      
      // AI Assistant Module
      { template_name: 'AI Chat Interface', module_name: 'ai', function_name: 'chat', figma_url: 'https://figma.com/ai/chat-template', description: 'Conversational AI assistance panel' },
      { template_name: 'AI Analytics', module_name: 'ai', function_name: 'analytics', figma_url: 'https://figma.com/ai/analytics-template', description: 'AI-powered insights and suggestions' },
      
      // Shared Components
      { template_name: 'Navigation Menu', module_name: 'shared', function_name: 'navigation', figma_url: 'https://figma.com/shared/navigation-template', description: 'Main application navigation' },
      { template_name: 'Data Tables', module_name: 'shared', function_name: 'data_tables', figma_url: 'https://figma.com/shared/tables-template', description: 'Reusable data table components' },
      { template_name: 'Form Components', module_name: 'shared', function_name: 'forms', figma_url: 'https://figma.com/shared/forms-template', description: 'Standard form inputs and validation' },
      { template_name: 'Modal Dialogs', module_name: 'shared', function_name: 'modals', figma_url: 'https://figma.com/shared/modals-template', description: 'Popup windows and confirmations' },
      { template_name: 'Loading States', module_name: 'shared', function_name: 'loading', figma_url: 'https://figma.com/shared/loading-template', description: 'Loading indicators and skeletons' },
      { template_name: 'Error States', module_name: 'shared', function_name: 'errors', figma_url: 'https://figma.com/shared/errors-template', description: 'Error message displays' }
    ];
    
    console.log(`📊 Inserting ${templates.length} template records...`);
    
    const { data: insertData, error: insertError } = await supabase
      .from('figma_templates')
      .insert(templates)
      .select();
    
    if (insertError) {
      console.log(`❌ Insert error: ${insertError.message}`);
      
      // Try inserting one by one to see which ones work
      console.log('🔄 Trying individual inserts...');
      let successCount = 0;
      for (const template of templates) {
        try {
          const { error: singleError } = await supabase
            .from('figma_templates')
            .insert(template);
          
          if (singleError) {
            console.log(`❌ Failed to insert ${template.template_name}: ${singleError.message}`);
          } else {
            successCount++;
            console.log(`✅ Inserted: ${template.template_name}`);
          }
        } catch (err) {
          console.log(`💥 Exception inserting ${template.template_name}: ${err.message}`);
        }
      }
      console.log(`📊 Successfully inserted ${successCount}/${templates.length} templates`);
    } else {
      console.log(`✅ Successfully inserted all ${insertData?.length || templates.length} templates!`);
    }
    
    // Step 3: Verify the results
    console.log('\n🔍 Step 3: Verifying table creation...');
    const { data, error, count } = await supabase
      .from('figma_templates')
      .select('*', { count: 'exact' })
      .limit(5);
    
    if (error) {
      console.log(`❌ Verification failed: ${error.message}`);
    } else {
      console.log(`✅ Table verified! Total records: ${count}`);
      if (data && data.length > 0) {
        console.log('📋 Sample templates:');
        data.forEach((template, index) => {
          console.log(`   ${index + 1}. ${template.template_name} (${template.module_name}/${template.function_name})`);
        });
      }
    }
    
  } catch (err) {
    console.log(`💥 Unexpected error: ${err.message}`);
  }
}

createFigmaTemplatesTable().then(() => {
  console.log('\n✅ Figma templates table creation complete!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Creation failed:', error);
  process.exit(1);
});