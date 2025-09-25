// Quick test to verify if both functions exist and are callable
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY5NDE2NjEsImV4cCI6MjA0MjUxNzY2MX0.iy-RJD8YwMWJPzVDMsX7kUkQJ6zr5AqzNQ7IIaBU0fQ';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testFunctions() {
    console.log('🔍 Testing database functions availability...\n');

    try {
        // Test create_standard_financial_reports
        console.log('Testing create_standard_financial_reports...');
        const { data: reportsData, error: reportsError } = await supabase
            .rpc('create_standard_financial_reports', { 
                organization_id: '00000000-0000-0000-0000-000000000000'
            });

        if (reportsError) {
            console.log('❌ create_standard_financial_reports error:', reportsError.message);
            console.log('   Status:', reportsError.details || 'No details');
        } else {
            console.log('✅ create_standard_financial_reports is callable');
        }

        // Test create_default_translations
        console.log('\nTesting create_default_translations...');
        const { data: translationsData, error: translationsError } = await supabase
            .rpc('create_default_translations', { 
                organization_id: '00000000-0000-0000-0000-000000000000'
            });

        if (translationsError) {
            console.log('❌ create_default_translations error:', translationsError.message);
            console.log('   Status:', translationsError.details || 'No details');
        } else {
            console.log('✅ create_default_translations is callable');
        }

    } catch (error) {
        console.error('❌ Unexpected error:', error.message);
    }

    console.log('\n🏁 Function test complete');
    process.exit(0);
}

testFunctions();