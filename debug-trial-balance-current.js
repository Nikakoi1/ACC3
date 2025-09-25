const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://lxoqihiojhqppkksdrga.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx4b3FpaGlvamhxcHBra3NkcmdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzc3NTIzMzMsImV4cCI6MjA1MzMyODMzM30.J0kBUHB97lHgJMeEEPjSGBNJZCgDe7Dh-BfHiFUzuaY';
const supabase = createClient(supabaseUrl, supabaseKey);

async function debugTrialBalance() {
  console.log('=== DEBUGGING TRIAL BALANCE ISSUE ===\n');

  try {
    // 1. Check organizations
    console.log('1. Checking organizations...');
    const { data: orgs, error: orgsError } = await supabase
      .from('organizations')
      .select('id, name')
      .limit(5);
    
    if (orgsError) {
      console.error('Organizations error:', orgsError);
      return;
    }
    
    console.log(`Found ${orgs.length} organizations:`);
    orgs.forEach(org => console.log(`  - ${org.name} (${org.id})`));
    
    if (orgs.length === 0) {
      console.log('❌ No organizations found!');
      return;
    }
    
    const orgId = orgs[0].id;
    console.log(`\nUsing organization: ${orgs[0].name} (${orgId})\n`);

    // 2. Check accounts
    console.log('2. Checking accounts...');
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, code, name, account_type')
      .eq('organization_id', orgId)
      .limit(10);
    
    if (accountsError) {
      console.error('Accounts error:', accountsError);
      return;
    }
    
    console.log(`Found ${accounts.length} accounts:`);
    accounts.forEach(acc => console.log(`  - ${acc.code}: ${acc.name} (${acc.account_type})`));

    // 3. Check journal entries
    console.log('\n3. Checking journal entries...');
    const { data: entries, error: entriesError } = await supabase
      .from('journal_entries')
      .select('id, entry_number, description, status, total_amount, entry_date')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (entriesError) {
      console.error('Journal entries error:', entriesError);
      return;
    }
    
    console.log(`Found ${entries.length} journal entries:`);
    entries.forEach(entry => {
      console.log(`  - #${entry.entry_number}: ${entry.description} (${entry.status}) - $${entry.total_amount} - ${entry.entry_date}`);
    });

    // Count by status
    const draftCount = entries.filter(e => e.status === 'draft').length;
    const postedCount = entries.filter(e => e.status === 'posted').length;
    console.log(`\nStatus breakdown: ${draftCount} draft, ${postedCount} posted`);

    // 4. Check journal entry lines for posted entries
    console.log('\n4. Checking journal entry lines for posted entries...');
    const postedEntries = entries.filter(e => e.status === 'posted');
    
    if (postedEntries.length === 0) {
      console.log('❌ NO POSTED ENTRIES FOUND! This is why trial balance is empty.');
      console.log('   All entries are in DRAFT status and don\'t appear in trial balance.');
      console.log('\n💡 SOLUTION: Use the "Post immediately" checkbox when creating entries,');
      console.log('   or manually post existing draft entries.');
      return;
    }

    const { data: lines, error: linesError } = await supabase
      .from('journal_entry_lines')
      .select(`
        id, 
        account_id, 
        debit_amount, 
        credit_amount,
        accounts!inner(code, name)
      `)
      .in('journal_entry_id', postedEntries.map(e => e.id));
    
    if (linesError) {
      console.error('Journal entry lines error:', linesError);
      return;
    }
    
    console.log(`Found ${lines.length} lines for posted entries:`);
    lines.forEach(line => {
      const amount = line.debit_amount || line.credit_amount;
      const type = line.debit_amount ? 'DR' : 'CR';
      console.log(`  - ${line.accounts.code}: ${line.accounts.name} - ${type} $${amount}`);
    });

    // 5. Check trial balance calculation
    console.log('\n5. Trial balance calculation...');
    const balances = {};
    
    lines.forEach(line => {
      const accountCode = line.accounts.code;
      if (!balances[accountCode]) {
        balances[accountCode] = {
          name: line.accounts.name,
          debit: 0,
          credit: 0
        };
      }
      balances[accountCode].debit += line.debit_amount || 0;
      balances[accountCode].credit += line.credit_amount || 0;
    });

    console.log('Account balances:');
    let totalDebits = 0;
    let totalCredits = 0;
    
    Object.entries(balances).forEach(([code, balance]) => {
      const netBalance = balance.debit - balance.credit;
      if (netBalance !== 0) {
        console.log(`  - ${code}: ${balance.name} = $${netBalance.toFixed(2)}`);
        if (netBalance > 0) totalDebits += netBalance;
        else totalCredits += Math.abs(netBalance);
      }
    });

    console.log(`\nTotal Debits: $${totalDebits.toFixed(2)}`);
    console.log(`Total Credits: $${totalCredits.toFixed(2)}`);
    console.log(`Balanced: ${Math.abs(totalDebits - totalCredits) < 0.01 ? '✅ YES' : '❌ NO'}`);

    if (Object.keys(balances).length === 0) {
      console.log('\n❌ NO BALANCES CALCULATED!');
      console.log('   This confirms the trial balance issue.');
    } else {
      console.log('\n✅ Trial balance data is available!');
      console.log('   If you\'re still seeing "No account balances found",');
      console.log('   there might be a date filter or organization filter issue.');
    }

  } catch (error) {
    console.error('Debug error:', error);
  }
}

debugTrialBalance().catch(console.error);