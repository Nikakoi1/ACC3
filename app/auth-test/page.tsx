/**
 * Simple authentication test page
 */

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabaseClient } from '@/lib/supabase/client';

export default function AuthTestPage() {
  const [email, setEmail] = useState('nika.koiava@gmail.com');
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const testLogin = async () => {
    setLoading(true);
    setResult(null);
    
    try {
      console.log('Testing login with:', email);
      
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      });
      
      console.log('Login result:', { data, error });
      setResult({ 
        success: !error, 
        data, 
        error: error?.message,
        timestamp: new Date().toISOString()
      });
      
    } catch (err) {
      console.error('Login exception:', err);
      setResult({ 
        success: false, 
        error: String(err),
        timestamp: new Date().toISOString()
      });
    } finally {
      setLoading(false);
    }
  };

  const testSession = async () => {
    try {
      const { data: session, error } = await supabaseClient.auth.getSession();
      console.log('Current session:', { session, error });
      setResult({ 
        type: 'session',
        session, 
        error: error?.message,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('Session check error:', err);
      setResult({ 
        type: 'session',
        error: String(err),
        timestamp: new Date().toISOString()
      });
    }
  };

  const testUser = async () => {
    try {
      const { data: user, error } = await supabaseClient.auth.getUser();
      console.log('Current user:', { user, error });
      setResult({ 
        type: 'user',
        user, 
        error: error?.message,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('User check error:', err);
      setResult({ 
        type: 'user',
        error: String(err),
        timestamp: new Date().toISOString()
      });
    }
  };

  const testSignOut = async () => {
    try {
      const { error } = await supabaseClient.auth.signOut();
      console.log('Sign out result:', { error });
      setResult({ 
        type: 'signout',
        success: !error,
        error: error?.message,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">
          Authentication Test Page
        </h1>
        
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Test Login</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>
            
            <div className="flex space-x-2">
              <Button 
                onClick={testLogin} 
                disabled={loading || !email || !password}
              >
                {loading ? 'Testing...' : 'Test Login'}
              </Button>
              
              <Button variant="outline" onClick={testSession}>
                Check Session
              </Button>
              
              <Button variant="outline" onClick={testUser}>
                Check User
              </Button>
              
              <Button variant="outline" onClick={testSignOut}>
                Sign Out
              </Button>
            </div>
          </div>
        </div>
        
        {result && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Test Result</h2>
            <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}
        
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">
            Instructions
          </h3>
          <ol className="list-decimal list-inside text-blue-800 space-y-1">
            <li>Enter the password for nika.koiava@gmail.com</li>
            <li>Click "Test Login" to test authentication</li>
            <li>Check browser console for detailed logs</li>
            <li>Use other buttons to test session state</li>
          </ol>
        </div>
      </div>
    </div>
  );
}