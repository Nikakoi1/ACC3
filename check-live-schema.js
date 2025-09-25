const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://vnzqtjqqglxkxbuxqadx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuenF0anFxZ2x4a3hidXhxYWR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjY1NzAyMzEsImV4cCI6MjA0MjE0NjIzMX0.VXTz7y6jYJ4fUMY5kvQVkLggzEYJ8hd3hGhM6SBZMtM';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkLiveSchema() {
  console.log('Testing actual database schema by attempting inserts...\n');
  
  try {
    // First, let's try to insert a minimal journal entry to see what fails
    console.log('1. Testing journal_entries insert...');
    const testJournalEntry = {
      organization_id: '639468d8-3ad1-4d0f-b2f4-29feddabfeed',
      entry_date: '2025-09-24',
      entry_number: 'TEST-SCHEMA-001',
      description: 'Schema test entry',
      total_amount: 100.00,
      status: 'draft',
      created_by: '25a0ceb0-03fc-4b12-a9d0-7bdc33e88eee'
    };
    
    const { data: journalEntry, error: journalError } = await supabase
      .from('journal_entries')
      .insert(testJournalEntry)
      .select()
      .single();
    
    if (journalError) {
      console.log('❌ Journal entry insert failed:');
      console.log('Error message:', journalError.message);
      console.log('Error details:', journalError.details);
      console.log('Error hint:', journalError.hint);
      
      // Try with period fields
      console.log('\n2. Trying with period fields...');
      const testWithPeriod = {
        ...testJournalEntry,
        entry_number: 'TEST-SCHEMA-002',
        period_year: 2025,
        period_month: 9
      };
      
      const { data: journalEntry2, error: journalError2 } = await supabase
        .from('journal_entries')
        .insert(testWithPeriod)
        .select()
        .single();
      
      if (journalError2) {
        console.log('❌ Still failed with period fields:');
        console.log('Error message:', journalError2.message);
        return;
      } else {
        console.log('✅ Journal entry created with period fields:', journalEntry2.id);
        journalEntry = journalEntry2;
      }
    } else {
      console.log('✅ Journal entry created successfully:', journalEntry.id);
    }
    
    if (!journalEntry) {
      console.log('No journal entry to test lines with');
      return;
    }
    
    // Test journal_entry_lines with different column variations
    console.log('\n3. Testing journal_entry_lines insert...');
    
    // Get a valid account_id first
    const { data: accounts } = await supabase
      .from('accounts')
      .select('id')
      .eq('organization_id', '639468d8-3ad1-4d0f-b2f4-29feddabfeed')
      .limit(1);
    
    if (!accounts || accounts.length === 0) {
      console.log('❌ No accounts found to test with');
      return;
    }
    
    const accountId = accounts[0].id;
    console.log('Using account ID:', accountId);
    
    // Try line_order first
    console.log('\n3a. Trying with line_order...');
    const testLineWithOrder = {
      journal_entry_id: journalEntry.id,
      account_id: accountId,
      debit_amount: 100.00,
      credit_amount: 0.00,
      description: 'Test line',
      line_order: 1
    };
    
    const { data: line1, error: lineError1 } = await supabase
      .from('journal_entry_lines')
      .insert(testLineWithOrder)
      .select()
      .single();
    
    if (lineError1) {
      console.log('❌ line_order failed:', lineError1.message);
      
      // Try line_number
      console.log('\n3b. Trying with line_number...');
      const testLineWithNumber = {
        ...testLineWithOrder,
        line_number: 1
      };
      delete testLineWithNumber.line_order;
      
      const { data: line2, error: lineError2 } = await supabase
        .from('journal_entry_lines')
        .insert(testLineWithNumber)
        .select()
        .single();
      
      if (lineError2) {
        console.log('❌ line_number failed:', lineError2.message);
        
        // Try without line field
        console.log('\n3c. Trying without line ordering field...');
        const testLineMinimal = {
          journal_entry_id: journalEntry.id,
          account_id: accountId,
          debit_amount: 100.00,
          credit_amount: 0.00,
          description: 'Test line'
        };
        
        const { data: line3, error: lineError3 } = await supabase
          .from('journal_entry_lines')
          .insert(testLineMinimal)
          .select()
          .single();
        
        if (lineError3) {
          console.log('❌ Minimal line failed:', lineError3.message);
        } else {
          console.log('✅ Line created without ordering field:', line3.id);
          console.log('Line data:', line3);
        }
      } else {
        console.log('✅ Line created with line_number:', line2.id);
        console.log('Line data:', line2);
      }
    } else {
      console.log('✅ Line created with line_order:', line1.id);
      console.log('Line data:', line1);
    }
    
    // Clean up test data
    console.log('\n4. Cleaning up test data...');
    await supabase
      .from('journal_entries')
      .delete()
      .eq('id', journalEntry.id);
    console.log('✅ Test data cleaned up');
    
  } catch (err) {
    console.error('Unexpected error:', err);
  }
}

checkLiveSchema();