// BROWSER CONSOLE DIAGNOSTIC SCRIPT
// Copy and paste this into your browser console while on the Journal Entries page

(async function diagnoseJournalEntries() {
    console.log('=== JOURNAL ENTRIES DIAGNOSTIC ===');
    
    // 1. Check if we can see any data in the page
    const tables = document.querySelectorAll('table');
    console.log('1. Tables found on page:', tables.length);
    
    // 2. Check for status badges
    const statusBadges = document.querySelectorAll('[class*="bg-yellow"], [class*="bg-green"]');
    console.log('2. Status badges found:', statusBadges.length);
    statusBadges.forEach((badge, i) => {
        console.log(`   Badge ${i+1}:`, badge.textContent?.trim());
    });
    
    // 3. Check for Post buttons
    const postButtons = document.querySelectorAll('button');
    const postButtonsFound = Array.from(postButtons).filter(btn => 
        btn.textContent?.toLowerCase().includes('post')
    );
    console.log('3. Post buttons found:', postButtonsFound.length);
    postButtonsFound.forEach((btn, i) => {
        console.log(`   Post button ${i+1}:`, btn.textContent?.trim());
    });
    
    // 4. Check for the "Post All Draft Entries" button
    const postAllButton = Array.from(postButtons).find(btn => 
        btn.textContent?.includes('Post All Draft Entries')
    );
    console.log('4. "Post All Draft Entries" button:', postAllButton ? 'FOUND' : 'NOT FOUND');
    
    // 5. Check current organization
    const orgId = localStorage.getItem('selectedOrganization');
    console.log('5. Current organization ID:', orgId);
    
    // 6. Look for any React error boundaries or error messages
    const errorMessages = document.querySelectorAll('[class*="error"], [class*="red"]');
    console.log('6. Error messages found:', errorMessages.length);
    errorMessages.forEach((msg, i) => {
        if (msg.textContent?.trim()) {
            console.log(`   Error ${i+1}:`, msg.textContent.trim());
        }
    });
    
    console.log('\n=== NEXT STEPS ===');
    console.log('1. If you see Post buttons but they don\'t work:');
    console.log('   - Click F12 → Network tab → click a Post button → check for failed requests');
    console.log('2. If you don\'t see the "Post All Draft Entries" button:');
    console.log('   - The page might need to be refreshed to see the new changes');
    console.log('3. If entries show as "Posted" but still don\'t appear in trial balance:');
    console.log('   - Check the trial balance date filter');
    console.log('   - Make sure you\'re in the same organization');
})();