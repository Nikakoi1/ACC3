/**
 * Setup authenticated user with organization access
 */
const { createClient } = require('@supabase/supabase-js');

// Use service role key for admin operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://nqzrxmxjjfdkvzpqgdvp.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
  console.log('❌ SUPABASE_SERVICE_ROLE_KEY not found in environment');
  console.log('📝 Please set the service role key to create user organizations');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function setupUserOrganization() {
  console.log('🔧 Setting up user organization access...\n');

  try {
    // Look for user by email
    const { data: users, error: getUserError } = await supabase.auth.admin.listUsers();
    
    if (getUserError) {
      console.log('❌ Error listing users:', getUserError.message);
      return;
    }
    
    const targetUser = users.users.find(u => u.email === 'nika.koiava@gmail.com');
    
    if (!targetUser) {
      console.log('❌ User nika.koiava@gmail.com not found');
      console.log('📝 User needs to sign up first');
      return;
    }
    
    console.log('✅ Found user:', targetUser.email);
    console.log('📧 User ID:', targetUser.id);
    
    // Look for existing organization or create one
    const { data: existingOrg, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('name', 'Nika Test Organization')
      .single();
    
    let organizationId;
    
    if (orgError && orgError.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.log('❌ Error checking organization:', orgError.message);
      return;
    }
    
    if (existingOrg) {
      organizationId = existingOrg.id;
      console.log('✅ Found existing organization:', existingOrg.name);
    } else {
      // Create organization
      const { data: newOrg, error: createOrgError } = await supabase
        .from('organizations')
        .insert({
          name: 'Nika Test Organization',
          business_id: 'NIKA-001',
          business_type: 'LLC',
          address: '123 Test Street',
          city: 'Tbilisi',
          country: 'Georgia',
          created_by: targetUser.id
        })
        .select()
        .single();
      
      if (createOrgError) {
        console.log('❌ Error creating organization:', createOrgError.message);
        return;
      }
      
      organizationId = newOrg.id;
      console.log('✅ Created new organization:', newOrg.name, '(' + newOrg.id + ')');
    }
    
    // Check if user is already linked to organization
    const { data: existingLink, error: linkCheckError } = await supabase
      .from('user_organizations')
      .select('*')
      .eq('user_id', targetUser.id)
      .eq('organization_id', organizationId)
      .single();
    
    if (linkCheckError && linkCheckError.code !== 'PGRST116') {
      console.log('❌ Error checking user organization link:', linkCheckError.message);
      return;
    }
    
    if (existingLink) {
      console.log('✅ User already linked to organization with role:', existingLink.role);
    } else {
      // Link user to organization
      const { data: newLink, error: linkError } = await supabase
        .from('user_organizations')
        .insert({
          user_id: targetUser.id,
          organization_id: organizationId,
          role: 'admin'
        })
        .select()
        .single();
      
      if (linkError) {
        console.log('❌ Error linking user to organization:', linkError.message);
        return;
      }
      
      console.log('✅ Linked user to organization with admin role');
    }
    
    // Create basic chart of accounts for this organization
    console.log('\n📊 Setting up basic chart of accounts...');
    
    const basicAccounts = [
      { code: '1001', name: 'Cash on hand', name_ka: 'ნაღდი ფული', account_type: 'asset', parent_id: null },
      { code: '1002', name: 'Cash in bank', name_ka: 'ბანკში ნაღდი', account_type: 'asset', parent_id: null },
      { code: '4001', name: 'Service Revenue', name_ka: 'სერვისის შემოსავალი', account_type: 'revenue', parent_id: null },
      { code: '5001', name: 'Office Expenses', name_ka: 'ოფისის ხარჯები', account_type: 'expense', parent_id: null }
    ];
    
    for (const account of basicAccounts) {
      const { data: existingAccount } = await supabase
        .from('accounts')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('code', account.code)
        .single();
      
      if (!existingAccount) {
        const { error: accountError } = await supabase
          .from('accounts')
          .insert({
            ...account,
            organization_id: organizationId,
            balance_sheet_category: account.account_type === 'asset' ? 'current_assets' : null,
            income_statement_category: account.account_type === 'revenue' ? 'operating_revenue' : 
                                     account.account_type === 'expense' ? 'operating_expenses' : null,
            normal_balance: ['asset', 'expense'].includes(account.account_type) ? 'debit' : 'credit',
            is_active: true,
            created_by: targetUser.id
          });
        
        if (accountError) {
          console.log(`❌ Error creating account ${account.code}:`, accountError.message);
        } else {
          console.log(`✅ Created account: ${account.code} - ${account.name}`);
        }
      } else {
        console.log(`✅ Account already exists: ${account.code} - ${account.name}`);
      }
    }
    
    console.log('\n🎉 Setup complete! User nika.koiava@gmail.com should now be able to:');
    console.log('   • Access organization:', organizationId);
    console.log('   • Create journal entries');
    console.log('   • View existing entries');
    console.log('\n📝 Please refresh the browser and try creating a journal entry again.');
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

setupUserOrganization();