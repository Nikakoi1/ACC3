// List all accounts for a given organization using Supabase client
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [data-reliability, clarity-over-complexity]
 * @standards: [comprehensive-error-handling]
 * @last-updated: 2025-09-24
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// TODO: Replace with your new organization ID
const orgId = 'PASTE_YOUR_ORG_ID_HERE';

async function listAccounts() {
  if (orgId === 'PASTE_YOUR_ORG_ID_HERE') {
    console.error('Please set your new organization ID in the script.');
    process.exit(1);
  }
  const { data, error } = await supabase
    .from('accounts')
    .select('id, code, name, organization_id')
    .eq('organization_id', orgId);
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  if (!data.length) {
    console.log('No accounts found for org:', orgId);
  } else {
    data.forEach(acc => console.log(`${acc.code} - ${acc.name} (${acc.id})`));
  }
}
listAccounts();
