/**
 * Check authenticated user's organizations and permissions
 */
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkAuthAndOrgs() {
  console.log('🔍 Checking authentication and organization access...\n');

  try {
    // Check current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      console.log('❌ Auth Error:', userError.message);
      return;
    }
    
    if (!user) {
      console.log('❌ No authenticated user found');
      console.log('📝 User needs to log in to create journal entries');
      return;
    }
    
    console.log('✅ Authenticated user:', user.email);
    console.log('📧 User ID:', user.id);
    console.log('📅 Last sign in:', user.last_sign_in_at);
    
    // Check user organizations
    console.log('\n🏢 Checking user organizations...');
    const { data: userOrgs, error: orgsError } = await supabase
      .from('user_organizations')
      .select(`
        organization_id,
        role,
        organizations (
          id,
          name,
          business_id
        )
      `)
      .eq('user_id', user.id);
    
    if (orgsError) {
      console.log('❌ Error fetching organizations:', orgsError.message);
      return;
    }
    
    if (!userOrgs || userOrgs.length === 0) {
      console.log('❌ No organizations found for this user');
      console.log('📝 User needs to be assigned to an organization to create journal entries');
      return;
    }
    
    console.log(`✅ Found ${userOrgs.length} organization(s):`);
    userOrgs.forEach((uo, index) => {
      console.log(`   ${index + 1}. ${uo.organizations.name} (${uo.organizations.id})`);
      console.log(`      Role: ${uo.role}`);
      console.log(`      Business ID: ${uo.organizations.business_id}`);
    });
    
    // Test journal entries access for first organization
    const firstOrg = userOrgs[0];
    console.log(`\n📋 Testing journal entries access for "${firstOrg.organizations.name}"...`);
    
    const { data: entries, error: entriesError } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('organization_id', firstOrg.organization_id)
      .limit(5);
    
    if (entriesError) {
      console.log('❌ Error fetching journal entries:', entriesError.message);
      console.log('🔒 This might be a RLS policy issue');
    } else {
      console.log(`✅ Journal entries query successful: ${entries.length} entries found`);
      if (entries.length > 0) {
        console.log('   Sample entry:', {
          id: entries[0].id,
          reference: entries[0].reference,
          description: entries[0].description
        });
      }
    }
    
    // Test account access
    console.log(`\n📊 Testing accounts access for "${firstOrg.organizations.name}"...`);
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, code, name')
      .eq('organization_id', firstOrg.organization_id)
      .limit(5);
    
    if (accountsError) {
      console.log('❌ Error fetching accounts:', accountsError.message);
    } else {
      console.log(`✅ Accounts query successful: ${accounts.length} accounts found`);
      accounts.forEach(acc => {
        console.log(`   ${acc.code} - ${acc.name} (${acc.id})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

checkAuthAndOrgs();