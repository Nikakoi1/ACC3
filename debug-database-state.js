const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://lxoqihiojhqppkksdrga.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4b3FpaGlvamhxcHBra3NkcmdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzc3NTIzMzMsImV4cCI6MjA1MzMyODMzM30.J0kBUHB97lHgJMeEEPjSGBNJZCgDe7Dh-BfHiFUzuaY';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDatabaseState() {
  console.log('=== Checking Database State ===');
  
  // Check journal entries
  console.log('\n1. Checking Journal Entries...');
  const { data: entries, error: entriesError } = await supabase
    .from('journal_entries')
    .select('id, organization_id, status, entry_date, description, total_amount')
    .order('created_at', { ascending: false })
    .limit(10);
  
  if (entriesError) {
    console.error('Error fetching journal entries:', entriesError);
    return;
  }
  
  console.log(`Found ${entries.length} journal entries`);
  entries.forEach((entry, i) => {
    console.log(`Entry ${i+1}:`, {
      id: entry.id.substring(0, 8) + '...',
      org: entry.organization_id.substring(0, 8) + '...',
      status: entry.status,
      date: entry.entry_date,
      amount: entry.total_amount
    });
  });
  
  // Check journal entry lines for first entry
  if (entries.length > 0) {
    console.log('\n2. Checking Journal Entry Lines...');
    const firstEntryId = entries[0].id;
    
    const { data: lines, error: linesError } = await supabase
      .from('journal_entry_lines')
      .select('id, account_id, debit_amount, credit_amount, description')
      .eq('journal_entry_id', firstEntryId);
    
    if (linesError) {
      console.error('Error fetching lines:', linesError);
    } else {
      console.log(`Found ${lines.length} lines for entry ${firstEntryId.substring(0, 8)}...`);
      lines.forEach((line, i) => {
        console.log(`Line ${i+1}:`, {
          account: line.account_id.substring(0, 8) + '...',
          debit: line.debit_amount,
          credit: line.credit_amount,
          desc: line.description.substring(0, 30) + '...'
        });
      });
    }
  }
  
  // Check accounts
  console.log('\n3. Checking Accounts...');
  const { data: accounts, error: accountsError } = await supabase
    .from('accounts')
    .select('id, organization_id, code, name, account_type, is_active')
    .eq('is_active', true)
    .limit(5);
  
  if (accountsError) {
    console.error('Error fetching accounts:', accountsError);
  } else {
    console.log(`Found ${accounts.length} active accounts`);
    accounts.forEach((account, i) => {
      console.log(`Account ${i+1}:`, {
        code: account.code,
        name: account.name.substring(0, 20) + '...',
        type: account.account_type,
        org: account.organization_id.substring(0, 8) + '...'
      });
    });
  }
  
  // Check organizations
  console.log('\n4. Checking Organizations...');
  const { data: orgs, error: orgsError } = await supabase
    .from('organizations')
    .select('id, name, business_type')
    .limit(5);
  
  if (orgsError) {
    console.error('Error fetching organizations:', orgsError);
  } else {
    console.log(`Found ${orgs.length} organizations`);
    orgs.forEach((org, i) => {
      console.log(`Org ${i+1}:`, {
        id: org.id.substring(0, 8) + '...',
        name: org.name,
        type: org.business_type
      });
    });
  }
}

checkDatabaseState().catch(console.error);