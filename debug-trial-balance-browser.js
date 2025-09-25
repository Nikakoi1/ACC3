// Browser console debug script for trial balance issue
// Copy and paste this into the browser console at http://localhost:3000

console.log('=== Trial Balance Debug Script ===');

// 1. Check current organization
const currentOrgId = localStorage.getItem('currentOrganizationId');
console.log('Current organization ID:', currentOrgId);

// 2. Check if useCurrentOrganization hook is working
window.debugTrialBalance = async function() {
  console.log('\n=== Debugging Trial Balance Issue ===');
  
  if (!currentOrgId) {
    console.error('No current organization ID found!');
    return;
  }
  
  try {
    // Check if we can fetch accounts
    console.log('1. Testing accounts fetch...');
    const accountsQuery = new URLSearchParams({
      organizationId: currentOrgId
    });
    
    // Try to get accounts data by inspecting React Query cache
    if (window.__REACT_QUERY_DEVTOOLS_DATA__) {
      console.log('React Query devtools available');
    }
    
    // Look for accounts in the page
    const accountElements = document.querySelectorAll('[data-testid*="account"], .account-row, tr:has(.account-code)');
    console.log('Found account elements on page:', accountElements.length);
    
    // Check for journal entries in the page
    const journalElements = document.querySelectorAll('[data-testid*="journal"], .journal-entry-row');
    console.log('Found journal entry elements on page:', journalElements.length);
    
    // Navigate to trial balance if not already there
    if (!window.location.pathname.includes('trial-balance')) {
      console.log('Navigating to trial balance page...');
      window.history.pushState({}, '', '/trial-balance');
      setTimeout(() => {
        window.location.reload();
      }, 100);
      return;
    }
    
    // Check for trial balance specific elements
    const trialBalanceRows = document.querySelectorAll('.trial-balance-row, tbody tr');
    console.log('Found trial balance rows:', trialBalanceRows.length);
    
    // Check for the "no data" message
    const noDataMessage = document.querySelector('[data-testid="no-data"], .text-center:contains("No account balances")');
    if (noDataMessage) {
      console.log('Found no-data message:', noDataMessage.textContent);
    }
    
    // Check browser network tab for failed requests
    console.log('Check the Network tab in DevTools for any failed API requests');
    
  } catch (error) {
    console.error('Error in debug function:', error);
  }
};

// 3. Check for journal entry creation
window.debugJournalEntryCreation = function() {
  console.log('\n=== Testing Journal Entry Creation ===');
  
  // Navigate to journal entries page
  if (!window.location.pathname.includes('journal-entries')) {
    console.log('Navigating to journal entries page...');
    window.history.pushState({}, '', '/journal-entries');
    setTimeout(() => {
      window.location.reload();
    }, 100);
    return;
  }
  
  // Check if there are any journal entries shown
  const entryRows = document.querySelectorAll('.journal-entry-row, tbody tr');
  console.log('Found journal entry rows:', entryRows.length);
  
  // Look for create button
  const createButton = document.querySelector('button:contains("New Entry"), [data-testid="create-journal-entry"]');
  if (createButton) {
    console.log('Found create button, you can test creating a journal entry');
  } else {
    console.log('Create button not found');
  }
};

// 4. Check posting status
window.debugPostingStatus = function() {
  console.log('\n=== Checking Journal Entry Posting Status ===');
  
  // This will help us understand if entries are being created as draft or posted
  console.log('Look for journal entries with status indicators');
  console.log('Draft entries will not appear in trial balance');
  console.log('Only POSTED entries should appear in trial balance');
  
  const statusElements = document.querySelectorAll('.status-badge, .journal-status, [data-status]');
  console.log('Found status elements:', statusElements.length);
  
  statusElements.forEach((el, i) => {
    console.log(`Status ${i+1}:`, el.textContent || el.getAttribute('data-status'));
  });
};

console.log('\n=== Available Debug Functions ===');
console.log('- debugTrialBalance() - Check trial balance page and data');
console.log('- debugJournalEntryCreation() - Test journal entry creation flow');
console.log('- debugPostingStatus() - Check if journal entries are posted vs draft');

console.log('\n=== Initial Check ===');
console.log('Current page:', window.location.pathname);
console.log('Organization ID:', currentOrgId);

// Auto-run appropriate debug based on current page
if (window.location.pathname.includes('trial-balance')) {
  setTimeout(() => {
    window.debugTrialBalance();
  }, 1000);
} else if (window.location.pathname.includes('journal-entries')) {
  setTimeout(() => {
    window.debugJournalEntryCreation();
  }, 1000);
}