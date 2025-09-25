/**
 * Test script to verify organization filtering for trial balance
 * Run this in the browser console while on localhost:3002
 */

console.log('=== Organization Filtering Test ===');

// Function to test organization filtering
window.testOrganizationFiltering = async function() {
  console.log('\n=== Testing Organization Filtering ===');
  
  const currentOrgId = localStorage.getItem('currentOrganizationId');
  console.log('Current organization ID:', currentOrgId);
  
  if (!currentOrgId) {
    console.error('No current organization ID found in localStorage');
    return;
  }
  
  try {
    console.log('\n1. Testing accounts query...');
    // Test if accounts are properly filtered by organization
    const accountsResponse = await fetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getChartOfAccounts', organizationId: currentOrgId })
    });
    const accountsData = await accountsResponse.json();
    console.log('Accounts found:', accountsData?.data?.length || 0);
    
    if (accountsData?.data?.length > 0) {
      console.log('Sample account:', accountsData.data[0]);
      
      console.log('\n2. Testing journal entries query...');
      // Test if journal entries are properly filtered by organization
      const entriesResponse = await fetch('/api/journal-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'getJournalEntries', organizationId: currentOrgId })
      });
      const entriesData = await entriesResponse.json();
      console.log('Journal entries found:', entriesData?.data?.length || 0);
      
      if (entriesData?.data?.length > 0) {
        console.log('Sample journal entry:', entriesData.data[0]);
        
        console.log('\n3. Testing trial balance calculation...');
        // Test trial balance calculation
        const trialBalanceResponse = await fetch('/api/trial-balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            action: 'getTrialBalance', 
            organizationId: currentOrgId,
            asOfDate: new Date().toISOString()
          })
        });
        const trialBalanceData = await trialBalanceResponse.json();
        console.log('Trial balance entries:', trialBalanceData?.data?.length || 0);
        
        if (trialBalanceData?.data?.length > 0) {
          console.log('Sample trial balance entry:', trialBalanceData.data[0]);
        } else {
          console.warn('No trial balance entries found!');
          
          // Debug individual account balances
          console.log('\n4. Debugging individual account balances...');
          const testAccountId = accountsData.data[0].id;
          const balanceResponse = await fetch('/api/account-balance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              action: 'getAccountBalance', 
              accountId: testAccountId
            })
          });
          const balanceData = await balanceResponse.json();
          console.log('Individual account balance:', balanceData);
        }
      } else {
        console.warn('No journal entries found for organization:', currentOrgId);
      }
    } else {
      console.warn('No accounts found for organization:', currentOrgId);
    }
    
  } catch (error) {
    console.error('Error testing organization filtering:', error);
  }
};

// Function to test organization switching
window.testOrganizationSwitching = function() {
  console.log('\n=== Testing Organization Switching ===');
  
  // Check if there are multiple organizations available
  const orgDropdown = document.querySelector('[data-org-dropdown]');
  if (orgDropdown) {
    console.log('Organization dropdown found');
  } else {
    console.log('Looking for organization selector buttons...');
    const orgButtons = document.querySelectorAll('button[onclick*="handleOrganizationSwitch"]');
    console.log('Found', orgButtons.length, 'organization buttons');
  }
  
  // Test localStorage listener
  const originalOrgId = localStorage.getItem('currentOrganizationId');
  console.log('Original organization:', originalOrgId);
  
  // Simulate organization change
  console.log('Simulating organization change...');
  localStorage.setItem('currentOrganizationId', 'test-org-' + Date.now());
  window.dispatchEvent(new CustomEvent('organizationChanged'));
  
  setTimeout(() => {
    console.log('Restoring original organization...');
    if (originalOrgId) {
      localStorage.setItem('currentOrganizationId', originalOrgId);
    } else {
      localStorage.removeItem('currentOrganizationId');
    }
    window.dispatchEvent(new CustomEvent('organizationChanged'));
  }, 2000);
};

console.log('\n=== Test Functions Available ===');
console.log('- testOrganizationFiltering() - Test database queries for current organization');
console.log('- testOrganizationSwitching() - Test organization switching mechanism');

console.log('\n=== Auto-running organization filtering test ===');
// Auto-run the filtering test
setTimeout(() => {
  window.testOrganizationFiltering();
}, 1000);