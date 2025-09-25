const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function testDefaultChart() {
  try {
    console.log('Testing default chart creation...');
    
    // Test with a known organization ID (using Adviso)
    const testOrgId = '639468d8-3ad1-4d0f-b2f4-29feddabfeed';
    
    console.log('Calling create_default_chart_of_accounts_with_currency...');
    const { data, error } = await supabase
      .rpc('create_default_chart_of_accounts_with_currency', {
        organization_id: testOrgId
      });
    
    if (error) {
      console.log('❌ Function error:', error);
      console.log('Error code:', error.code);
      console.log('Error message:', error.message);
      console.log('Error details:', error.details);
      console.log('Error hint:', error.hint);
    } else {
      console.log('✓ Function executed successfully');
      console.log('Accounts created:', data);
    }
    
    // Also check if the function exists
    console.log('\nChecking if function exists...');
    const { data: functions, error: funcError } = await supabase
      .rpc('exec_sql', { 
        sql: `SELECT proname, pronargs FROM pg_proc WHERE proname LIKE '%default_chart%';`
      });
    
    if (funcError) {
      console.log('Cannot check functions (expected):', funcError.message);
    } else {
      console.log('Functions found:', functions);
    }
    
  } catch (error) {
    console.error('Exception:', error);
  }
}

testDefaultChart();