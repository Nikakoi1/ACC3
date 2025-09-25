// Browser Console Debug Script for Trial Balance
// Copy and paste this into your browser console (F12) while on the trial balance page

(async function debugTrialBalance() {
    console.log('=== TRIAL BALANCE DEBUG ===');
    
    // 1. Check current organization
    const orgId = localStorage.getItem('selectedOrganization');
    console.log('1. Current Organization ID:', orgId);
    
    if (!orgId) {
        console.log('❌ NO ORGANIZATION SELECTED! This might be the issue.');
        console.log('💡 Try selecting an organization from the top navigation.');
        return;
    }
    
    // 2. Check if we're on the right page
    console.log('2. Current URL:', window.location.href);
    
    // 3. Check for draft entries warning
    const draftWarning = document.querySelector('[class*="yellow"]');
    if (draftWarning && draftWarning.textContent.includes('draft')) {
        console.log('3. ✅ FOUND DRAFT ENTRIES WARNING!');
        console.log('   This confirms all entries are in draft status.');
        console.log('   💡 Solution: Create entries with "Post immediately" checked.');
    } else {
        console.log('3. No draft entries warning visible.');
    }
    
    // 4. Check trial balance data in the page
    const noBalancesMsg = document.querySelector('td[colspan="5"]');
    if (noBalancesMsg && noBalancesMsg.textContent.includes('No account balances')) {
        console.log('4. ✅ CONFIRMED: "No account balances" message is showing.');
    }
    
    // 5. Check the date filter
    const dateInput = document.querySelector('input[type="date"]');
    if (dateInput) {
        console.log('5. Current "As of Date":', dateInput.value);
        const today = new Date().toISOString().split('T')[0];
        console.log('   Today\'s date:', today);
        if (dateInput.value > today) {
            console.log('   ⚠️ Date is in the future - might filter out entries.');
        }
    }
    
    // 6. Try to find React component data
    try {
        const reactElement = document.querySelector('[data-reactroot]') || document.querySelector('#__next');
        if (reactElement && reactElement._reactInternalFiber) {
            console.log('6. React app detected - checking for data...');
        }
    } catch (e) {
        console.log('6. Could not access React internals.');
    }
    
    console.log('\n=== NEXT STEPS ===');
    console.log('1. Go to Journal Entries page');
    console.log('2. Create a new entry');
    console.log('3. ✅ CHECK "Post immediately" checkbox');
    console.log('4. Add balanced lines (DR = CR)');
    console.log('5. Submit and return to Trial Balance');
    
    console.log('\n=== QUICK TEST ===');
    console.log('Navigate to: ' + window.location.origin + '/journal-entries');
})();