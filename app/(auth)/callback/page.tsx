/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["security-access-control", "clarity-over-complexity"]
 * @standards: ["comprehensive-error-handling"]
 * @last-updated: 2025-09-21
 */

'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, AlertCircle } from 'lucide-react';

import { supabaseClient, handleSupabaseError } from '@/lib/supabase/client';
import { Alert, AlertDescription } from '@/components/ui/alert';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Handle the auth callback from Supabase
        const { data, error: authError } = await supabaseClient.auth.getSession();

        if (authError) {
          setError(handleSupabaseError(authError));
          setIsLoading(false);
          return;
        }

        if (!data.session) {
          setError('No session found. Please try signing in again.');
          setIsLoading(false);
          return;
        }

        const user = data.session.user;

        // Create or update user profile
        const { error: profileError } = await supabaseClient
          .from('profiles')
          .upsert({
            id: user.id,
            email: user.email!,
            full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
            avatar_url: user.user_metadata?.avatar_url || null,
            updated_at: new Date().toISOString(),
          });

        if (profileError) {
          console.error('Error updating profile:', profileError);
          // Non-critical error, continue
        }

        // Check if user has any organizations
        const { data: userOrgs, error: orgsError } = await supabaseClient
          .from('user_organizations')
          .select(`
            id,
            role,
            is_primary,
            organization:organizations!inner(
              id,
              name,
              name_ka
            )
          `)
          .eq('user_id', user.id)
          .eq('is_active', true)
          .order('is_primary', { ascending: false });

        if (orgsError) {
          console.error('Error fetching organizations:', orgsError);
          // Continue to dashboard anyway, user can create org there
        }

        // Redirect based on organization status
        if (!userOrgs || userOrgs.length === 0) {
          // No organizations - redirect to onboarding
          router.push('/onboarding');
        } else {
          // Has organizations - redirect to dashboard
          router.push('/dashboard');
        }

      } catch (error) {
        console.error('Auth callback error:', error);
        setError('An unexpected error occurred during authentication.');
        setIsLoading(false);
      }
    };

    handleAuthCallback();
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-4 text-gray-600">Completing authentication...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <div className="mt-4 text-center">
            <button
              onClick={() => router.push('/login')}
              className="text-blue-600 hover:text-blue-500 font-medium"
            >
              Return to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  );
}