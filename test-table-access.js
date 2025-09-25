const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function testTableAccess() {
  console.log('🔍 Testing table access and RLS policies:\n');
  
  const testTables = ['organizations', 'accounts', 'journal_entries', 'employees'];
  
  for (const table of testTables) {
    try {
      const { data, error, count } = await supabase
        .from(table)
        .select('*', { count: 'exact' })
        .limit(3);
      
      if (error) {
        console.log(`❌ ${table}: ${error.message}`);
      } else {
        console.log(`✅ ${table}: ${count || 0} total records, ${data.length} visible`);
        if (data.length > 0) {
          console.log(`   Sample columns: ${Object.keys(data[0]).slice(0, 5).join(', ')}`);
        }
      }
    } catch (err) {
      console.log(`💥 ${table}: ${err.message}`);
    }
  }

  // Test with anon key to see RLS effect
  console.log('\n🔒 Testing with anon key (simulating dashboard view):\n');
  
  const anonSupabase = createClient(
    'https://pnzvvfnzoitmzyyuorwg.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0NjQ2MTYsImV4cCI6MjA3NDA0MDYxNn0.7z5YRxP8h4ub8Y4mq4t1f6ztH6n6lT1A9Fyl4Xp6q8E'
  );

  for (const table of ['organizations', 'accounts']) {
    try {
      const { data, error } = await anonSupabase
        .from(table)
        .select('*')
        .limit(1);
      
      if (error) {
        console.log(`🔒 ${table} (anon): ${error.message}`);
      } else {
        console.log(`🔓 ${table} (anon): accessible, ${data.length} records visible`);
      }
    } catch (err) {
      console.log(`💥 ${table} (anon): ${err.message}`);
    }
  }
}

testTableAccess().then(() => {
  console.log('\n✅ Table access test complete!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Test failed:', error);
  process.exit(1);
});