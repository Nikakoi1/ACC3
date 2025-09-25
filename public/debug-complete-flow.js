/**
 * Debug the complete data flow for journal entries
 */
console.log('🔍 Debugging complete journal entries data flow...\n');

// Step 1: Check if user can access organization
async function debugDataFlow() {
  // Initialize Supabase client
  const supabase = window.supabase || (await import('@supabase/supabase-js')).createClient(
    'https://nqzrxmxjjfdkvzpqgdvp.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0'
  );

  const orgId = '639468d8-3ad1-4d0f-b2f4-29feddabfeed';

  try {
    // Step 1: Check authentication
    console.log('🔐 Step 1: Checking authentication...');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.log('❌ Authentication failed:', authError?.message);
      return;
    }
    console.log('✅ Authenticated as:', user.email);

    // Step 2: Check accounts access
    console.log('\n📊 Step 2: Checking accounts access...');
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, code, name')
      .eq('organization_id', orgId)
      .limit(5);

    if (accountsError) {
      console.log('❌ Cannot access accounts:', accountsError.message);
      console.log('🔒 This indicates RLS policy issues with accounts table');
    } else {
      console.log(`✅ Found ${accounts?.length || 0} accounts:`);
      accounts?.forEach(acc => {
        console.log(`  ${acc.code} - ${acc.name} (${acc.id})`);
      });
    }

    // Step 3: Check journal entries access
    console.log('\n📋 Step 3: Checking journal entries access...');
    const { data: entries, error: entriesError } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('organization_id', orgId)
      .limit(5);

    if (entriesError) {
      console.log('❌ Cannot access journal entries:', entriesError.message);
      console.log('🔒 This indicates RLS policy issues with journal_entries table');
    } else {
      console.log(`✅ Found ${entries?.length || 0} journal entries:`);
      entries?.forEach(entry => {
        console.log(`  ${entry.reference || 'No ref'} - ${entry.description} (${entry.id})`);
      });
    }

    // Step 4: Test API endpoint directly
    console.log('\n🌐 Step 4: Testing API endpoint...');
    try {
      const response = await fetch(`/api/journal-entries?organization_id=${orgId}`);
      const apiData = await response.json();
      
      if (response.ok) {
        console.log(`✅ API endpoint successful: ${apiData.length || 0} entries returned`);
        if (apiData.length > 0) {
          apiData.forEach(entry => {
            console.log(`  API: ${entry.reference || 'No ref'} - ${entry.description}`);
          });
        }
      } else {
        console.log(`❌ API endpoint failed: ${response.status}`);
        console.log('API Error:', apiData);
      }
    } catch (fetchError) {
      console.log('❌ API fetch failed:', fetchError.message);
    }

    // Step 5: Check localStorage organization resolution
    console.log('\n💾 Step 5: Checking localStorage organization resolution...');
    const lsCurrent = localStorage.getItem('currentOrganizationId');
    const lsLast = localStorage.getItem('lastOrgId');
    console.log('currentOrganizationId:', lsCurrent);
    console.log('lastOrgId:', lsLast);
    
    if (lsCurrent !== orgId && lsLast !== orgId) {
      console.log('⚠️  localStorage doesn\'t have the correct org ID!');
      console.log('🔧 Setting it now...');
      localStorage.setItem('currentOrganizationId', orgId);
      console.log('✅ Set currentOrganizationId to:', orgId);
    }

    // Step 6: Test get_organizations_for_user RPC
    console.log('\n🔧 Step 6: Testing get_organizations_for_user RPC...');
    const { data: rpcOrgs, error: rpcError } = await supabase.rpc('get_organizations_for_user', {});
    if (rpcError) {
      console.log('❌ RPC Error:', rpcError.message);
    } else {
      console.log(`✅ RPC returned ${rpcOrgs?.length || 0} organizations:`);
      rpcOrgs?.forEach(org => {
        console.log(`  ${org.name} (${org.id})`);
        if (org.id === orgId) {
          console.log('    ⭐ This matches our target organization!');
        }
      });
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

debugDataFlow();