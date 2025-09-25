// Check table structure
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NjQ2MTYsImV4cCI6MjA3NDA0MDYxNn0.3X28tV8pJExFw-Vpv3mAt3RXXavuWWij6JShsrBRxIE';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTables() {
  console.log('Checking table structures...');
  
  try {
    // Check if translations table exists
    console.log('\n1. Checking translations table...');
    const { data: translationsData, error: translationsError } = await supabase
      .from('translations')
      .select('*')
      .limit(1);
    
    if (translationsError) {
      console.log('❌ translations table error:', translationsError.message);
    } else {
      console.log('✅ translations table exists');
    }
    
    // Check if financial_reports table exists
    console.log('\n2. Checking financial_reports table...');
    const { data: reportsData, error: reportsError } = await supabase
      .from('financial_reports')
      .select('*')
      .limit(1);
    
    if (reportsError) {
      console.log('❌ financial_reports table error:', reportsError.message);
    } else {
      console.log('✅ financial_reports table exists');
    }
    
  } catch (error) {
    console.error('Connection error:', error);
  }
}

checkTables();