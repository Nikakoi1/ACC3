/**
 * Debug script to test organization switching functionality
 * Run this in the browser console while on localhost:3002
 */

console.log('=== Organization Switching Debug ===');

// Check localStorage
console.log('Current localStorage values:');
console.log('- currentOrganizationId:', localStorage.getItem('currentOrganizationId'));
console.log('- selectedOrganization:', localStorage.getItem('selectedOrganization'));

// Test organization switching
console.log('\n=== Testing Organization Context ===');

// Function to test organization change
window.debugOrgSwitch = function(newOrgId) {
  console.log(`Switching to organization: ${newOrgId}`);
  localStorage.setItem('currentOrganizationId', newOrgId);
  
  // Trigger a page refresh to see if components update
  window.location.reload();
};

// Function to check current React Query cache
window.debugQueryCache = function() {
  console.log('\n=== React Query Cache Debug ===');
  
  // Try to access the query client if available
  if (window.__REACT_QUERY_STATE__) {
    console.log('React Query State:', window.__REACT_QUERY_STATE__);
  } else {
    console.log('React Query state not available in window');
  }
  
  // Check for any cached queries in sessionStorage or other locations
  console.log('SessionStorage keys:', Object.keys(sessionStorage));
  console.log('LocalStorage keys:', Object.keys(localStorage));
};

// Function to test database queries directly
window.debugDatabaseQueries = async function() {
  console.log('\n=== Database Queries Debug ===');
  
  const currentOrgId = localStorage.getItem('currentOrganizationId');
  console.log('Testing queries for organization:', currentOrgId);
  
  try {
    // Test accounts query
    const accountsResponse = await fetch('/api/accounts?organization_id=' + currentOrgId);
    const accountsData = await accountsResponse.json();
    console.log('Accounts query result:', accountsData);
    
    // Test journal entries query
    const entriesResponse = await fetch('/api/journal-entries?organization_id=' + currentOrgId);
    const entriesData = await entriesResponse.json();
    console.log('Journal entries query result:', entriesData);
    
  } catch (error) {
    console.error('Error testing database queries:', error);
  }
};

console.log('\n=== Debug Functions Available ===');
console.log('- debugOrgSwitch(orgId) - Switch to a specific organization');
console.log('- debugQueryCache() - Check React Query cache state');
console.log('- debugDatabaseQueries() - Test database queries directly');

console.log('\n=== Initial State ===');
window.debugQueryCache();