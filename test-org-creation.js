const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function testCreateOrganization() {
  try {
    console.log('Testing organization creation...');
    
    // Test 1: Create org with existing tax number (should fail)
    console.log('\nTest 1: Creating org with existing tax number (402272964)...');
    const { data: result1, error: error1 } = await supabase
      .rpc('create_organization_with_details', {
        p_name: 'Test Organization 1',
        p_tax_number: '402272964', // This already exists
        p_business_type: 'llc',
        p_default_currency: 'GEL',
        p_admin_user_id: '00000000-0000-0000-0000-000000000000' // dummy ID for test
      });
    
    if (error1) {
      console.log('❌ Error (expected):', error1);
    } else {
      console.log('Result:', result1);
    }
    
    // Test 2: Create org with new tax number (should succeed)
    console.log('\nTest 2: Creating org with new tax number...');
    const { data: result2, error: error2 } = await supabase
      .rpc('create_organization_with_details', {
        p_name: 'Test Organization 2',
        p_tax_number: '999999999', // New tax number
        p_business_type: 'llc',
        p_default_currency: 'GEL',
        p_admin_user_id: '00000000-0000-0000-0000-000000000000' // dummy ID for test
      });
    
    if (error2) {
      console.log('❌ Error:', error2);
    } else {
      console.log('✓ Result:', result2);
    }
    
    // Test 3: Create org with NULL tax number (should succeed)
    console.log('\nTest 3: Creating org with NULL tax number...');
    const { data: result3, error: error3 } = await supabase
      .rpc('create_organization_with_details', {
        p_name: 'Test Organization 3',
        p_tax_number: null,
        p_business_type: 'llc',
        p_default_currency: 'GEL',
        p_admin_user_id: '00000000-0000-0000-0000-000000000000' // dummy ID for test
      });
    
    if (error3) {
      console.log('❌ Error:', error3);
    } else {
      console.log('✓ Result:', result3);
    }
    
    // Test 4: Create org with empty string tax number (should succeed)
    console.log('\nTest 4: Creating org with empty string tax number...');
    const { data: result4, error: error4 } = await supabase
      .rpc('create_organization_with_details', {
        p_name: 'Test Organization 4',
        p_tax_number: '',
        p_business_type: 'llc',
        p_default_currency: 'GEL',
        p_admin_user_id: '00000000-0000-0000-0000-000000000000' // dummy ID for test
      });
    
    if (error4) {
      console.log('❌ Error:', error4);
    } else {
      console.log('✓ Result:', result4);
    }
    
  } catch (error) {
    console.error('Test error:', error);
  }
}

testCreateOrganization();