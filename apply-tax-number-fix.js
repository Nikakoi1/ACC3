const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function fixTaxNumberConstraint() {
  try {
    console.log('Step 1: Dropping existing constraint...');
    
    // Drop existing constraint
    const { error: dropError } = await supabase.rpc('exec_sql', {
      sql: 'ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_tax_number_key;'
    });
    
    if (dropError) {
      console.log('Drop constraint error (might be expected):', dropError);
    } else {
      console.log('✓ Constraint dropped successfully');
    }
    
    console.log('Step 2: Creating partial unique index...');
    
    // Create partial unique index
    const { error: indexError } = await supabase.rpc('exec_sql', {
      sql: `CREATE UNIQUE INDEX IF NOT EXISTS organizations_tax_number_unique_idx 
            ON public.organizations (tax_number) 
            WHERE tax_number IS NOT NULL AND tax_number != '';`
    });
    
    if (indexError) {
      console.log('Index creation error:', indexError);
    } else {
      console.log('✓ Partial unique index created successfully');
    }
    
    console.log('Step 3: Reading new function definition...');
    
    // Read the function definition from the file
    const functionSql = fs.readFileSync('fix_tax_number_constraint.sql', 'utf8');
    
    // Extract just the function creation part (skip the ALTER and CREATE INDEX)
    const functionStart = functionSql.indexOf('CREATE OR REPLACE FUNCTION');
    const functionPart = functionSql.substring(functionStart);
    
    console.log('Step 4: Creating updated function...');
    
    // Create the updated function
    const { error: functionError } = await supabase.rpc('exec_sql', {
      sql: functionPart
    });
    
    if (functionError) {
      console.log('Function creation error:', functionError);
    } else {
      console.log('✓ Function updated successfully');
    }
    
    console.log('Tax number constraint fix completed!');
    
  } catch (error) {
    console.error('Error:', error);
  }
}

fixTaxNumberConstraint();