/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: database
 * @principles: ["data-reliability"]
 * @standards: ["comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

const { createClient } = require('@supabase/supabase-js');

// Your Supabase credentials
const supabaseUrl = 'https://pnzvvfnzoitmzyyuorwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDatabaseStatus() {
  try {
    console.log('🔍 Checking database status with service role...\n');

    // Use service role to query system tables directly
    const { data: tables, error: tablesError } = await supabase
      .rpc('get_public_tables');

    if (tablesError) {
      console.log('Trying alternative method...');
      
      // Alternative: Try to query information_schema directly
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/get_public_tables`, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        // Fallback: test each table individually
        console.log('Using table testing method...\n');
        await testTablesIndividually();
        return;
      }
    }

    // Expected tables from our migrations
    const expectedTables = [
      'profiles',
      'organizations',
      'user_organizations', 
      'accounts',
      'journal_entries',
      'journal_entry_lines',
      'employees',
      'salary_records',
      'assets',
      'depreciation_schedules',
      'translations',
      'financial_reports',
      'report_executions',
      'user_sessions',
      'ai_conversations',
      'ai_messages',
      'context_memory'
    ];

    console.log('� Existing tables in public schema:');
    const existingTables = tables ? tables.map(t => t.table_name || t) : [];
    existingTables.forEach(table => console.log(`  ✅ ${table}`));

    console.log('\n📊 Migration Status:');
    const missingTables = [];
    
    expectedTables.forEach(table => {
      if (existingTables.includes(table)) {
        console.log(`  ✅ ${table} - EXISTS`);
      } else {
        console.log(`  ❌ ${table} - MISSING`);
        missingTables.push(table);
      }
    });

    console.log(`\n📈 Progress: ${existingTables.filter(t => expectedTables.includes(t)).length}/${expectedTables.length} tables migrated`);

    if (missingTables.length > 0) {
      console.log('\n🚧 Tables that need migration:');
      missingTables.forEach(table => console.log(`  - ${table}`));
      
      console.log('\n📋 Migration files to apply:');
      const migrationMapping = {
        'profiles': '001_create_profiles.sql',
        'organizations': '002_create_organizations.sql',
        'user_organizations': '003_create_user_organizations.sql',
        'accounts': '004_create_accounts.sql',
        'journal_entries': '005_create_journal_entries.sql',
        'journal_entry_lines': '006_create_journal_entry_lines.sql',
        'employees': '007_create_employees.sql',
        'salary_records': '008_create_salary_records.sql',
        'assets': '009_create_assets.sql',
        'depreciation_schedules': '010_create_depreciation_schedules.sql',
        'translations': '011_create_translations.sql',
        'financial_reports': '012_create_financial_reports.sql',
        'report_executions': '012_create_financial_reports.sql',
        'user_sessions': '013_create_user_sessions.sql',
        'ai_conversations': '013_create_user_sessions.sql',
        'ai_messages': '013_create_user_sessions.sql',
        'context_memory': '013_create_user_sessions.sql'
      };

      const migrationsNeeded = new Set();
      missingTables.forEach(table => {
        if (migrationMapping[table]) {
          migrationsNeeded.add(migrationMapping[table]);
        }
      });

      Array.from(migrationsNeeded).sort().forEach(migration => {
        console.log(`  📄 ${migration}`);
      });
    } else {
      console.log('\n🎉 All tables have been migrated!');
    }

  } catch (error) {
    console.error('❌ Direct query failed, using fallback method...');
    await testTablesIndividually();
  }
}

async function testTablesIndividually() {
  // Expected tables from our migrations
  const expectedTables = [
    'profiles',
    'organizations',
    'user_organizations', 
    'accounts',
    'journal_entries',
    'journal_entry_lines',
    'employees',
    'salary_records',
    'assets',
    'depreciation_schedules',
    'translations',
    'financial_reports',
    'report_executions',
    'user_sessions',
    'ai_conversations',
    'ai_messages',
    'context_memory'
  ];

  console.log('📊 Testing table access with service role:');
  const existingTables = [];
  const missingTables = [];
  
  // Test each table by trying to query it
  for (const table of expectedTables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .limit(1);
      
      if (error) {
        if (error.message.includes('does not exist') || error.code === 'PGRST116') {
          console.log(`  ❌ ${table} - MISSING`);
          missingTables.push(table);
        } else {
          console.log(`  ✅ ${table} - EXISTS (${error.message.includes('permission') ? 'RLS protected' : 'accessible'})`);
          existingTables.push(table);
        }
      } else {
        console.log(`  ✅ ${table} - EXISTS (${data.length} records visible)`);
        existingTables.push(table);
      }
    } catch (err) {
      console.log(`  ❌ ${table} - MISSING (${err.message})`);
      missingTables.push(table);
    }
  }

  console.log(`\n📈 Progress: ${existingTables.length}/${expectedTables.length} tables available`);

  if (missingTables.length > 0) {
    console.log('\n🚧 Tables that need migration:');
    missingTables.forEach(table => console.log(`  - ${table}`));
  } else {
    console.log('\n🎉 All tables have been migrated!');
  }
}

// Run the check
checkDatabaseStatus().then(() => {
  console.log('\n✅ Database status check complete!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Script failed:', error);
  process.exit(1);
});