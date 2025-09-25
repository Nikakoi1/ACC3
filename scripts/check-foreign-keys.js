// scripts/check-foreign-keys.js
// Check foreign key constraints for journal_entry_lines → journal_entries
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkForeignKeys() {
  const { data, error } = await supabase.rpc('check_foreign_keys', {
    table_name: 'journal_entry_lines'
  });
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  if (!data.length) {
    console.log('No foreign keys found for journal_entry_lines.');
  } else {
    data.forEach(fk => {
      console.log(`FK: ${fk.constraint_name} | ${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}`);
    });
  }
}
checkForeignKeys();
