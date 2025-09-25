/**
 * Test journal entries API directly
 */
console.log('Testing Journal Entries API...');

// Test fetch to API endpoint
fetch('/api/journal-entries?organization_id=YOUR_ORG_ID')
  .then(response => {
    console.log('Status:', response.status);
    return response.json();
  })
  .then(data => {
    console.log('Response data:', data);
    console.log('Entries count:', data.length || 0);
  })
  .catch(error => {
    console.error('API Error:', error);
  });

// Test authentication
fetch('/api/auth/user')
  .then(response => response.json())
  .then(user => {
    console.log('Current user:', user);
  })
  .catch(error => {
    console.error('Auth Error:', error);
  });