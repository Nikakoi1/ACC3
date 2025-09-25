// scripts/list-journal-entry-lines.js
// List all journal_entry_lines for a given organization, including parent journal entry status
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const orgId = '4289fbc1-4fc6-4268-80ed-8e0c57f8fe5d'; // Adviso_Test org ID

async function listJournalEntryLines() {
  const { data, error } = await supabase
    .from('journal_entry_lines')
    .select(`id, account_id, debit_amount, credit_amount, journal_entry_id, journal_entries(status, organization_id)`)
    .eq('journal_entries.organization_id', orgId);
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  if (!data.length) {
    console.log('No journal_entry_lines found for org:', orgId);
  } else {
    data.forEach(line => {
      console.log(`Line ${line.id}: account_id=${line.account_id}, debit=${line.debit_amount}, credit=${line.credit_amount}, entry_id=${line.journal_entry_id}, entry_status=${line.journal_entries?.status}`);
    });
  }
}
listJournalEntryLines();
