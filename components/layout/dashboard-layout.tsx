/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["wcag-aa-accessibility", "component-documentation"]
 * @last-updated: 2025-09-21
 */

'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  Building2,
  Users,
  Settings,
  HelpCircle,
  Menu,
  X,
  ChevronDown,
  LogOut,
  User,
  Palette,
  Globe,
  Bell,
  Search
} from 'lucide-react';

import { supabaseClient, getCurrentUser, handleSupabaseError } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// =====================================
// TYPES
// =====================================

interface Organization {
  id: string;
  name: string;
  name_ka?: string;
  business_type: string;
  default_currency: string;
  language_preference: 'en' | 'ka';
}

interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
}

interface DashboardLayoutProps {
  children: React.ReactNode;
}

// =====================================
// SIDEBAR NAVIGATION ITEMS
// =====================================

const navigationItems = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: '/dashboard',
    icon: '📊',
    category: 'main'
  },
  // Bookkeeping Section
  {
    id: 'accounts',
    label: 'Chart of Accounts',
    href: '/bookkeeping/accounts',
    icon: '📋',
    category: 'bookkeeping'
  },
  {
    id: 'journal-entries',
    label: 'Journal Entries',
    href: '/bookkeeping/journal-entries',
    icon: '📝',
    category: 'bookkeeping'
  },
  {
    id: 'trial-balance',
    label: 'Trial Balance',
    href: '/bookkeeping/trial-balance',
    icon: '⚖️',
    category: 'bookkeeping'
  },
  // Operations Section
  {
    id: 'salaries',
    label: 'Salary Management',
    href: '/operations/salaries',
    icon: '💰',
    category: 'operations'
  },
  {
    id: 'depreciation',
    label: 'Asset Depreciation',
    href: '/operations/depreciation',
    icon: '📉',
    category: 'operations'
  },
  // Reporting Section
  {
    id: 'balance-sheet',
    label: 'Balance Sheet',
    href: '/reporting/balance-sheet',
    icon: '📊',
    category: 'reporting'
  },
  {
    id: 'income-statement',
    label: 'Income Statement',
    href: '/reporting/income-statement',
    icon: '📈',
    category: 'reporting'
  },
  {
    id: 'financial-reports',
    label: 'Financial Reports',
    href: '/reporting/financial-reports',
    icon: '📄',
    category: 'reporting'
  },
  {
    id: 'policies',
    label: 'Accounting Policies',
    href: '/reporting/policies',
    icon: '📋',
    category: 'reporting'
  },
  // Settings Section
  {
    id: 'users',
    label: 'User Management',
    href: '/users',
    icon: '👥',
    category: 'settings'
  },
  {
    id: 'periods',
    label: 'Reporting Periods',
    href: '/periods',
    icon: '📅',
    category: 'settings'
  },
  {
    id: 'currencies',
    label: 'Currency Settings',
    href: '/currencies',
    icon: '💱',
    category: 'settings'
  },
];

const categoryLabels = {
  main: 'Main',
  bookkeeping: 'Bookkeeping',
  operations: 'Operations', 
  reporting: 'Reporting',
  settings: 'Settings'
};

// =====================================
// MAIN LAYOUT COMPONENT
// =====================================

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  // Guard against double initialization in React Strict Mode (dev)
  const initOnceRef = useRef(false);

  // =====================================
  // INITIALIZATION
  // =====================================

  useEffect(() => {
    const initializeDashboard = async () => {
      try {
        console.log('🔥 Dashboard initialization starting...');
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          console.log('❌ No current user - redirecting to login');
          router.push('/login');
          return;
        }

        console.log('✅ Current user:', currentUser.id);
        setUser({
          id: currentUser.id,
          email: currentUser.email || '',
          full_name: currentUser.user_metadata?.full_name,
          avatar_url: currentUser.user_metadata?.avatar_url,
        });

        // Fetch user's organizations with proper error handling
        console.log('🔥 Fetching user organizations...');
        const { data: userOrgs, error: userOrgsError } = await supabaseClient
          .from('user_organizations')
          .select('organization_id, role, is_primary')
          .eq('user_id', currentUser.id)
          .eq('is_active', true);

        if (userOrgsError || !userOrgs) {
          console.error('❌ Error fetching user organizations:', userOrgsError);
          router.push('/onboarding');
          return;
        }

        console.log('✅ User organizations found:', userOrgs.length);

        // Use a local copy we can update after fallback
        let localUserOrgs = userOrgs;

        if (localUserOrgs.length === 0) {
          // Fallback: if onboarding just created an org but membership isn't visible yet,
          // try to ensure membership using lastOrgId and refetch once.
          try {
            const lastOrgId = typeof window !== 'undefined' ? window.localStorage.getItem('lastOrgId') : null;
            if (lastOrgId) {
              console.log('⚠️  No orgs visible. Attempting ensure_user_membership_admin fallback for', lastOrgId);
              const { data: ensureData, error: ensureError } = await supabaseClient.rpc('ensure_user_membership_admin', {
                p_organization_id: lastOrgId,
                p_user_id: currentUser.id,
              });
              if (ensureError) {
                console.warn('Fallback ensure_user_membership_admin error:', ensureError);
              } else {
                console.log('✅ ensure_user_membership_admin executed');
              }
              // Backoff retries to allow commit + RLS visibility
              const delays = [250, 700, 1500];
              for (const d of delays) {
                await new Promise((r) => setTimeout(r, d));
                console.log(`⏳ Re-fetching memberships after ${d}ms...`);
                const { data: reUserOrgs, error: reErr } = await supabaseClient
                  .from('user_organizations')
                  .select('organization_id, role, is_primary')
                  .eq('user_id', currentUser.id)
                  .eq('is_active', true);
                if (reErr) {
                  console.warn('Fallback re-fetch user organizations error:', reErr);
                  continue;
                }
                if (reUserOrgs && reUserOrgs.length > 0) {
                  console.log('✅ Membership ensured via fallback. Proceeding.');
                  localUserOrgs = reUserOrgs as any;
                  break;
                }
              }
            }
          } catch (e) {
            console.warn('Fallback ensure_user_membership_admin failed:', e);
          }

          if (localUserOrgs.length === 0) {
            // Final fallback: call SECURITY DEFINER RPC to fetch memberships for auth.uid()
            console.log('⚠️  No orgs after retries. Trying SEC DEFINER get_active_user_memberships RPC...');
            const { data: rpcUserOrgs, error: rpcErr } = await supabaseClient
              .rpc('get_active_user_memberships');
            if (!rpcErr && rpcUserOrgs && rpcUserOrgs.length > 0) {
              console.log('✅ Memberships found via RPC fallback. Proceeding.');
              localUserOrgs = rpcUserOrgs as any;
            }

            if (localUserOrgs.length === 0) {
              console.log('❌ No organizations - redirecting to onboarding');
              router.push('/onboarding');
              return;
            }
          }
        }

        // Fetch organization details
        console.log('🔥 Fetching organization details...');
  const orgIds = (localUserOrgs as unknown as any[]).map((uo: any) => uo.organization_id);
        let organizationsResult: any[] = [];
        {
          const { data: orgs, error: orgsError } = await supabaseClient
            .from('organizations')
            .select('id, name, name_ka, business_type, default_currency, language_preference')
            .in('id', orgIds);
          if (orgsError) {
            console.error('❌ Error fetching organizations:', orgsError);
          }
          organizationsResult = orgs || [];
        }

        if (organizationsResult.length === 0) {
          // Final fallback to SECURITY DEFINER RPC to fetch orgs for current user
          try {
            const { data: rpcOrgs, error: rpcOrgsError } = await supabaseClient
              .rpc('get_organizations_for_user', {});
            if (rpcOrgsError) {
              console.error('❌ Organizations RPC fallback error:', {
                code: (rpcOrgsError as any)?.code,
                message: (rpcOrgsError as any)?.message,
                details: (rpcOrgsError as any)?.details,
                hint: (rpcOrgsError as any)?.hint,
              });
            } else if (rpcOrgs && rpcOrgs.length > 0) {
              console.log('✅ Organizations found via RPC fallback:', rpcOrgs.length);
              organizationsResult = rpcOrgs as any[];
            }
          } catch (e) {
            console.warn('Organizations RPC fallback failed:', e);
          }
        }

        console.log('✅ Organizations found:', organizationsResult.length);

        if (organizationsResult.length === 0) {
          console.log('❌ No organization details - redirecting to onboarding');
          router.push('/onboarding');
          return;
        }

        setOrganizations(organizationsResult as unknown as Organization[]);

        // Set current organization (primary or first)
  const typedUserOrgs = localUserOrgs as unknown as any[];
        const primaryUserOrg = typedUserOrgs.find((uo: any) => uo.is_primary);
        const primaryOrgId = primaryUserOrg?.organization_id || typedUserOrgs[0]?.organization_id;
  const typedOrganizations = organizationsResult as unknown as any[];
        const currentOrg = typedOrganizations.find((org: any) => org.id === primaryOrgId);
        
        if (currentOrg) {
          console.log('✅ Setting current organization:', currentOrg.name);
          setCurrentOrganization(currentOrg as unknown as Organization);
        } else {
          console.log('❌ Could not find current organization');
        }

      } catch (error) {
        console.error('❌ Dashboard initialization error:', error);
        router.push('/login');
      } finally {
        console.log('🔥 Dashboard initialization complete');
        setIsLoading(false);
      }
    };

    if (initOnceRef.current) {
      // Avoid double init in Strict Mode/dev
      return;
    }
    initOnceRef.current = true;
    initializeDashboard();
  }, [router]);

  // =====================================
  // HANDLERS
  // =====================================

  const handleSignOut = async () => {
    try {
      await supabaseClient.auth.signOut();
      router.push('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const handleOrganizationSwitch = async (org: Organization) => {
    setCurrentOrganization(org);
    setIsOrgDropdownOpen(false);
    
    // Update localStorage to trigger useCurrentOrganization hook
    localStorage.setItem('currentOrganizationId', org.id);
    
    // Dispatch custom event to trigger hook updates immediately
    window.dispatchEvent(new CustomEvent('organizationChanged'));
    
    // Update primary organization
    try {
      await supabaseClient
        .from('user_organizations')
        .update({ is_primary: false })
        .eq('user_id', user?.id);

      await supabaseClient
        .from('user_organizations')
        .update({ is_primary: true })
        .eq('user_id', user?.id)
        .eq('organization_id', org.id);
    } catch (error) {
      console.error('Error updating primary organization:', error);
    }
  };

  // Filter navigation items based on search
  const filteredNavItems = navigationItems.filter(item =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group items by category
  const groupedNavItems = filteredNavItems.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category]!.push(item);
    return acc;
  }, {} as Record<string, typeof navigationItems>);

  // =====================================
  // LOADING STATE
  // =====================================

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user || !currentOrganization) {
    return null;
  }

  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation Bar */}
      <nav className="bg-white shadow-sm border-b border-gray-200 fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            {/* Left side */}
            <div className="flex items-center">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
              >
                {isSidebarOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>

              {/* Organization Selector */}
              <div className="relative ml-4">
                <button
                  onClick={() => setIsOrgDropdownOpen(!isOrgDropdownOpen)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <Building2 className="h-5 w-5" />
                  <span className="max-w-32 truncate">{currentOrganization.name}</span>
                  <ChevronDown className="h-4 w-4" />
                </button>

                {isOrgDropdownOpen && (
                  <div className="absolute left-0 mt-1 w-64 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                      {organizations.map((org) => (
                        <button
                          key={org.id}
                          onClick={() => handleOrganizationSwitch(org)}
                          className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                            currentOrganization.id === org.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                          }`}
                        >
                          <div className="font-medium">{org.name}</div>
                          <div className="text-xs text-gray-500">{org.business_type}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Center - Search */}
            <div className="flex-1 flex items-center justify-center px-2 lg:ml-6 lg:justify-center">
              <div className="max-w-lg w-full lg:max-w-xs">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
                  <Input
                    type="text"
                    placeholder="Search features..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Right side */}
            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <button className="p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100">
                <Bell className="h-6 w-6" />
              </button>

              {/* User Menu */}
              <div className="relative">
                <button
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {user.full_name?.charAt(0) || user.email.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <ChevronDown className="h-4 w-4" />
                </button>

                {isUserDropdownOpen && (
                  <div className="absolute right-0 mt-1 w-48 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                      <div className="px-4 py-2 text-sm text-gray-700 border-b">
                        <div className="font-medium">{user.full_name || 'User'}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                      <Link
                        href="/profile"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      >
                        <User className="h-4 w-4 mr-2" />
                        Profile Settings
                      </Link>
                      <Link
                        href="/appearance"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      >
                        <Palette className="h-4 w-4 mr-2" />
                        Appearance
                      </Link>
                      <Link
                        href="/language"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      >
                        <Globe className="h-4 w-4 mr-2" />
                        Language
                      </Link>
                      <div className="border-t">
                        <button
                          onClick={handleSignOut}
                          className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          <LogOut className="h-4 w-4 mr-2" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex pt-16">
        {/* Sidebar */}
        <aside className={`${
          isSidebarOpen ? 'w-64' : 'w-0'
        } transition-all duration-300 bg-white shadow-sm border-r border-gray-200 fixed left-0 top-16 bottom-0 z-40 overflow-hidden`}>
          <div className="h-full overflow-y-auto p-4">
            <nav className="space-y-6">
              {Object.entries(groupedNavItems).map(([category, items]) => (
                <div key={category}>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    {categoryLabels[category as keyof typeof categoryLabels]}
                  </h3>
                  <div className="space-y-1">
                    {items.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                      >
                        <span className="mr-3 text-lg">{item.icon}</span>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>

            {/* Help Section */}
            <div className="mt-8 pt-8 border-t border-gray-200">
              <Link
                href="/help"
                className="flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-700 hover:bg-gray-100 hover:text-gray-900"
              >
                <HelpCircle className="h-5 w-5 mr-3" />
                Help & Support
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className={`flex-1 transition-all duration-300 ${
          isSidebarOpen ? 'ml-64' : 'ml-0'
        }`}>
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}