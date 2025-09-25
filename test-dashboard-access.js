/**
 * Quick test to check dashboard accessibility
 * Run: node test-dashboard-access.js
 */

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bhbfhmkmftvuqbxttbxb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJoYmZobWttZnR2dXFieHR0YnhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY5MjQ4NTYsImV4cCI6MjA0MjUwMDg1Nn0.MaTGP-HShzLx2uqZhZUoZN8YPPNTa8gX4j3Uu-3rz6s';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testDashboardAccess() {
  console.log('🔍 Testing dashboard access for user...');
  
  const userId = '25a0ceb0-03fc-4b12-a9d0-7bdc33e88eee';
  
  try {
    // 1. Check user organizations
    console.log('1. Checking user organizations...');
    const { data: userOrgs, error: userOrgsError } = await supabase
      .from('user_organizations')
      .select('organization_id, role, is_primary')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (userOrgsError) {
      console.error('❌ Error fetching user organizations:', userOrgsError);
      return;
    }

    console.log('✅ User organizations:', userOrgs);

    if (!userOrgs || userOrgs.length === 0) {
      console.log('❌ No organizations found - user should be redirected to onboarding');
      return;
    }

    // 2. Check organization details
    console.log('2. Checking organization details...');
    const orgIds = userOrgs.map(uo => uo.organization_id);
    const { data: organizations, error: orgsError } = await supabase
      .from('organizations')
      .select('id, name, name_ka, business_type, default_currency, language_preference')
      .in('id', orgIds);

    if (orgsError) {
      console.error('❌ Error fetching organizations:', orgsError);
      return;
    }

    console.log('✅ Organizations:', organizations);

    // 3. Check if dashboard should be accessible
    if (organizations && organizations.length > 0) {
      console.log('✅ Dashboard should be accessible!');
      console.log('📊 Primary organization:', organizations[0]);
      
      // 4. Test account data for dashboard
      console.log('3. Testing account data...');
      const { data: accounts, error: accountsError } = await supabase
        .from('accounts')
        .select('id, code, name, account_type, balance, currency')
        .eq('organization_id', organizations[0].id)
        .limit(5);

      if (accountsError) {
        console.error('❌ Error fetching accounts:', accountsError);
      } else {
        console.log('✅ Sample accounts for dashboard:', accounts);
      }
    } else {
      console.log('❌ No organization details found');
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testDashboardAccess();