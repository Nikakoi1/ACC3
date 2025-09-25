/**
 * Simple script to find organization ID and fix user access
 */
const { createClient } = require('@supabase/supabase-js');

// Using service role key for admin operations
const supabaseUrl = 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// If no service role key, use anon key (limited access)
const supabaseKey = serviceRoleKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0';

const supabase = createClient(supabaseUrl, supabaseKey);

async function findAndFixOrganizations() {
  console.log('🔍 Finding organizations and fixing access...\n');

  try {
    // Get all organizations
    const { data: orgs, error: orgsError } = await supabase
      .from('organizations')
      .select('*')
      .order('created_at');

    if (orgsError) {
      console.log('❌ Error fetching organizations:', orgsError.message);
      console.log('📝 This might be due to RLS policies. You may need to:');
      console.log('   1. Temporarily disable RLS on organizations table');
      console.log('   2. Or provide SUPABASE_SERVICE_ROLE_KEY in environment');
      return;
    }

    console.log(`📊 Found ${orgs?.length || 0} organizations:`);
    orgs?.forEach((org, i) => {
      console.log(`${i + 1}. "${org.name}" (ID: ${org.id})`);
      console.log(`   Business ID: ${org.business_id || 'N/A'}`);
      console.log(`   Created: ${org.created_at}`);
      if (org.name.toLowerCase().includes('adviso')) {
        console.log('   ⭐ ADVISO ORGANIZATION FOUND!');
      }
      console.log('');
    });

    // If we found organizations, let's look for Adviso
    const advisoOrg = orgs?.find(org => 
      org.name.toLowerCase().includes('adviso') || 
      org.business_id?.toLowerCase().includes('adviso')
    );

    if (advisoOrg) {
      console.log(`✅ Found Adviso organization: "${advisoOrg.name}" (${advisoOrg.id})`);
      
      // Show SQL commands to fix the user access
      console.log('\n📋 SQL commands to run in Supabase SQL Editor:');
      console.log('');
      console.log('-- 1. Find your user ID:');
      console.log("SELECT id, email FROM auth.users WHERE email = 'nika.koiava@gmail.com';");
      console.log('');
      console.log('-- 2. Fix your organization access (replace YOUR_USER_ID):');
      console.log(`INSERT INTO user_organizations (user_id, organization_id, role, is_active, is_primary)`);
      console.log(`VALUES ('YOUR_USER_ID_HERE', '${advisoOrg.id}', 'admin', true, true)`);
      console.log(`ON CONFLICT (user_id, organization_id) DO UPDATE SET`);
      console.log(`  role = 'admin', is_active = true, is_primary = true;`);
      console.log('');
      console.log('-- 3. Verify the fix:');
      console.log(`SELECT uo.*, u.email, o.name as org_name`);
      console.log(`FROM user_organizations uo`);
      console.log(`JOIN auth.users u ON uo.user_id = u.id`);
      console.log(`JOIN organizations o ON uo.organization_id = o.id`);
      console.log(`WHERE u.email = 'nika.koiava@gmail.com';`);

    } else {
      console.log('❌ No Adviso organization found');
      console.log('📝 Available organizations are listed above');
      console.log('   Choose the correct one and use its ID in the user_organizations table');
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

findAndFixOrganizations();