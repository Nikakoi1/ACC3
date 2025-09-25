/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["clarity-over-complexity", "data-reliability"]
 * @standards: ["wcag-aa-accessibility", "component-documentation"]
 * @last-updated: 2025-09-21
 */

'use client';

import { useState, useEffect } from 'react';
import { 
  DollarSign,
  TrendingUp,
  TrendingDown,
  Users,
  Calendar,
  FileText,
  AlertTriangle,
  CheckCircle,
  Clock,
  BarChart3,
  PieChart,
  Activity,
  Target,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

import DashboardLayout from '@/components/layout/dashboard-layout';
import { supabaseClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { FigmaTemplateLink } from '@/components/ui/figma-template-link';

// =====================================
// TYPES
// =====================================

interface DashboardMetrics {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  cashBalance: number;
  activeEmployees: number;
  pendingEntries: number;
  recentTransactions: Transaction[];
  accountBalances: AccountBalance[];
  monthlyTrend: MonthlyTrend[];
}

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'debit' | 'credit';
  account_name: string;
  status: 'draft' | 'posted' | 'reversed';
}

interface AccountBalance {
  account_name: string;
  account_type: string;
  balance: number;
  currency: string;
}

interface MonthlyTrend {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

// =====================================
// MOCK DATA (will be replaced with real data)
// =====================================

const mockMetrics: DashboardMetrics = {
  totalRevenue: 125000,
  totalExpenses: 89000,
  netIncome: 36000,
  cashBalance: 85000,
  activeEmployees: 15,
  pendingEntries: 7,
  recentTransactions: [
    {
      id: '1',
      date: '2025-01-21',
      description: 'Service Revenue - Client ABC',
      amount: 5000,
      type: 'credit',
      account_name: 'Service Revenue',
      status: 'posted'
    },
    {
      id: '2',
      date: '2025-01-21',
      description: 'Office Rent Payment',
      amount: 2500,
      type: 'debit',
      account_name: 'Rent Expense',
      status: 'posted'
    },
    {
      id: '3',
      date: '2025-01-20',
      description: 'Equipment Purchase',
      amount: 3200,
      type: 'debit',
      account_name: 'Equipment',
      status: 'posted'
    },
    {
      id: '4',
      date: '2025-01-20',
      description: 'Invoice Payment Received',
      amount: 4500,
      type: 'credit',
      account_name: 'Cash',
      status: 'posted'
    },
    {
      id: '5',
      date: '2025-01-19',
      description: 'Utility Bill Payment',
      amount: 450,
      type: 'debit',
      account_name: 'Utilities Expense',
      status: 'draft'
    }
  ],
  accountBalances: [
    { account_name: 'Cash', account_type: 'asset', balance: 85000, currency: 'GEL' },
    { account_name: 'Accounts Receivable', account_type: 'asset', balance: 25000, currency: 'GEL' },
    { account_name: 'Equipment', account_type: 'asset', balance: 45000, currency: 'GEL' },
    { account_name: 'Accounts Payable', account_type: 'liability', balance: 18000, currency: 'GEL' },
    { account_name: 'Service Revenue', account_type: 'revenue', balance: 125000, currency: 'GEL' }
  ],
  monthlyTrend: [
    { month: 'Sep', revenue: 98000, expenses: 75000, profit: 23000 },
    { month: 'Oct', revenue: 105000, expenses: 82000, profit: 23000 },
    { month: 'Nov', revenue: 112000, expenses: 85000, profit: 27000 },
    { month: 'Dec', revenue: 118000, expenses: 87000, profit: 31000 },
    { month: 'Jan', revenue: 125000, expenses: 89000, profit: 36000 }
  ]
};

// =====================================
// UTILITY FUNCTIONS
// =====================================

const formatCurrency = (amount: number, currency: string = 'GEL') => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'posted': return 'text-green-600 bg-green-100';
    case 'draft': return 'text-yellow-600 bg-yellow-100';
    case 'reversed': return 'text-red-600 bg-red-100';
    default: return 'text-gray-600 bg-gray-100';
  }
};

// =====================================
// DASHBOARD COMPONENTS
// =====================================

const MetricCard = ({ 
  title, 
  value, 
  change, 
  icon: Icon, 
  trend = 'neutral' 
}: { 
  title: string; 
  value: string; 
  change?: string; 
  icon: React.ComponentType<any>; 
  trend?: 'up' | 'down' | 'neutral';
}) => (
  <div className="bg-white rounded-lg shadow p-6">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-600">{title}</p>
        <p className="text-2xl font-semibold text-gray-900 mt-1">{value}</p>
        {change && (
          <div className={`flex items-center mt-2 text-sm ${
            trend === 'up' ? 'text-green-600' : 
            trend === 'down' ? 'text-red-600' : 'text-gray-600'
          }`}>
            {trend === 'up' && <ArrowUpRight className="h-4 w-4 mr-1" />}
            {trend === 'down' && <ArrowDownRight className="h-4 w-4 mr-1" />}
            {change}
          </div>
        )}
      </div>
      <div className="p-3 bg-blue-50 rounded-full">
        <Icon className="h-6 w-6 text-blue-600" />
      </div>
    </div>
  </div>
);

const QuickActionCard = ({ 
  title, 
  description, 
  icon: Icon, 
  href, 
  color = 'blue' 
}: { 
  title: string; 
  description: string; 
  icon: React.ComponentType<any>; 
  href: string;
  color?: string;
}) => (
  <div className="bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow">
    <div className="flex items-start space-x-4">
      <div className={`p-2 bg-${color}-50 rounded-lg`}>
        <Icon className={`h-6 w-6 text-${color}-600`} />
      </div>
      <div className="flex-1">
        <h3 className="text-sm font-medium text-gray-900">{title}</h3>
        <p className="text-sm text-gray-600 mt-1">{description}</p>
        <Button 
          variant="outline" 
          size="sm" 
          className="mt-3"
          onClick={() => window.location.href = href}
        >
          Get Started
        </Button>
      </div>
    </div>
  </div>
);

// =====================================
// MAIN DASHBOARD COMPONENT
// =====================================

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics>(mockMetrics);
  const [isLoading, setIsLoading] = useState(false);

  // =====================================
  // DATA FETCHING
  // =====================================

  useEffect(() => {
    const fetchDashboardData = async () => {
      // TODO: Replace with real data fetching
      // For now, using mock data
      setMetrics(mockMetrics);
    };

    fetchDashboardData();
  }, []);

  // =====================================
  // RENDER
  // =====================================

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Welcome back! Here's what's happening with your accounting.
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <MetricCard
            title="Total Revenue"
            value={formatCurrency(metrics.totalRevenue)}
            change="+12.5% from last month"
            icon={TrendingUp}
            trend="up"
          />
          <MetricCard
            title="Total Expenses"
            value={formatCurrency(metrics.totalExpenses)}
            change="+5.2% from last month"
            icon={TrendingDown}
            trend="up"
          />
          <MetricCard
            title="Net Income"
            value={formatCurrency(metrics.netIncome)}
            change="+28.4% from last month"
            icon={DollarSign}
            trend="up"
          />
          <MetricCard
            title="Cash Balance"
            value={formatCurrency(metrics.cashBalance)}
            change="+3.1% from last month"
            icon={Target}
            trend="up"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Transactions */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-gray-900">Recent Transactions</h2>
                  <Button variant="outline" size="sm">
                    View All
                  </Button>
                </div>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {metrics.recentTransactions.map((transaction) => (
                    <div key={transaction.id} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-b-0">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(transaction.status)}`}>
                            {transaction.status}
                          </div>
                          <p className="text-sm font-medium text-gray-900">{transaction.description}</p>
                        </div>
                        <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                          <span>{transaction.account_name}</span>
                          <span>•</span>
                          <span>{formatDate(transaction.date)}</span>
                        </div>
                      </div>
                      <div className={`text-right ${
                        transaction.type === 'credit' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        <p className="text-sm font-medium">
                          {transaction.type === 'credit' ? '+' : '-'}{formatCurrency(transaction.amount)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Account Balances & Quick Actions */}
          <div className="space-y-6">
            {/* Account Balances */}
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-medium text-gray-900">Account Balances</h2>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {metrics.accountBalances.slice(0, 5).map((account, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{account.account_name}</p>
                        <p className="text-xs text-gray-500 capitalize">{account.account_type}</p>
                      </div>
                      <p className="text-sm font-medium text-gray-900">
                        {formatCurrency(account.balance, account.currency)}
                      </p>
                    </div>
                  ))}
                </div>
                <Button variant="outline" size="sm" className="w-full mt-4">
                  View Chart of Accounts
                </Button>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-medium text-gray-900">Quick Actions</h2>
              </div>
              <div className="p-6 space-y-4">
                <QuickActionCard
                  title="New Journal Entry"
                  description="Record a new transaction"
                  icon={FileText}
                  href="/bookkeeping/journal-entries/new"
                  color="blue"
                />
                <QuickActionCard
                  title="Run Trial Balance"
                  description="Generate current trial balance"
                  icon={BarChart3}
                  href="/bookkeeping/trial-balance"
                  color="green"
                />
                <QuickActionCard
                  title="Generate Reports"
                  description="Create financial statements"
                  icon={PieChart}
                  href="/reporting/financial-reports"
                  color="purple"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Status Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-yellow-50 rounded-lg">
                <Clock className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Pending Entries</p>
                <p className="text-2xl font-semibold text-gray-900">{metrics.pendingEntries}</p>
                <p className="text-sm text-gray-600">Awaiting approval</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-50 rounded-lg">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Active Employees</p>
                <p className="text-2xl font-semibold text-gray-900">{metrics.activeEmployees}</p>
                <p className="text-sm text-gray-600">On payroll</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Activity className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">System Status</p>
                <div className="flex items-center mt-1">
                  <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                  <span className="text-sm text-green-600 font-medium">All Systems Operational</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Figma Design Template - Development Only */}
      <FigmaTemplateLink
        module="dashboard"
        functionName="overview"
        position="top-right"
        showStatus={true}
      />
    </DashboardLayout>
  );
}