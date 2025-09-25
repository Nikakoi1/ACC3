/**
 * Debug current organization resolution
 */
async function debugOrganizationResolution() {
  console.log('🔍 Debugging organization resolution...\n');

  // Check localStorage
  console.log('📱 Checking localStorage:');
  const lsCurrent = localStorage.getItem('currentOrganizationId');
  const lsLast = localStorage.getItem('lastOrgId');
  console.log('  currentOrganizationId:', lsCurrent);
  console.log('  lastOrgId:', lsLast);

  // Check authentication
  console.log('\n🔐 Checking authentication:');
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    console.log('❌ Not authenticated:', authError?.message);
    return;
  }
  console.log('✅ Authenticated as:', user.email);
  console.log('   User ID:', user.id);

  // Check user_organizations with all columns
  console.log('\n🏢 Checking user_organizations table:');
  const { data: memberships, error: membershipsError } = await supabase
    .from('user_organizations')
    .select('*')
    .eq('user_id', user.id);

  if (membershipsError) {
    console.log('❌ Error fetching user organizations:', membershipsError.message);
  } else {
    console.log(`Found ${memberships?.length || 0} organization memberships:`);
    memberships?.forEach((m, i) => {
      console.log(`  ${i + 1}. Org ID: ${m.organization_id}`);
      console.log(`     Role: ${m.role}`);
      console.log(`     is_primary: ${m.is_primary}`);
      console.log(`     is_active: ${m.is_active}`);
      console.log(`     created_at: ${m.created_at}`);
    });
  }

  // Test the RPC function
  console.log('\n🔧 Testing get_organizations_for_user RPC:');
  const { data: rpcOrgs, error: rpcError } = await supabase.rpc('get_organizations_for_user', {});
  if (rpcError) {
    console.log('❌ RPC Error:', rpcError.message);
  } else {
    console.log(`✅ RPC returned ${rpcOrgs?.length || 0} organizations:`);
    rpcOrgs?.forEach((org, i) => {
      console.log(`  ${i + 1}. ${org.name} (${org.id})`);
    });
  }

  // Check if we can query organizations directly
  console.log('\n📊 Testing direct organizations query:');
  const { data: allOrgs, error: orgsError } = await supabase
    .from('organizations')
    .select('id, name')
    .limit(5);

  if (orgsError) {
    console.log('❌ Cannot query organizations directly:', orgsError.message);
  } else {
    console.log(`✅ Found ${allOrgs?.length || 0} organizations (direct query):`);
    allOrgs?.forEach((org, i) => {
      console.log(`  ${i + 1}. ${org.name} (${org.id})`);
    });
  }
}

// Run the debug
debugOrganizationResolution().catch(console.error);