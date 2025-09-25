/**
 * Test Journal Entry Create and List Flow
 */

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NjQ2MTYsImV4cCI6MjA3NDA0MDYxNn0.3X28tV8pJExFw-Vpv3mAt3RXXavuWWij6JShsrBRxIE';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const TEST_ORG_ID = '550e8400-e29b-41d4-a716-446655440000';

async function testJournalEntryFlow() {
  try {
    console.log('🧪 Testing Journal Entry Create → List Flow');
    
    // 1. First, verify we can GET journal entries (should be empty)
    console.log('\n📋 Step 1: GET existing journal entries...');
    const response1 = await fetch(`http://localhost:3001/api/journal-entries?organization_id=${TEST_ORG_ID}`);
    const getResult = await response1.json();
    console.log('GET Status:', response1.status);
    console.log('Existing entries:', getResult.journal_entries?.length || 0);
    
    // 2. Create a journal entry via API
    console.log('\n💰 Step 2: POST new journal entry...');
    const journalEntryData = {
      organization_id: TEST_ORG_ID,
      description: 'Test API Journal Entry',
      entry_date: '2025-09-24',
      currency: 'USD',
      lines: [
        {
          account_id: '550e8400-e29b-41d4-a716-446655440001', // Cash
          debit_amount: 100.00,
          credit_amount: 0.00,
          description: 'Cash received'
        },
        {
          account_id: '550e8400-e29b-41d4-a716-446655440002', // Revenue
          debit_amount: 0.00,
          credit_amount: 100.00,
          description: 'Service revenue'
        }
      ]
    };
    
    const response2 = await fetch('http://localhost:3001/api/journal-entries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(journalEntryData)
    });
    
    console.log('POST Status:', response2.status);
    const postResult = await response2.text();
    console.log('POST Response:', postResult);
    
    if (response2.status === 201) {
      const createdEntry = JSON.parse(postResult);
      console.log('✅ Journal entry created with ID:', createdEntry.journal_entry?.id);
      
      // 3. GET journal entries again to verify it appears
      console.log('\n📋 Step 3: GET journal entries again...');
      const response3 = await fetch(`http://localhost:3001/api/journal-entries?organization_id=${TEST_ORG_ID}`);
      const getResult2 = await response3.json();
      console.log('GET Status:', response3.status);
      console.log('Total entries now:', getResult2.journal_entries?.length || 0);
      
      if (getResult2.journal_entries?.length > 0) {
        console.log('✅ SUCCESS: Journal entry appears in list!');
        console.log('Entry:', getResult2.journal_entries[0]);
      } else {
        console.log('❌ ISSUE: Journal entry not found in list');
      }
      
    } else {
      console.log('❌ Journal entry creation failed');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testJournalEntryFlow();