/**
 * Fix user organization access for nika.koiava@gmail.com
 * Run this with: node fix-user-access.js
 */
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function fixUserAccess() {
  console.log('🔧 Fixing user organization access for nika.koiava@gmail.com...\n');

  try {
    // Step 1: Check if we have any organizations at all
    const { data: orgs, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .limit(5);

    if (orgError) {
      console.log('❌ Cannot access organizations table:', orgError.message);
      console.log('🔐 This requires proper authentication or service role key');
      return;
    }

    console.log(`📊 Found ${orgs?.length || 0} organizations in database`);
    
    if (orgs && orgs.length > 0) {
      console.log('Organizations:');
      orgs.forEach((org, i) => {
        console.log(`  ${i + 1}. ${org.name} (${org.id})`);
      });

      // Try to use the first organization for testing
      const testOrg = orgs[0];
      console.log(`\n🧪 Testing with organization: ${testOrg.name}`);
      
      // Test journal entries access
      const { data: entries, error: entriesError } = await supabase
        .from('journal_entries')
        .select('*')
        .eq('organization_id', testOrg.id)
        .limit(1);

      if (entriesError) {
        console.log('❌ Cannot access journal entries:', entriesError.message);
        console.log('🔐 This is likely the RLS policy blocking access');
        console.log('\n💡 SOLUTION: The user needs to be properly authenticated AND linked to an organization');
        console.log('   1. Make sure nika.koiava@gmail.com is logged in');
        console.log('   2. Add user to user_organizations table with admin role');
        console.log('   3. Link to organization:', testOrg.id);
      } else {
        console.log('✅ Journal entries access works');
      }

      // Check accounts access
      const { data: accounts, error: accountsError } = await supabase
        .from('accounts')
        .select('id, code, name')
        .eq('organization_id', testOrg.id)
        .limit(3);

      if (accountsError) {
        console.log('❌ Cannot access accounts:', accountsError.message);
      } else {
        console.log(`✅ Found ${accounts?.length || 0} accounts for this organization`);
        accounts?.forEach(acc => {
          console.log(`   ${acc.code} - ${acc.name}`);
        });
      }
    }

    console.log('\n📋 MANUAL STEPS TO FIX THE ISSUE:');
    console.log('1. Log into Supabase Dashboard');
    console.log('2. Go to Table Editor > user_organizations');
    console.log('3. Insert new row:');
    console.log('   - user_id: [user ID for nika.koiava@gmail.com]');
    console.log('   - organization_id: [pick an existing organization ID]');  
    console.log('   - role: admin');
    console.log('4. Refresh the app and try creating journal entries');

    console.log('\n🔍 OR run this SQL in Supabase SQL Editor:');
    console.log(`
-- Step 1: Find the user ID
SELECT id, email FROM auth.users WHERE email = 'nika.koiava@gmail.com';

-- Step 2: Insert user-organization link (replace USER_ID and ORG_ID)
INSERT INTO user_organizations (user_id, organization_id, role)
VALUES ('USER_ID_HERE', 'ORG_ID_HERE', 'admin');

-- Step 3: Verify the link
SELECT uo.*, o.name as org_name, u.email
FROM user_organizations uo
JOIN organizations o ON uo.organization_id = o.id
JOIN auth.users u ON uo.user_id = u.id
WHERE u.email = 'nika.koiava@gmail.com';
    `);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

fixUserAccess();