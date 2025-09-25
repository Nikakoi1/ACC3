# Trial Balance Debugging Guide

## Current Issue
You're seeing "No account balances found for the selected date" in the trial balance.

## Possible Causes & Solutions

### 1. **All Journal Entries are in DRAFT Status** (Most Likely)
**Symptoms:** 
- Journal entries exist but trial balance is empty
- You see a yellow warning about draft entries on trial balance page

**Solution:**
1. Go to **Journal Entries** page (`/journal-entries`)
2. Look for entries with status "Draft"
3. Either:
   - Create new entries with "Post immediately" checkbox **CHECKED**
   - Or manually post existing draft entries

### 2. **No Journal Entries Created Yet**
**Symptoms:**
- Empty journal entries page
- No draft entries warning

**Solution:**
1. Go to **Journal Entries** page
2. Click "Create Entry"
3. Fill out the form
4. **IMPORTANT:** Make sure "Post immediately" checkbox is **CHECKED**
5. Submit the entry

### 3. **Date Filter Issue**
**Symptoms:**
- Entries exist and are posted
- Still showing no balances

**Solution:**
1. On trial balance page, check the "As of Date" field
2. Make sure the date is **after** your journal entry dates
3. Try setting it to today's date

### 4. **Organization Filter Issue**
**Symptoms:**
- Mixed results, inconsistent behavior

**Solution:**
1. Check the organization selector (top of page)
2. Make sure you're viewing the correct organization
3. Create entries in the same organization you're viewing

## Quick Test Steps

1. **Create a Test Entry:**
   - Go to Journal Entries
   - Create new entry
   - ✅ Check "Post immediately"
   - Add lines (e.g., Cash DR $100, Revenue CR $100)
   - Submit

2. **Check Trial Balance:**
   - Go to Trial Balance
   - Set date to today
   - Should see your test entry

3. **Look for Draft Warning:**
   - If you see yellow warning about draft entries
   - That confirms the issue - entries aren't posted

## Need Help?
Run this in browser console on the trial balance page:
```javascript
console.log('Current organization:', window.localStorage.getItem('selectedOrganization'));
console.log('Trial balance data:', JSON.stringify(filteredBalances, null, 2));
```