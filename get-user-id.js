/**
 * Get current authenticated user ID
 * Run this script while logged in to get your user ID
 */
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xenJ4bXhqamZka3Z6cHFnZHZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjcwODA1MDksImV4cCI6MjA0MjY1NjUwOX0.yMzFR0EJPr5VxtPABYs-7ogE2EjRE0C3O6JYIuKL_N0';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function getCurrentUser() {
  console.log('🔍 Getting current authenticated user...\n');
  
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error) {
      console.log('❌ Error:', error.message);
      console.log('📝 You need to be logged in through the browser first');
      return;
    }
    
    if (!user) {
      console.log('❌ No authenticated user found');
      console.log('📝 Please log in through your app first, then run this script');
      return;
    }
    
    console.log('✅ Found authenticated user:');
    console.log('📧 Email:', user.email);
    console.log('🆔 User ID:', user.id);
    console.log('📅 Created:', user.created_at);
    
    // Now check organizations
    console.log('\n🏢 Checking available organizations...');
    const { data: orgs, error: orgError } = await supabase
      .from('organizations')
      .select('id, name, business_id')
      .limit(10);
    
    if (orgError) {
      console.log('❌ Error accessing organizations:', orgError.message);
    } else {
      console.log(`📊 Found ${orgs?.length || 0} organizations:`);
      orgs?.forEach((org, i) => {
        console.log(`   ${i + 1}. ${org.name} (ID: ${org.id})`);
      });
      
      if (orgs && orgs.length > 0) {
        console.log('\n📋 SQL to link your user to an organization:');
        console.log(`
INSERT INTO user_organizations (user_id, organization_id, role)
VALUES ('${user.id}', '${orgs[0].id}', 'admin');
        `);
        console.log(`This will link you to: ${orgs[0].name}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

getCurrentUser();