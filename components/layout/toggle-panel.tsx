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
import { 
  ChevronLeft, 
  ChevronRight, 
  PanelLeftOpen, 
  PanelLeftClose,
  PanelRightOpen,
  PanelRightClose,
  Bot,
  Menu,
  X
} from "lucide-react"
import { cn } from "@/utils"
import { Button } from "@/components/ui/button"

interface TogglePanelProps {
  children: React.ReactNode
  isOpen: boolean
  onToggle: () => void
  side: 'left' | 'right'
  collapsedWidth?: number
  expandedWidth?: number
  title?: string
  icon?: React.ComponentType<{ className?: string }>
  className?: string
  overlayOnMobile?: boolean
}

const TogglePanel = React.forwardRef<HTMLDivElement, TogglePanelProps>(
  ({ 
    children, 
    isOpen, 
    onToggle, 
    side, 
    collapsedWidth = 0, 
    expandedWidth = 320,
    title,
    icon: Icon,
    className,
    overlayOnMobile = true
  }, ref) => {
    const [isMounted, setIsMounted] = React.useState(false)

    React.useEffect(() => {
      setIsMounted(true)
    }, [])

    // Handle escape key
    React.useEffect(() => {
      if (!isOpen) return

      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onToggle()
        }
      }

      document.addEventListener('keydown', handleEscape)
      return () => document.removeEventListener('keydown', handleEscape)
    }, [isOpen, onToggle])

    // Prevent body scroll when mobile overlay is open
    React.useEffect(() => {
      if (overlayOnMobile && isOpen) {
        const isMobile = window.innerWidth < 1024 // lg breakpoint
        if (isMobile) {
          document.body.style.overflow = 'hidden'
          return () => {
            document.body.style.overflow = 'unset'
          }
        }
      }
      return () => {} // Ensure all code paths return a value
    }, [isOpen, overlayOnMobile])

    if (!isMounted) {
      return null
    }

    const panelWidth = isOpen ? expandedWidth : collapsedWidth

    return (
      <>
        {/* Mobile Overlay Backdrop */}
        {overlayOnMobile && isOpen && (
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
            onClick={onToggle}
            aria-hidden="true"
          />
        )}

        {/* Panel Container */}
        <div
          ref={ref}
          className={cn(
            "relative transition-all duration-300 ease-in-out border-border bg-background",
            side === 'left' && "border-r",
            side === 'right' && "border-l",
            overlayOnMobile && "lg:relative fixed top-0 bottom-0 z-50",
            overlayOnMobile && side === 'left' && "left-0",
            overlayOnMobile && side === 'right' && "right-0",
            className
          )}
          style={{
            width: overlayOnMobile && window.innerWidth < 1024 
              ? (isOpen ? expandedWidth : 0)
              : panelWidth,
            minWidth: collapsedWidth > 0 ? collapsedWidth : undefined,
            maxWidth: expandedWidth
          }}
          aria-hidden={!isOpen}
        >
          {/* Toggle Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggle}
            className={cn(
              "absolute top-4 z-10 h-8 w-8 p-0 shadow-md",
              side === 'left' && (isOpen ? "right-4" : "right-2"),
              side === 'right' && (isOpen ? "left-4" : "left-2"),
              !isOpen && collapsedWidth === 0 && "opacity-0 hover:opacity-100",
              "hover:shadow-lg transition-all duration-200"
            )}
            aria-label={
              isOpen 
                ? `Close ${title || side} panel` 
                : `Open ${title || side} panel`
            }
            title={
              isOpen 
                ? `Close ${title || side} panel` 
                : `Open ${title || side} panel`
            }
          >
            {isOpen ? (
              side === 'left' ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )
            ) : (
              side === 'left' ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )
            )}
          </Button>

          {/* Panel Content */}
          <div
            className={cn(
              "h-full transition-opacity duration-300",
              isOpen ? "opacity-100" : "opacity-0"
            )}
          >
            {isOpen && children}
          </div>

          {/* Collapsed State Icon */}
          {!isOpen && collapsedWidth > 0 && (
            <div className="flex flex-col items-center justify-center h-full p-2">
              {Icon ? (
                <Icon className="h-6 w-6 text-muted-foreground" />
              ) : (
                <div className="h-6 w-6 rounded bg-muted" />
              )}
              {title && (
                <span 
                  className="text-xs text-muted-foreground mt-2 writing-mode-vertical text-orientation-mixed"
                  style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
                >
                  {title}
                </span>
              )}
            </div>
          )}
        </div>
      </>
    )
  }
)

TogglePanel.displayName = "TogglePanel"

// Specialized sidebar toggle component
interface SidebarToggleProps {
  isOpen: boolean
  onToggle: () => void
  className?: string
}

const SidebarToggle = ({ isOpen, onToggle, className }: SidebarToggleProps) => {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className={cn(
        "h-8 w-8 p-0",
        className
      )}
      aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
    >
      {isOpen ? (
        <PanelLeftClose className="h-4 w-4" />
      ) : (
        <PanelLeftOpen className="h-4 w-4" />
      )}
    </Button>
  )
}

// Specialized AI panel toggle component
interface AIPanelToggleProps {
  isOpen: boolean
  onToggle: () => void
  hasUnread?: boolean
  className?: string
}

const AIPanelToggle = ({ isOpen, onToggle, hasUnread = false, className }: AIPanelToggleProps) => {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className={cn(
        "h-8 w-8 p-0 relative",
        className
      )}
      aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
    >
      {isOpen ? (
        <PanelRightClose className="h-4 w-4" />
      ) : (
        <Bot className="h-4 w-4" />
      )}
      {hasUnread && !isOpen && (
        <span className="absolute -top-1 -right-1 h-3 w-3 bg-primary rounded-full" />
      )}
    </Button>
  )
}

// Panel group for managing multiple panels
interface PanelGroupProps {
  children: React.ReactNode
  className?: string
}

const PanelGroup = ({ children, className }: PanelGroupProps) => {
  return (
    <div className={cn("flex h-full", className)}>
      {children}
    </div>
  )
}

// Hook for managing panel state
interface UsePanelStateOptions {
  defaultOpen?: boolean
  persist?: boolean
  storageKey?: string
}

const usePanelState = ({ 
  defaultOpen = false, 
  persist = false, 
  storageKey 
}: UsePanelStateOptions = {}) => {
  const [isOpen, setIsOpen] = React.useState(() => {
    if (persist && storageKey && typeof window !== 'undefined') {
      const stored = localStorage.getItem(storageKey)
      return stored !== null ? JSON.parse(stored) : defaultOpen
    }
    return defaultOpen
  })

  const toggle = React.useCallback(() => {
    setIsOpen((prev: boolean) => {
      const newValue = !prev
      if (persist && storageKey && typeof window !== 'undefined') {
        localStorage.setItem(storageKey, JSON.stringify(newValue))
      }
      return newValue
    })
  }, [persist, storageKey])

  const open = React.useCallback(() => {
    setIsOpen(true)
    if (persist && storageKey && typeof window !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(true))
    }
  }, [persist, storageKey])

  const close = React.useCallback(() => {
    setIsOpen(false)
    if (persist && storageKey && typeof window !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(false))
    }
  }, [persist, storageKey])

  return {
    isOpen,
    toggle,
    open,
    close
  }
}

// Responsive panel hook that handles mobile/desktop differently
const useResponsivePanel = (breakpoint: number = 1024) => {
  const [isMobile, setIsMobile] = React.useState(false)

  React.useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < breakpoint)
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [breakpoint])

  return { isMobile }
}

export { 
  TogglePanel, 
  SidebarToggle, 
  AIPanelToggle, 
  PanelGroup,
  usePanelState,
  useResponsivePanel
}

export type { 
  TogglePanelProps, 
  SidebarToggleProps, 
  AIPanelToggleProps,
  PanelGroupProps,
  UsePanelStateOptions
}