/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "security-access-control"]
 * @standards: ["wcag-aa-accessibility", "comprehensive-error-handling"]
 * @last-updated: 2025-09-23
 */

'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Calendar,
  CreditCard,
  Globe,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  FileSpreadsheet
} from 'lucide-react';

import { supabaseClient, getCurrentUser, handleSupabaseError } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import AccountImport from '@/components/import/account-import';
import { importAccountsAction } from '@/lib/actions/import-accounts';
import type { ImportAccountRow } from '@/lib/types/import';
import { FigmaTemplateLink } from '@/components/ui/figma-template-link';

// =====================================
// VALIDATION SCHEMA
// =====================================

const onboardingSchema = z.object({
  // Organization Details
  organizationName: z
    .string()
    .min(1, 'Organization name is required')
    .min(2, 'Organization name must be at least 2 characters')
    .max(255, 'Organization name must be less than 255 characters'),
  organizationNameKa: z
    .string()
    .max(255, 'Georgian name must be less than 255 characters')
    .optional()
    .or(z.literal('')),
  legalName: z
    .string()
    .max(500, 'Legal name must be less than 500 characters')
    .optional()
    .or(z.literal('')),
  taxNumber: z
    .string()
    .max(50, 'Tax number must be less than 50 characters')
    .optional()
    .or(z.literal('')),
  
  // Business Info
  businessType: z.enum([
    'sole_proprietorship',
    'partnership', 
    'llc',
    'corporation',
    'nonprofit',
    'other'
  ]),
  fiscalYearStart: z.number().min(1).max(12),
  defaultCurrency: z.string(),
  
  // Contact Information
  address: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  country: z.string(),
  phone: z.string().optional().or(z.literal('')),
  email: z.string().email('Please enter a valid email address').optional().or(z.literal('')),
  website: z.string().url('Please enter a valid website URL').optional().or(z.literal('')),
  
  // Preferences
  language: z.enum(['en', 'ka']),
  timezone: z.string(),
});

type OnboardingFormData = z.infer<typeof onboardingSchema>;

// =====================================
// ONBOARDING PAGE COMPONENT
// =====================================

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [importedAccounts, setImportedAccounts] = useState<ImportAccountRow[]>([]);
  const [useDefaultChart, setUseDefaultChart] = useState(true);
  const [stepAdvanceLock, setStepAdvanceLock] = useState(false);
  const [lastStepChangeAt, setLastStepChangeAt] = useState<number>(Date.now());
  const isDev = process.env.NODE_ENV === 'development';
  // Guard to avoid duplicate submissions before isLoading propagates
  const submittingGuardRef = useRef(false);

  const totalSteps = 4; // Increased from 3 to 4

  const form = useForm<OnboardingFormData>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      organizationName: '',
      organizationNameKa: '',
      legalName: '',
      taxNumber: '',
      businessType: 'llc',
      fiscalYearStart: 1,
      defaultCurrency: 'GEL',
      address: '',
      city: '',
      country: 'Georgia',
      phone: '',
      email: '',
      website: '',
      language: 'en',
      timezone: 'Asia/Tbilisi',
    },
    mode: 'onChange',
  });

  const { register, handleSubmit, formState: { errors, isValid }, trigger, getValues } = form;

  // =====================================
  // INITIALIZATION
  // =====================================

  useEffect(() => {
    const initializeUser = async () => {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        router.push('/login');
        return;
      }
      setUser(currentUser);
      
      // Pre-fill email if available
      if (currentUser.email) {
        form.setValue('email', currentUser.email);
      }
    };

    initializeUser();
  }, [router, form]);

  // =====================================
  // STEP NAVIGATION
  // =====================================

  const nextStep = async () => {
    const fieldsToValidate = getStepFields(currentStep);
    const isStepValid = await trigger(fieldsToValidate);
    
    if (isStepValid && currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      setLastStepChangeAt(Date.now());
      setStepAdvanceLock(true);
      setTimeout(() => setStepAdvanceLock(false), 350);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setLastStepChangeAt(Date.now());
    }
  };

  const getStepFields = (step: number): (keyof OnboardingFormData)[] => {
    switch (step) {
      case 1:
        return ['organizationName', 'organizationNameKa', 'businessType'];
      case 2:
        return ['address', 'city', 'phone', 'email', 'website'];
      case 3:
        return ['fiscalYearStart', 'defaultCurrency', 'language'];
      case 4:
        return []; // Chart of accounts step has no form fields
      default:
        return [];
    }
  };

  // =====================================
  // FORM SUBMISSION
  // =====================================

  const onSubmit = async (data: OnboardingFormData) => {
    // Robust guard: prevent double-submit/races
    if (submittingGuardRef.current) return;
    submittingGuardRef.current = true;
    // Defensive: Only allow submit on Step 3. If invoked earlier, treat as Next.
    if (currentStep < 3) {
      await nextStep();
      submittingGuardRef.current = false;
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      console.log('🔥 Starting organization creation...');

      if (!user) {
        console.error('❌ User not authenticated');
        setError('User not authenticated. Please sign in again.');
        return;
      }
      console.log('✅ User authenticated:', user.id);

      // Create organization using secure function
      console.log('🔥 Calling create_organization_with_details RPC...');
      // Normalize tax number: trim whitespace; empty -> null
      const normalizedTax = (data.taxNumber?.trim() ?? '') || '';

      const { data: orgResults, error: orgError } = await supabaseClient
        .rpc('create_organization_with_details', {
          p_name: data.organizationName,
          p_name_ka: data.organizationNameKa || null,
          p_legal_name: data.legalName || null,
          p_tax_number: normalizedTax !== '' ? normalizedTax : null,
          p_business_type: data.businessType,
          p_fiscal_year_start: data.fiscalYearStart,
          p_default_currency: data.defaultCurrency,
          p_timezone: data.timezone,
          p_language_preference: data.language,
          p_contact_info: {
            address: data.address,
            city: data.city,
            country: data.country,
            phone: data.phone,
            email: data.email,
            website: data.website,
          },
          p_admin_user_id: user.id,
        });

      console.log('🔥 RPC response:', { orgResults, orgError });

      if (orgError || !orgResults || orgResults.length === 0) {
        console.error('❌ Organization creation failed:', orgError);
        setError(handleSupabaseError(orgError) || 'Failed to create organization');
        return;
      }

      const orgResult = orgResults[0] as { organization_id: string; success: boolean; message: string };
      console.log('🔥 Organization result:', orgResult);
      
      if (!orgResult.success) {
        console.error('❌ Organization creation not successful:', orgResult.message);
        // If duplicate tax number, set field-level error and return to Step 1
        const msg = orgResult.message || 'Failed to create organization';
        if (msg.toLowerCase().includes('tax number') && msg.toLowerCase().includes('exists')) {
          form.setError('taxNumber', { type: 'manual', message: msg });
          setCurrentStep(1);
        }
        setError(msg);
        return;
      }

      const organizationData = { id: orgResult.organization_id };
      console.log('✅ Organization created successfully:', organizationData.id);
      setOrganizationId(organizationData.id);

      // Store org id locally for dashboard fallback and ensure membership explicitly
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('lastOrgId', organizationData.id);
        }
        await supabaseClient.rpc('ensure_user_membership_admin', {
          p_organization_id: organizationData.id,
          p_user_id: user.id,
        });
      } catch (e) {
        console.warn('ensure_user_membership_admin fallback call failed (non-fatal):', e);
      }

      // Move to chart of accounts step
      setCurrentStep(4);

    } catch (error) {
      console.error('❌ Onboarding error:', error);
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
      submittingGuardRef.current = false;
    }
  };

  // =====================================
  // CHART OF ACCOUNTS HANDLING
  // =====================================

  const handleAccountImport = async (accounts: any[]) => {
    if (!organizationId) {
      setError('Organization not created yet');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const result = await importAccountsAction(organizationId, accounts);

      if (!result.success) {
        setError(result.message);
        return;
      }

      setImportedAccounts(accounts);
      await completeOnboarding();

    } catch (error) {
      console.error('Account import error:', error);
      setError('Failed to import chart of accounts');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseDefaultChart = async () => {
    console.log('🔥 handleUseDefaultChart called');
    console.log('🔥 organizationId:', organizationId);
    
    if (!organizationId) {
      console.error('❌ No organization ID available');
      setError('Organization not created yet');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      console.log('🔥 Starting default chart creation...');

      // Create default chart of accounts
      console.log('🔥 Calling create_default_chart_of_accounts_with_currency');
      const { error: chartError } = await supabaseClient
        .rpc('create_default_chart_of_accounts_with_currency', {
          organization_id: organizationId
        });

      if (chartError) {
        console.error('❌ Chart creation error:', chartError);
        setError('Failed to create default chart of accounts: ' + chartError.message);
        return;
      }

      console.log('✅ Default chart created successfully');
      await completeOnboarding();

    } catch (error) {
      console.error('❌ Default chart creation error:', error);
      setError('Failed to create default chart of accounts');
    } finally {
      setIsLoading(false);
    }
  };

  const completeOnboarding = async () => {
    if (!organizationId) return;

    try {
      // Create default financial reports
      try {
        await supabaseClient
          .rpc('create_standard_financial_reports', {
            organization_id: organizationId
          });
      } catch (error) {
        console.error('Reports creation failed:', error);
      }

      // Create default translations
      try {
        await supabaseClient
          .rpc('create_default_translations', {
            organization_id: organizationId
          });
      } catch (error) {
        console.error('Translations creation failed:', error);
      }

      // Redirect to dashboard
      router.push('/dashboard');
    } catch (error) {
      console.error('Onboarding completion error:', error);
      setError('Organization created but some setup steps failed. You can complete them later.');
      // Still redirect to dashboard even if optional steps fail
      setTimeout(() => router.push('/dashboard'), 2000);
    }
  };

  // =====================================
  // STEP COMPONENTS
  // =====================================

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <Building2 className="mx-auto h-12 w-12 text-blue-600" />
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          Organization Details
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Tell us about your organization
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="organizationName">Organization Name *</Label>
          <Input
            {...register('organizationName')}
            id="organizationName"
            placeholder="Enter organization name"
            className={errors.organizationName ? 'border-red-500' : ''}
          />
          {errors.organizationName && (
            <p className="mt-1 text-sm text-red-600">{errors.organizationName.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="organizationNameKa">Organization Name (Georgian)</Label>
          <Input
            {...register('organizationNameKa')}
            id="organizationNameKa"
            placeholder="ორგანიზაციის სახელი"
          />
        </div>

        <div>
          <Label htmlFor="businessType">Business Type *</Label>
          <select
            {...register('businessType')}
            id="businessType"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="sole_proprietorship">Sole Proprietorship</option>
            <option value="partnership">Partnership</option>
            <option value="llc">Limited Liability Company (LLC)</option>
            <option value="corporation">Corporation</option>
            <option value="nonprofit">Non-Profit Organization</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <Label htmlFor="legalName">Legal Name (if different)</Label>
          <Input
            {...register('legalName')}
            id="legalName"
            placeholder="Legal registered name"
          />
        </div>

        <div>
          <Label htmlFor="taxNumber">Tax ID Number</Label>
          <Input
            {...register('taxNumber')}
            id="taxNumber"
            placeholder="Tax identification number (leave blank if not applicable)"
            className={errors.taxNumber ? 'border-red-500' : ''}
            onBlur={async (e) => {
              const value = (e.target.value ?? '').trim();
              if (!value) {
                // Clear any previous error if field is empty
                form.clearErrors('taxNumber');
                return;
              }
              try {
                const { data: available, error: availError } = await supabaseClient
                  .rpc('is_tax_number_available', { p_tax_number: value });
                if (availError) {
                  // Gracefully handle missing function/schema cache refresh
                  const msg = (availError as any)?.message || '';
                  const code = (availError as any)?.code || '';
                  const isMissingFn = code === 'PGRST202' || msg.includes('schema cache') || msg.includes('Could not find the function');
                  if (isMissingFn) {
                    // Function not deployed yet or schema cache stale; skip client check
                    // Server-side will still validate on submit.
                    if (process.env.NODE_ENV === 'development') {
                      console.info('is_tax_number_available not available yet; skipping client check.');
                    }
                    return;
                  }
                  console.warn('Tax number availability check failed:', availError);
                  return;
                }
                if (available === false) {
                  form.setError('taxNumber', {
                    type: 'manual',
                    message: 'Tax number already exists. Please use a different tax number or leave it empty.'
                  });
                } else {
                  form.clearErrors('taxNumber');
                }
              } catch (err) {
                console.warn('Tax number availability exception:', err);
              }
            }}
          />
          {errors.taxNumber && (
            <p className="mt-1 text-sm text-red-600">{errors.taxNumber.message}</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <MapPin className="mx-auto h-12 w-12 text-blue-600" />
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          Contact Information
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Where can we reach you?
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="address">Address</Label>
          <Input
            {...register('address')}
            id="address"
            placeholder="Street address"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="city">City</Label>
            <Input
              {...register('city')}
              id="city"
              placeholder="City"
            />
          </div>
          <div>
            <Label htmlFor="country">Country</Label>
            <Input
              {...register('country')}
              id="country"
              defaultValue="Georgia"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="phone">Phone Number</Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Phone className="h-5 w-5 text-gray-400" />
            </div>
            <Input
              {...register('phone')}
              id="phone"
              placeholder="+995 XXX XXX XXX"
              className="pl-10"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="email">Email Address</Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-gray-400" />
            </div>
            <Input
              {...register('email')}
              id="email"
              type="email"
              placeholder="contact@organization.com"
              className="pl-10"
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="website">Website</Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Globe className="h-5 w-5 text-gray-400" />
            </div>
            <Input
              {...register('website')}
              id="website"
              type="url"
              placeholder="https://www.organization.com"
              className="pl-10"
            />
          </div>
          {errors.website && (
            <p className="mt-1 text-sm text-red-600">{errors.website.message}</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <FileSpreadsheet className="mx-auto h-12 w-12 text-blue-600" />
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          Chart of Accounts
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Set up your chart of accounts to track financial transactions
        </p>
      </div>

      {/* Dev-only info (no actions). Shows empty when org ID is missing. */}
      {isDev && (
        <div className="mb-2 p-2 bg-yellow-50 rounded text-xs text-left text-yellow-900 border border-yellow-200">
          <strong>Dev Info:</strong> Organization ID: {organizationId ?? ''}
        </div>
      )}

      {!useDefaultChart ? (
        <AccountImport
          onImportComplete={handleAccountImport}
          onCancel={() => setUseDefaultChart(true)}
        />
      ) : (
        <div className="space-y-6">
          <div className="bg-gray-50 rounded-lg p-6 text-center">
            <h4 className="font-medium text-gray-900 mb-2">
              Choose Your Setup Method
            </h4>
            <p className="text-sm text-gray-600 mb-4">
              You can either use our standard chart of accounts or import your own from Excel/CSV
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
                <CheckCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <h5 className="font-medium text-gray-900 mb-2">Use Default Chart</h5>
                <p className="text-sm text-gray-600 mb-4">
                  Start with our standard chart of accounts. You can customize it later.
                </p>
                <Button 
                  type="button"
                  onClick={handleUseDefaultChart}
                  disabled={isLoading || !organizationId}
                  className="w-full"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Use Default Chart'
                  )}
                </Button>
                {!organizationId && (
                  <p className="mt-2 text-xs text-gray-500" role="note">
                    Create the organization first to enable this action.
                  </p>
                )}
              </div>

              <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
                <FileSpreadsheet className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <h5 className="font-medium text-gray-900 mb-2">Import from File</h5>
                <p className="text-sm text-gray-600 mb-4">
                  Upload your existing chart of accounts from Excel or CSV.
                </p>
                <Button 
                  type="button"
                  variant="outline"
                  onClick={() => setUseDefaultChart(false)}
                  disabled={isLoading}
                  className="w-full"
                >
                  Import from Excel/CSV
                </Button>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <AlertCircle className="h-5 w-5 text-blue-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">
                  Don't worry about getting it perfect
                </h3>
                <div className="mt-2 text-sm text-blue-700">
                  <p>
                    You can always add, edit, or remove accounts later from the dashboard. 
                    The important thing is to get started with your basic account structure.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <Calendar className="mx-auto h-12 w-12 text-blue-600" />
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          Accounting Preferences
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Set up your accounting settings
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="fiscalYearStart">Fiscal Year Start Month</Label>
          <select
            {...register('fiscalYearStart', { valueAsNumber: true })}
            id="fiscalYearStart"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {Array.from({ length: 12 }, (_, i) => {
              const month = i + 1;
              const monthName = new Date(2000, i).toLocaleString('en', { month: 'long' });
              return (
                <option key={month} value={month}>
                  {monthName} ({month})
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <Label htmlFor="defaultCurrency">Default Currency</Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <CreditCard className="h-5 w-5 text-gray-400" />
            </div>
            <select
              {...register('defaultCurrency')}
              id="defaultCurrency"
              className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="GEL">Georgian Lari (GEL)</option>
              <option value="USD">US Dollar (USD)</option>
              <option value="EUR">Euro (EUR)</option>
              <option value="GBP">British Pound (GBP)</option>
            </select>
          </div>
        </div>

        <div>
          <Label htmlFor="language">Preferred Language</Label>
          <select
            {...register('language')}
            id="language"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="en">English</option>
            <option value="ka">Georgian (ქართული)</option>
          </select>
        </div>

        <div>
          <Label htmlFor="timezone">Timezone</Label>
          <select
            {...register('timezone')}
            id="timezone"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="Asia/Tbilisi">Tbilisi (GMT+4)</option>
            <option value="UTC">UTC (GMT+0)</option>
            <option value="Europe/London">London (GMT+0/+1)</option>
            <option value="America/New_York">New York (GMT-5/-4)</option>
          </select>
        </div>
      </div>
    </div>
  );

  // =====================================
  // RENDER
  // =====================================

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-sm font-medium text-gray-600">
            <span>Step {currentStep} of {totalSteps}</span>
            <span>{Math.round((currentStep / totalSteps) * 100)}%</span>
          </div>
          <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter') {
              // Prevent premature submit on steps 1–2; allow default on step 3
              if (stepAdvanceLock) {
                e.preventDefault();
                return;
              }
              if (currentStep < 3) {
                e.preventDefault();
                await nextStep();
              } else if (currentStep >= 4) {
                // Prevent submit on Step 4 (Chart of Accounts)
                e.preventDefault();
              }
            }
          }}
        >
          <div className="bg-white shadow rounded-lg p-6">
            {currentStep === 1 && renderStep1()}
            {currentStep === 2 && renderStep2()}
            {currentStep === 3 && renderStep3()}
            {currentStep === 4 && renderStep4()}
          </div>

          {/* Navigation */}
          <div className="mt-6 flex justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={prevStep}
              disabled={(currentStep === 1 && !organizationId) || isLoading}
              className="flex items-center"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>

            {currentStep === 3 ? (
              <Button
                type="submit"
                disabled={isLoading || !isValid || Date.now() - lastStepChangeAt < 300}
                className="flex items-center"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating Organization...
                  </>
                ) : (
                  <>
                    Create Organization
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
            ) : currentStep < 3 ? (
              <Button
                type="button"
                onClick={nextStep}
                disabled={isLoading}
                className="flex items-center"
              >
                Next
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : null}
          </div>
        </form>
      </div>
      
      {/* Figma Design Template - Development Only */}
      <FigmaTemplateLink
        module="onboarding"
        functionName="organization-setup"
        position="top-left"
        showStatus={true}
      />
    </div>
  );
}