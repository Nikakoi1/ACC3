/**
 * Debug journal entries issue for user nika.koiava@gmail.com in organization "Adviso"
 */
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function debugJournalEntries() {
  console.log('🔍 Debugging journal entries for nika.koiava@gmail.com in Adviso organization...\n');

  try {
    // First, check all organizations
    console.log('📊 Checking all organizations:');
    const { data: allOrgs, error: orgError } = await supabase
      .from('organizations')
      .select('id, name, business_id')
      .order('name');

    if (orgError) {
      console.log('❌ Cannot access organizations:', orgError.message);
      return;
    }

    console.log(`Found ${allOrgs?.length || 0} organizations:`);
    allOrgs?.forEach((org, i) => {
      console.log(`  ${i + 1}. "${org.name}" (ID: ${org.id})`);
    });

    // Find Adviso organization
    const advisoOrg = allOrgs?.find(org => org.name.toLowerCase().includes('adviso'));
    if (!advisoOrg) {
      console.log('\n❌ No organization with "Adviso" in name found!');
      console.log('📝 Available organizations listed above. Make sure "Adviso" organization exists.');
      return;
    }

    console.log(`\n✅ Found Adviso organization: "${advisoOrg.name}" (ID: ${advisoOrg.id})`);

    // Check user-organization links
    console.log('\n🔗 Checking user-organization links:');
    const { data: userOrgs, error: userOrgError } = await supabase
      .from('user_organizations')
      .select('user_id, organization_id, role')
      .eq('organization_id', advisoOrg.id);

    if (userOrgError) {
      console.log('❌ Cannot access user_organizations:', userOrgError.message);
      return;
    }

    console.log(`Found ${userOrgs?.length || 0} users linked to Adviso organization:`);
    userOrgs?.forEach((uo, i) => {
      console.log(`  ${i + 1}. User: ${uo.user_id}, Role: ${uo.role}`);
    });

    // Test journal entries access for Adviso organization
    console.log(`\n📋 Testing journal entries access for Adviso organization (${advisoOrg.id}):`);
    const { data: entries, error: entriesError } = await supabase
      .from('journal_entries')
      .select('id, reference, description, created_by, created_at')
      .eq('organization_id', advisoOrg.id)
      .limit(10);

    if (entriesError) {
      console.log('❌ Cannot access journal entries:', entriesError.message);
      console.log('🔒 This is likely the RLS policy blocking access');
      
      // Check if there's a session
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('❌ No authenticated user session found');
        console.log('📝 The user needs to be logged in through the browser for RLS to work');
      } else {
        console.log('✅ User session found:', user.email);
        
        // Check if this user is linked to Adviso
        const userLinked = userOrgs?.find(uo => uo.user_id === user.id);
        if (!userLinked) {
          console.log('❌ Current user is NOT linked to Adviso organization!');
          console.log(`📝 Need to add: user_id=${user.id}, organization_id=${advisoOrg.id}, role=admin`);
        } else {
          console.log('✅ Current user IS linked to Adviso organization with role:', userLinked.role);
        }
      }
    } else {
      console.log(`✅ Journal entries access successful: ${entries?.length || 0} entries found`);
      entries?.forEach((entry, i) => {
        console.log(`  ${i + 1}. ${entry.reference} - ${entry.description} (${entry.created_at})`);
      });
    }

    // Test accounts access
    console.log(`\n📊 Testing accounts access for Adviso organization:`);
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, code, name')
      .eq('organization_id', advisoOrg.id)
      .limit(5);

    if (accountsError) {
      console.log('❌ Cannot access accounts:', accountsError.message);
    } else {
      console.log(`✅ Accounts access successful: ${accounts?.length || 0} accounts found`);
      accounts?.forEach(acc => {
        console.log(`  ${acc.code} - ${acc.name}`);
      });
    }

    // Test API endpoint directly
    console.log(`\n🌐 Testing API endpoint directly:`);
    try {
      const response = await fetch(`http://localhost:3000/api/journal-entries?organization_id=${advisoOrg.id}`);
      const data = await response.json();
      
      if (response.ok) {
        console.log(`✅ API endpoint successful: ${data.length || 0} entries returned`);
      } else {
        console.log(`❌ API endpoint failed: ${response.status} - ${JSON.stringify(data)}`);
      }
    } catch (fetchError) {
      console.log('❌ API endpoint test failed:', fetchError.message);
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

debugJournalEntries();