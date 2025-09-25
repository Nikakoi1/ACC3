const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function testAllMigrations() {
  console.log('🔍 Testing all database tables from migrations 001-019:\n');
  
  // Expected tables from each migration file
  const expectedTables = [
    { migration: '001_create_profiles.sql', tables: ['profiles'] },
    { migration: '002_create_organizations.sql', tables: ['organizations'] },
    { migration: '003_create_user_organizations.sql', tables: ['user_organizations'] },
    { migration: '004_create_accounts.sql', tables: ['accounts'] },
    { migration: '005_create_journal_entries.sql', tables: ['journal_entries'] },
    { migration: '006_create_journal_entry_lines.sql', tables: ['journal_entry_lines'] },
    { migration: '007_create_employees.sql', tables: ['employees'] },
    { migration: '008_create_salary_records.sql', tables: ['salary_records'] },
    { migration: '009_create_assets.sql', tables: ['assets'] },
    { migration: '010_create_depreciation_schedules.sql', tables: ['depreciation_schedules'] },
    { migration: '011_create_translations.sql', tables: ['translations'] },
    { migration: '012_create_financial_reports.sql', tables: ['financial_reports'] },
    { migration: '013_create_user_sessions.sql', tables: ['user_sessions'] },
    { migration: '014_create_rls_policies.sql', tables: [] }, // RLS policies, no new tables
    { migration: '015_create_figma_templates.sql', tables: ['figma_templates'] },
    { migration: '016_add_account_currency.sql', tables: [] }, // Adds column to accounts
    { migration: '017_create_exchange_rates.sql', tables: ['exchange_rates'] },
    { migration: '018_fix_tax_number_constraint.sql', tables: [] }, // Constraint fix
    { migration: '019_remove_old_chart_function.sql', tables: [] } // Function removal
  ];

  const results = {
    existing: [],
    missing: [],
    errors: []
  };

  // Test each expected table
  for (const migration of expectedTables) {
    console.log(`📁 ${migration.migration}:`);
    
    if (migration.tables.length === 0) {
      console.log(`   ⚪ No tables to test (policies/constraints/functions only)\n`);
      continue;
    }
    
    for (const tableName of migration.tables) {
      try {
        const { data, error, count } = await supabase
          .from(tableName)
          .select('*', { count: 'exact' })
          .limit(1);
        
        if (error) {
          if (error.message.includes('does not exist') || error.code === '42P01') {
            console.log(`   ❌ ${tableName}: Table does not exist`);
            results.missing.push({ migration: migration.migration, table: tableName, error: 'Table not found' });
          } else {
            console.log(`   ⚠️  ${tableName}: ${error.message}`);
            results.errors.push({ migration: migration.migration, table: tableName, error: error.message });
          }
        } else {
          console.log(`   ✅ ${tableName}: Exists (${count || 0} records)`);
          results.existing.push({ migration: migration.migration, table: tableName, count: count || 0 });
          
          // Show sample columns if data exists
          if (data && data.length > 0) {
            const columns = Object.keys(data[0]);
            console.log(`      📋 Columns: ${columns.slice(0, 6).join(', ')}${columns.length > 6 ? '...' : ''}`);
          }
        }
      } catch (err) {
        console.log(`   💥 ${tableName}: ${err.message}`);
        results.errors.push({ migration: migration.migration, table: tableName, error: err.message });
      }
    }
    console.log('');
  }

  // Additional tests for modified tables (migrations that add columns)
  console.log('🔧 Testing table modifications:\n');
  
  // Test accounts table for currency column (migration 016)
  try {
    const { data: accountsData } = await supabase
      .from('accounts')
      .select('currency')
      .limit(1);
    
    if (accountsData !== null) {
      console.log('✅ accounts.currency: Column exists (migration 016 applied)');
    }
  } catch (err) {
    console.log('❌ accounts.currency: Column missing (migration 016 not applied)');
  }

  // Summary
  console.log('\n📊 MIGRATION STATUS SUMMARY:');
  console.log('════════════════════════════════\n');
  
  console.log(`✅ Existing tables: ${results.existing.length}`);
  results.existing.forEach(item => {
    console.log(`   • ${item.table} (${item.count} records)`);
  });
  
  if (results.missing.length > 0) {
    console.log(`\n❌ Missing tables: ${results.missing.length}`);
    results.missing.forEach(item => {
      console.log(`   • ${item.table} (from ${item.migration})`);
    });
  }
  
  if (results.errors.length > 0) {
    console.log(`\n⚠️  Tables with errors: ${results.errors.length}`);
    results.errors.forEach(item => {
      console.log(`   • ${item.table}: ${item.error}`);
    });
  }

  // Missing migrations to run
  const missingMigrations = [...new Set(results.missing.map(item => item.migration))];
  if (missingMigrations.length > 0) {
    console.log(`\n🔧 MIGRATIONS TO RUN:`);
    console.log('═══════════════════════\n');
    missingMigrations.forEach(migration => {
      console.log(`   📄 ${migration}`);
    });
    console.log('\n💡 You need to execute these migration files in your Supabase SQL Editor.');
  } else {
    console.log('\n🎉 ALL MIGRATIONS APPEAR TO BE APPLIED!');
  }

  // Test a few core tables for basic functionality
  console.log('\n🧪 BASIC FUNCTIONALITY TEST:');
  console.log('═══════════════════════════════\n');
  
  const functionalityTests = [
    { table: 'organizations', description: 'Multi-tenancy foundation' },
    { table: 'accounts', description: 'Chart of accounts' },
    { table: 'journal_entries', description: 'Double-entry bookkeeping' },
    { table: 'figma_templates', description: 'Design integration' }
  ];

  for (const test of functionalityTests) {
    try {
      const { count, error } = await supabase
        .from(test.table)
        .select('*', { count: 'exact' })
        .limit(1);
      
      if (error) {
        console.log(`❌ ${test.description}: ${test.table} not accessible`);
      } else {
        console.log(`✅ ${test.description}: Ready (${count || 0} records in ${test.table})`);
      }
    } catch (err) {
      console.log(`💥 ${test.description}: ${test.table} error - ${err.message}`);
    }
  }
}

testAllMigrations().then(() => {
  console.log('\n✅ Database migration test complete!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Test failed:', error);
  process.exit(1);
});