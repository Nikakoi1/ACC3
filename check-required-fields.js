const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://vnzqtjqqglxkxbuxqadx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuenF0anFxZ2x4a3hidXhxYWR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY1NzAyMzEsImV4cCI6MjA0MjE0NjIzMX0.VXTz7y6jYJ4fUMY5kvQVkLggzEYJ8hd3hGhM6SBZMtM';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkDatabaseConstraints() {
  console.log('Checking database constraints and schema...\n');
  
  try {
    // Direct database query to check the actual table structure
    const { data, error } = await supabase.rpc('get_table_columns', {
      table_schema: 'public',
      table_name: 'journal_entries'
    });

    if (error) {
      console.log('Custom function not available, trying direct approach...\n');
      
      // Try a simple insert to see what fields are actually required
      const testInsert = {
        organization_id: '639468d8-3ad1-4d0f-b2f4-29feddabfeed',
        entry_date: '2025-09-24',
        entry_number: 'TEST-001',
        description: 'Test entry to check required fields',
        total_amount: 100.00,
        status: 'draft',
        created_by: '25a0ceb0-03fc-4b12-a9d0-7bdc33e88eee'
      };
      
      console.log('Attempting test insert to identify missing required fields...');
      console.log('Test insert data:', JSON.stringify(testInsert, null, 2));
      
      const { data: insertResult, error: insertError } = await supabase
        .from('journal_entries')
        .insert(testInsert)
        .select();
      
      if (insertError) {
        console.log('\n❌ Insert failed with error:');
        console.log('Error message:', insertError.message);
        console.log('Error code:', insertError.code);
        console.log('Error details:', insertError.details);
        console.log('Error hint:', insertError.hint);
        
        // Check if it's a NOT NULL constraint violation
        if (insertError.message.includes('not-null constraint')) {
          const match = insertError.message.match(/column "([^"]+)"/);
          if (match) {
            console.log(`\n🔍 Missing required column: ${match[1]}`);
          }
        }
      } else {
        console.log('✅ Insert succeeded:', insertResult);
        
        // Clean up test record
        if (insertResult && insertResult[0]) {
          await supabase
            .from('journal_entries')
            .delete()
            .eq('id', insertResult[0].id);
          console.log('🧹 Cleaned up test record');
        }
      }
    } else {
      console.log('Column information:', data);
    }

  } catch (err) {
    console.error('Unexpected error:', err);
  }
}

checkDatabaseConstraints();