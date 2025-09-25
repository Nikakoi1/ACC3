const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24' // Using service role key to bypass RLS
);

async function checkOrganizations() {
  try {
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, tax_number')
      .limit(10);
    
    if (error) {
      console.log('Error:', error);
    } else {
      console.log('Existing organizations:', data);
      console.log('Total count:', data?.length || 0);
    }
  } catch (err) {
    console.log('Exception:', err);
  }
}

checkOrganizations();