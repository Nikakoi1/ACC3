// List all organization IDs and names using Supabase client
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


console.log('DEBUG: NEXT_PUBLIC_SUPABASE_URL =', process.env.NEXT_PUBLIC_SUPABASE_URL);
console.log('DEBUG: SUPABASE_SERVICE_ROLE_KEY =', process.env.SUPABASE_SERVICE_ROLE_KEY);
console.log('DEBUG: NEXT_PUBLIC_SUPABASE_ANON_KEY =', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: Missing Supabase URL or Key.');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function listOrganizations() {
  const { data, error } = await supabase
    .from('organizations')
    .select('id, name');
  if (error) {
    console.error('Error fetching organizations:', error);
    process.exit(1);
  }
  console.log('Organizations:');
  data.forEach(org => {
    console.log(`- ${org.name} (${org.id})`);
  });
}

listOrganizations();
