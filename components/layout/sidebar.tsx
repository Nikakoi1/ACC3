/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: frontend
 * @principles: ["accessibility", "clarity-over-complexity"]
 * @standards: ["wcag-aa-accessibility", "component-documentation"]
 * @last-updated: 2025-09-22
 */

"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import * as Collapsible from "@radix-ui/react-collapsible"
import { 
  ChevronDown, 
  ChevronRight,
  LayoutDashboard,
  BookOpen,
  Calculator,
  FileText,
  Settings,
  Building2,
  Users,
  CreditCard,
  TrendingUp,
  Receipt,
  Package,
  FileBarChart,
  Calendar,
  Coins,
  Menu,
  X
} from "lucide-react"
import { cn } from "@/utils"
import { Button } from "@/components/ui/button"

interface SidebarProps {
  isCollapsed?: boolean
  onToggle?: () => void
  className?: string
}

interface NavigationSection {
  title: string
  items: NavigationItem[]
}

interface NavigationItem {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string | number
  description?: string
}

const navigationSections: NavigationSection[] = [
  {
    title: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        description: "Financial overview and KPIs"
      }
    ]
  },
  {
    title: "Bookkeeping",
    items: [
      {
        title: "Chart of Accounts",
        href: "/bookkeeping/accounts",
        icon: BookOpen,
        description: "Manage account hierarchy"
      },
      {
        title: "Journal Entries",
        href: "/bookkeeping/journal-entries",
        icon: Receipt,
        description: "Record transactions"
      },
      {
        title: "Trial Balance",
        href: "/bookkeeping/trial-balance",
        icon: Calculator,
        description: "Verify account balances"
      }
    ]
  },
  {
    title: "Operations",
    items: [
      {
        title: "Employees",
        href: "/operations/employees",
        icon: Users,
        description: "Manage staff and salaries"
      },
      {
        title: "Salaries",
        href: "/operations/salaries",
        icon: CreditCard,
        description: "Process payroll"
      },
      {
        title: "Assets",
        href: "/operations/assets",
        icon: Package,
        description: "Track fixed assets"
      },
      {
        title: "Depreciation",
        href: "/operations/depreciation",
        icon: TrendingUp,
        description: "Asset depreciation schedules"
      }
    ]
  },
  {
    title: "Reporting",
    items: [
      {
        title: "Balance Sheet",
        href: "/reporting/balance-sheet",
        icon: FileBarChart,
        description: "Financial position statement"
      },
      {
        title: "Income Statement",
        href: "/reporting/income-statement",
        icon: FileText,
        description: "Profit and loss report"
      },
      {
        title: "Policies",
        href: "/reporting/policies",
        icon: FileText,
        description: "Accounting policies"
      }
    ]
  },
  {
    title: "Settings",
    items: [
      {
        title: "Organization",
        href: "/settings/organization",
        icon: Building2,
        description: "Company details and preferences"
      },
      {
        title: "Users",
        href: "/settings/users",
        icon: Users,
        description: "User management and roles"
      },
      {
        title: "Periods",
        href: "/settings/periods",
        icon: Calendar,
        description: "Financial reporting periods"
      },
      {
        title: "Currencies",
        href: "/settings/currencies",
        icon: Coins,
        description: "Multi-currency settings"
      }
    ]
  }
]

const Sidebar = React.forwardRef<HTMLDivElement, SidebarProps>(
  ({ isCollapsed = false, onToggle, className }, ref) => {
    const pathname = usePathname()
    const [expandedSections, setExpandedSections] = React.useState<Set<string>>(
      new Set(navigationSections.map(section => section.title))
    )

    const toggleSection = (sectionTitle: string) => {
      if (isCollapsed) return
      
      setExpandedSections(prev => {
        const newSet = new Set(prev)
        if (newSet.has(sectionTitle)) {
          newSet.delete(sectionTitle)
        } else {
          newSet.add(sectionTitle)
        }
        return newSet
      })
    }

    const isActivePath = (href: string) => {
      if (href === "/dashboard") {
        return pathname === "/" || pathname === "/dashboard"
      }
      return pathname.startsWith(href)
    }

    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-col h-full bg-background border-r border-border transition-all duration-300 ease-in-out",
          isCollapsed ? "w-16" : "w-64",
          className
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          {!isCollapsed && (
            <div className="flex items-center space-x-2">
              <Building2 className="h-6 w-6 text-primary" />
              <span className="font-semibold text-lg">Accounting</span>
            </div>
          )}
          {onToggle && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              className={cn(
                "h-8 w-8 p-0",
                isCollapsed && "mx-auto"
              )}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? <Menu className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </Button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-2" role="navigation">
          <div className="space-y-1">
            {navigationSections.map((section) => {
              const isExpanded = expandedSections.has(section.title)

              return (
                <Collapsible.Root
                  key={section.title}
                  open={isCollapsed ? false : isExpanded}
                  onOpenChange={() => toggleSection(section.title)}
                >
                  {!isCollapsed && (
                    <Collapsible.Trigger asChild>
                      <button
                        className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors"
                        aria-expanded={isExpanded}
                        aria-controls={`section-${section.title}`}
                      >
                        <span>{section.title}</span>
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    </Collapsible.Trigger>
                  )}

                  <Collapsible.Content
                    id={`section-${section.title}`}
                    className={cn(
                      "space-y-1",
                      !isCollapsed && "ml-2 mt-1"
                    )}
                  >
                    {section.items.map((item) => {
                      const Icon = item.icon
                      const isActive = isActivePath(item.href)

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            "flex items-center px-3 py-2 text-sm rounded-md transition-colors group",
                            "hover:bg-accent hover:text-accent-foreground",
                            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                            isActive && "bg-accent text-accent-foreground font-medium",
                            isCollapsed && "justify-center p-2"
                          )}
                          title={isCollapsed ? item.title : undefined}
                          aria-label={isCollapsed ? `${item.title}: ${item.description}` : undefined}
                        >
                          <Icon
                            className={cn(
                              "h-4 w-4 flex-shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                              !isCollapsed && "mr-3"
                            )}
                          />
                          {!isCollapsed && (
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="truncate">{item.title}</span>
                                {item.badge && (
                                  <span className="ml-2 px-2 py-0.5 text-xs bg-primary text-primary-foreground rounded-full">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          )}
                        </Link>
                      )
                    })}
                  </Collapsible.Content>
                </Collapsible.Root>
              )
            })}
          </div>
        </nav>

        {/* Footer */}
        {!isCollapsed && (
          <div className="p-4 border-t border-border">
            <div className="text-xs text-muted-foreground text-center">
              <p>Accounting System v1.0</p>
              <p className="mt-1">© 2025 Adviso</p>
            </div>
          </div>
        )}
      </div>
    )
  }
)

Sidebar.displayName = "Sidebar"

// Mobile sidebar overlay component
interface MobileSidebarProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
}

const MobileSidebar = ({ isOpen, onClose, children }: MobileSidebarProps) => {
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = "unset"
    }

    return () => {
      document.body.style.overflow = "unset"
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-64 bg-background shadow-lg">
        {children}
      </div>
    </div>
  )
}

// Responsive sidebar wrapper
interface ResponsiveSidebarProps {
  children?: React.ReactNode
  defaultCollapsed?: boolean
}

const ResponsiveSidebar = ({ children, defaultCollapsed = false }: ResponsiveSidebarProps) => {
  const [isCollapsed, setIsCollapsed] = React.useState(defaultCollapsed)
  const [isMobileOpen, setIsMobileOpen] = React.useState(false)

  const handleToggle = () => {
    setIsCollapsed(!isCollapsed)
  }

  const handleMobileToggle = () => {
    setIsMobileOpen(!isMobileOpen)
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          isCollapsed={isCollapsed}
          onToggle={handleToggle}
        />
      </div>

      {/* Mobile Sidebar */}
      <MobileSidebar isOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)}>
        <Sidebar onToggle={() => setIsMobileOpen(false)} />
      </MobileSidebar>

      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={handleMobileToggle}
        className="lg:hidden fixed top-4 left-4 z-40 h-8 w-8 p-0"
        aria-label="Open navigation menu"
      >
        <Menu className="h-4 w-4" />
      </Button>
    </>
  )
}

export { Sidebar, MobileSidebar, ResponsiveSidebar }
export type { SidebarProps, NavigationSection, NavigationItem }