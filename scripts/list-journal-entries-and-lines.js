// scripts/list-journal-entries-and-lines.js
// List all journal entries and their lines, including status and org, for debugging
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const orgId = '4289fbc1-4fc6-4268-80ed-8e0c57f8fe5d'; // Set to your org ID

async function listEntriesAndLines() {
  const { data: entries, error: entriesError } = await supabase
    .from('journal_entries')
    .select('id, entry_number, status, organization_id')
    .eq('organization_id', orgId);
  if (entriesError) {
    console.error('Error fetching journal entries:', entriesError);
    process.exit(1);
  }
  console.log('Journal Entries:');
  entries.forEach(e => console.log(`${e.entry_number} (${e.id}) - status: ${e.status}`));

  const { data: lines, error: linesError } = await supabase
    .from('journal_entry_lines')
    .select('id, journal_entry_id, account_id, debit_amount, credit_amount')
    .in('journal_entry_id', entries.map(e => e.id));
  if (linesError) {
    console.error('Error fetching journal entry lines:', linesError);
    process.exit(1);
  }
  console.log('\nJournal Entry Lines:');
  lines.forEach(line => {
    const parent = entries.find(e => e.id === line.journal_entry_id);
    console.log(`Line ${line.id}: entry=${line.journal_entry_id} [${parent?.status}], account=${line.account_id}, debit=${line.debit_amount}, credit=${line.credit_amount}`);
  });
}
listEntriesAndLines();
