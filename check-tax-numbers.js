const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function checkTaxNumbers() {
  try {
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, tax_number, created_at')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.log('Error:', error);
      return;
    }

    console.log('All organizations with tax numbers:');
    data?.forEach(org => {
      console.log(`- Name: ${org.name}`);
      console.log(`  Tax Number: '${org.tax_number}' (${typeof org.tax_number})`);
      console.log(`  Created: ${org.created_at}`);
      console.log();
    });
  } catch (err) {
    console.log('Exception:', err);
  }
}

checkTaxNumbers();