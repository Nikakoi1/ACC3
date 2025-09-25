// Simple test to check if user can be authenticated
// Run this in browser console to debug auth issues

async function testAuth() {
  console.log('Testing authentication...');
  
  // Test 1: Check current session
  const { data: session, error: sessionError } = await window.supabase.auth.getSession();
  console.log('Session:', session, 'Error:', sessionError);
  
  // Test 2: Check current user
  const { data: user, error: userError } = await window.supabase.auth.getUser();
  console.log('User:', user, 'Error:', userError);
  
  // Test 3: Test with dummy credentials (use your actual credentials)
  try {
    const { data: signInData, error: signInError } = await window.supabase.auth.signInWithPassword({
      email: 'your-email@example.com', // Replace with your email
      password: 'your-password' // Replace with your password
    });
    console.log('Sign in:', signInData, 'Error:', signInError);
  } catch (e) {
    console.log('Sign in exception:', e);
  }
}

// Make supabase available globally for testing
if (typeof window !== 'undefined') {
  window.testAuth = testAuth;
  console.log('Run testAuth() in browser console to debug authentication');
}