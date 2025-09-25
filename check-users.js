const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function checkUsers() {
  try {
    console.log('Checking user accounts...');
    
    // Check profiles table (should show existing users)
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, email, first_name, last_name, created_at');
    
    if (profilesError) {
      console.log('❌ Profiles error:', profilesError);
    } else {
      console.log('✓ Existing user profiles:');
      profiles.forEach(profile => {
        console.log(`- Email: ${profile.email}`);
        console.log(`  Name: ${profile.first_name} ${profile.last_name}`);
        console.log(`  ID: ${profile.id}`);
        console.log(`  Created: ${profile.created_at}`);
        console.log();
      });
    }
    
    // Check user organizations to see which users have organizations
    const { data: userOrgs, error: orgsError } = await supabase
      .from('user_organizations')
      .select(`
        user_id,
        role,
        is_primary,
        organization:organizations!inner(
          name,
          tax_number
        )
      `);
    
    if (orgsError) {
      console.log('❌ User organizations error:', orgsError);
    } else {
      console.log('✓ User organization mappings:');
      userOrgs.forEach(userOrg => {
        console.log(`- User ID: ${userOrg.user_id}`);
        console.log(`  Organization: ${userOrg.organization.name}`);
        console.log(`  Role: ${userOrg.role}`);
        console.log(`  Primary: ${userOrg.is_primary}`);
        console.log();
      });
    }
    
  } catch (error) {
    console.error('Exception:', error);
  }
}

checkUsers();