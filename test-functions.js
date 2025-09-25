// Test if the functions exist in the database
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NjQ2MTYsImV4cCI6MjA3NDA0MDYxNn0.3X28tV8pJExFw-Vpv3mAt3RXXavuWWij6JShsrBRxIE';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testFunctions() {
  console.log('Testing if functions exist...');
  
  try {
    // Test create_default_translations function
    console.log('\n1. Testing create_default_translations...');
    const { data: translations, error: translationsError } = await supabase
      .rpc('create_default_translations', {
        organization_id: '00000000-0000-0000-0000-000000000000' // dummy UUID
      });
    
    if (translationsError) {
      console.log('❌ create_default_translations error:', translationsError);
    } else {
      console.log('✅ create_default_translations exists and callable');
    }
    
    // Test create_standard_financial_reports function
    console.log('\n2. Testing create_standard_financial_reports...');
    const { data: reports, error: reportsError } = await supabase
      .rpc('create_standard_financial_reports', {
        organization_id: '00000000-0000-0000-0000-000000000000' // dummy UUID
      });
    
    if (reportsError) {
      console.log('❌ create_standard_financial_reports error:', reportsError);
    } else {
      console.log('✅ create_standard_financial_reports exists and callable');
    }
    
  } catch (error) {
    console.error('Connection error:', error);
  }
}

testFunctions();