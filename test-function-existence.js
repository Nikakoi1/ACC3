// Test script to check if the required functions exist in Supabase
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY5NDE2NjEsImV4cCI6MjA0MjUxNzY2MX0.iy-RJD8YwMWJPzVDMsX7kUkQJ6zr5AqzNQ7IIaBU0fQ';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkFunctionExistence() {
    console.log('🔍 Checking if required functions exist in database...\n');

    try {
        // Check create_standard_financial_reports function
        console.log('Testing create_standard_financial_reports...');
        const { data: reportsResult, error: reportsError } = await supabase
            .rpc('create_standard_financial_reports', { 
                organization_id: '00000000-0000-0000-0000-000000000000' // Dummy UUID for test
            });

        if (reportsError) {
            console.log('❌ create_standard_financial_reports error:', reportsError.message);
        } else {
            console.log('✅ create_standard_financial_reports function exists and is callable');
        }

        // Check create_default_translations function
        console.log('\nTesting create_default_translations...');
        const { data: translationsResult, error: translationsError } = await supabase
            .rpc('create_default_translations', { 
                organization_id: '00000000-0000-0000-0000-000000000000' // Dummy UUID for test
            });

        if (translationsError) {
            console.log('❌ create_default_translations error:', translationsError.message);
        } else {
            console.log('✅ create_default_translations function exists and is callable');
        }

        // Check what functions are available
        console.log('\n📋 Querying all available RPC functions...');
        const { data: functions, error: functionsError } = await supabase
            .from('pg_proc')
            .select('proname')
            .eq('pronamespace', 2200) // public schema
            .like('proname', '%create%');

        if (functionsError) {
            console.log('❌ Error querying functions:', functionsError.message);
        } else {
            console.log('Available create functions:');
            functions.forEach(func => console.log(`  - ${func.proname}`));
        }

    } catch (error) {
        console.error('❌ Unexpected error:', error.message);
    }

    console.log('\n🏁 Function existence check complete');
    process.exit(0);
}

checkFunctionExistence();