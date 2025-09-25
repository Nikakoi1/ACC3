// scripts/list-accounts-with-status.js
// List all accounts for the org, including is_active status
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const orgId = '4289fbc1-4fc6-4268-80ed-8e0c57f8fe5d'; // Set to your org ID

async function listAccounts() {
  const { data, error } = await supabase
    .from('accounts')
    .select('id, code, name, is_active, organization_id')
    .eq('organization_id', orgId);
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  if (!data.length) {
    console.log('No accounts found for org:', orgId);
  } else {
    data.forEach(acc => console.log(`${acc.code} - ${acc.name} (${acc.id}) | is_active: ${acc.is_active}`));
  }
}
listAccounts();
