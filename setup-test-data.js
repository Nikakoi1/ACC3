/**
 * Test Data Setup Script
 * Creates organization, user, and accounts for testing journal entries
 */

const { createClient } = require('@supabase/supabase-js');

// Use environment variables from .env.local
const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing environment variables:');
  console.error('NEXT_PUBLIC_SUPABASE_URL:', !!supabaseUrl);
  console.error('SUPABASE_SERVICE_ROLE_KEY:', !!supabaseServiceKey);
  process.exit(1);
}

// Create service role client for admin operations
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const TEST_ORG_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440099';

async function setupTestData() {
  console.log('🚀 Setting up test data...');

  try {
    // 1. Get or create test organization
    console.log('📋 Getting/creating test organization...');
    let org;
    
    // First try to get existing organization
    const { data: existingOrg } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', TEST_ORG_ID)
      .single();
    
    if (existingOrg) {
      org = existingOrg;
      console.log('✅ Organization found:', org.name);
    } else {
      // Create new organization if not exists
      const { data: newOrg, error: orgError } = await supabase
        .from('organizations')
        .insert({
          id: TEST_ORG_ID,
          name: 'Test Organization',
          tax_number: `TEST-${Date.now()}`, // Make unique
          is_active: true
        })
        .select()
        .single();

      if (orgError) {
        console.error('Organization creation failed:', orgError);
        throw orgError;
      }
      org = newOrg;
      console.log('✅ Organization created:', org.name);
    }

    // 2. Create chart of accounts (skip user creation for now)
    console.log('💰 Creating chart of accounts...');
    const accounts = [
      {
        id: '550e8400-e29b-41d4-a716-446655440001',
        organization_id: TEST_ORG_ID,
        code: '1001',
        name: 'Cash - Operating',
        account_type: 'asset',
        normal_balance: 'debit',
        is_active: true
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440002',
        organization_id: TEST_ORG_ID,
        code: '4001',
        name: 'Service Revenue',
        account_type: 'revenue',
        normal_balance: 'credit',
        is_active: true
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440003',
        organization_id: TEST_ORG_ID,
        code: '2001',
        name: 'Accounts Payable',
        account_type: 'liability',
        normal_balance: 'credit',
        is_active: true
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440004',
        organization_id: TEST_ORG_ID,
        code: '5001',
        name: 'Office Expenses',
        account_type: 'expense',
        normal_balance: 'debit',
        is_active: true
      }
    ];

    const { data: createdAccounts, error: accountsError } = await supabase
      .from('accounts')
      .upsert(accounts, {
        onConflict: 'id'
      })
      .select();

    if (accountsError) {
      console.error('Accounts creation failed:', accountsError);
      throw accountsError;
    }
    console.log(`✅ Created ${createdAccounts.length} accounts`);

    console.log('\n🎉 Test data setup complete!');
    console.log('📊 Test data summary:');
    console.log(`  Organization ID: ${TEST_ORG_ID}`);
    console.log(`  User ID: ${TEST_USER_ID}`);
    console.log(`  Accounts: ${createdAccounts.length} accounts created`);
    
    return {
      organizationId: TEST_ORG_ID,
      userId: TEST_USER_ID,
      accounts: createdAccounts
    };

  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  }
}

// Run setup if this file is executed directly
if (require.main === module) {
  setupTestData();
}

module.exports = { setupTestData, TEST_ORG_ID, TEST_USER_ID };