// Delete all organizations and all related data using Supabase client
/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: backend
 * @principles: [data-reliability, clarity-over-complexity, security-access-control]
 * @standards: [comprehensive-error-handling]
 * @last-updated: 2025-09-24
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: Missing Supabase URL or Key.');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function deleteAllOrganizations() {
  // Get all organization IDs
  const { data: orgs, error: orgsError } = await supabase
    .from('organizations')
    .select('id');
  if (orgsError) {
    console.error('Error fetching organizations:', orgsError);
    process.exit(1);
  }
  if (!orgs || orgs.length === 0) {
    console.log('No organizations found.');
    return;
  }
  for (const org of orgs) {
    const orgId = org.id;
    console.log(`Deleting data for organization: ${orgId}`);
    // Delete in dependency order (child to parent)
    await supabase.from('journal_entry_lines').delete().eq('organization_id', orgId);
    await supabase.from('journal_entries').delete().eq('organization_id', orgId);
    await supabase.from('accounts').delete().eq('organization_id', orgId);
    await supabase.from('employees').delete().eq('organization_id', orgId);
    await supabase.from('salary_records').delete().eq('organization_id', orgId);
    await supabase.from('assets').delete().eq('organization_id', orgId);
    await supabase.from('depreciation_schedules').delete().eq('organization_id', orgId);
    await supabase.from('translations').delete().eq('organization_id', orgId);
    await supabase.from('currencies').delete().eq('organization_id', orgId);
    await supabase.from('user_organizations').delete().eq('organization_id', orgId);
    await supabase.from('reporting_periods').delete().eq('organization_id', orgId);
    await supabase.from('ai_contexts').delete().eq('organization_id', orgId);
    await supabase.from('figma_templates').delete().eq('organization_id', orgId);
    // Finally, delete the organization itself
    await supabase.from('organizations').delete().eq('id', orgId);
    console.log(`Deleted organization: ${orgId}`);
  }
  console.log('All organizations and related data deleted.');
}

deleteAllOrganizations();
