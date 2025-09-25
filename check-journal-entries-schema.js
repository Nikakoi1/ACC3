const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://vnzqtjqqglxkxbuxqadx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuenF0anFxZ2x4a3hidXhxYWR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY1NzAyMzEsImV4cCI6MjA0MjE0NjIzMX0.VXTz7y6jYJ4fUMY5kvQVkLggzEYJ8hd3hGhM6SBZMtM';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkJournalEntriesSchema() {
  console.log('Checking journal_entries table schema...\n');
  
  try {
    // Get table info using information_schema
    const { data: columns, error } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type, is_nullable, column_default')
      .eq('table_name', 'journal_entries')
      .eq('table_schema', 'public')
      .order('ordinal_position');

    if (error) {
      console.error('Error fetching schema:', error);
      return;
    }

    if (!columns || columns.length === 0) {
      console.error('No columns found for journal_entries table');
      return;
    }

    console.log('journal_entries table columns:');
    console.log('=====================================');
    columns.forEach(col => {
      console.log(`${col.column_name.padEnd(25)} | ${col.data_type.padEnd(15)} | ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} | ${col.column_default || 'No default'}`);
    });
    
    console.log('\n=====================================');
    console.log(`Total columns: ${columns.length}`);

    // Also check journal_entry_lines schema
    console.log('\n\nChecking journal_entry_lines table schema...\n');
    
    const { data: lineColumns, error: lineError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type, is_nullable, column_default')
      .eq('table_name', 'journal_entry_lines')
      .eq('table_schema', 'public')
      .order('ordinal_position');

    if (lineError) {
      console.error('Error fetching journal_entry_lines schema:', lineError);
      return;
    }

    if (!lineColumns || lineColumns.length === 0) {
      console.error('No columns found for journal_entry_lines table');
      return;
    }

    console.log('journal_entry_lines table columns:');
    console.log('=====================================');
    lineColumns.forEach(col => {
      console.log(`${col.column_name.padEnd(25)} | ${col.data_type.padEnd(15)} | ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} | ${col.column_default || 'No default'}`);
    });
    
    console.log('\n=====================================');
    console.log(`Total columns: ${lineColumns.length}`);

  } catch (err) {
    console.error('Unexpected error:', err);
  }
}

checkJournalEntriesSchema();