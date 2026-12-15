"use client"

import { ItemActionsProvider } from "@/components/dashboard/item-menu"
import { SidebarTakeoverProvider, useSidebarTakeoverState } from "@/components/company/sidebar-takeover"
import { useNavCounts } from "@/components/dashboard/use-nav-counts"
import dynamic from "next/dynamic"
import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft, Building2, FolderOpen, Home, Plus, Search, X } from "lucide-react"
import { FiMail, FiUser } from "react-icons/fi"

import { useAgent } from "@/components/agent/agent-context"
import { AppSidebar, type NavLink } from "@/components/app-sidebar"
import { MobileFooterNav, type MobileFooterNavItem } from "@/components/mobile-footer-nav"
import { useDashboardSearch } from "@/components/dashboard/sidebar-search"
import { NavUser } from "@/components/nav-user"
import { GlobalSearchDialog } from "@/components/search/global-search"
import { useUnreadEmailCount } from "@/components/dashboard/email/use-unread-email-count"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { dashboardPageTitle } from "@/lib/page-titles"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"

import { AppSwitcher } from "@/components/dashboard/app-switcher"
import { NotificationsButton } from "@/components/dashboard/notifications-button"

const NgaiSidePanel = dynamic(() => import("@/components/agent/ngai-side-panel").then((module) => module.NgaiSidePanel), { ssr: false })

export type { NavLink }

/** Bottom tab bar for mobile. Must render inside SidebarProvider. */
function DashboardMobileFooterNav({ unreadEmailCount }: { unreadEmailCount: number }) {
  const pathname = usePathname()
  const items: MobileFooterNavItem[] = [
    // Home only lights up on the home page itself, not on every page under /admin.
    { key: "new", label: "New", icon: Plus, href: "/admin", isActive: pathname === "/admin" },
    { key: "email", label: "Emails", icon: FiMail, href: "/admin/email/inbox", isActive: pathname.startsWith("/admin/email"), badge: unreadEmailCount },
    { key: "artifacts", label: "Artifacts", icon: FolderOpen, href: "/admin/artifacts", isActive: ["artifacts", "drive", "documents", "notes", "invoices"].some((section) => pathname.startsWith(`/admin/${section}`)) },
    { key: "crm", label: "Databases", icon: Building2, href: "/admin/crm", isActive: ["/admin/crm", "/admin/leads", "/admin/companies", "/admin/users", "/admin/projects"].some((path) => pathname.startsWith(path)) },
    { key: "profile", label: "Profile", icon: FiUser, href: "/admin/account" },
  ]

  return <MobileFooterNav items={items} className="light-surface" />
}

/** Phones: the menu button while a campaign has taken over the sidebar (its sheet holds the way back), otherwise whatever the page normally shows. */
function TakeoverMenuButton({ children }: { children: ReactNode }) {
  return useSidebarTakeoverState() ? <SidebarTrigger className="-ml-1" /> : <>{children}</>
}

/**
 * Shared dashboard layout (admin + client), built on the shadcn sidebar-07
 * block: SidebarProvider > AppSidebar + SidebarInset with a mobile opener.
 */
export function DashboardShell({
  navLinks,
  rootHref,
  navExtra,
  banner,
  children,
}: {
  title: string
  navLinks: NavLink[]
  rootHref: string
  navExtra?: ReactNode
  /** Full-width strip pinned above the whole shell (sidebar included). Keep it h-10. */
  banner?: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  // Document detail and editor screens keep the focused layout, while the
  // navigation remains available as a collapsed icon rail.
  const isDocumentRoute = /^\/admin\/documents\/[^/]+/.test(pathname ?? "")
  const isProjectDetailRoute = /^\/admin\/projects\/[^/]+$/.test(pathname ?? "")
  const isTaskDetailRoute = /^\/admin\/tasks\/[^/]+$/.test(pathname ?? "")
  const isBackDetailRoute = isProjectDetailRoute || isTaskDetailRoute
  const isCompanyDetailRoute = /^\/admin\/(?:companies|clients)\/[^/]+(?:\/|$)/.test(pathname ?? "")
  // The dashboard home is Ngai too, so it gets the same full-height chat layout.
  const isChatRoute = /^\/admin\/chat(?:\/[^/]+)?$/.test(pathname ?? "")
  const isEmailRoute = pathname?.startsWith("/admin/email") ?? false
  // An open email, sent message, draft or template (/admin/email/<folder>/<id>).
  const isEmailDetailRoute = /^\/admin\/email\/[^/]+\/[^/]+/.test(pathname ?? "")
  // Invoice, contract and document pages (and their editors), not their lists or the New screens.
  const isRecordDetailRoute = /^\/admin\/(?:invoices|contracts|documents)\/(?!new(?:\/|$))[^/]+/.test(pathname ?? "")
  const [sidebarOpen, setSidebarOpen] = useState(!isDocumentRoute)
  const { open: agentOpen } = useAgent()
  const { agency } = useAuth()
  const isMobile = useIsMobile()
  const unreadEmailCount = useUnreadEmailCount()
  const navCounts = useNavCounts()
  const { override: titleOverride, titleNode, headerSearch, actions: headerActions, replacesMobileDefaults, setHeaderSlot, hideMobileFooter: pageHidesMobileFooter, backAction, clientOpen, hideHeader: pageHidesHeader } = usePageHeaderOverride()
  // Detail pages (anything with a back arrow) give the phone screen to the record, without the tab bar.
  const hideMobileFooter = pageHidesMobileFooter || isBackDetailRoute || isRecordDetailRoute || isEmailDetailRoute || Boolean(backAction)
  const { open: searchOpen, setOpen: setSearchOpen, openSearch, results: searchResults, loading: searchLoading } = useDashboardSearch()

  useEffect(() => {
    setSidebarOpen(!isDocumentRoute)
  }, [isDocumentRoute])

  return (
    // h-svh + overflow-hidden: the shell never grows taller than the viewport,
    // so the body never scrolls. Only SidebarInset (overflow-y-auto) scrolls.
    <div className="company-shell dashboard-body flex h-svh flex-col overflow-hidden bg-background font-dashboard md:bg-[var(--shell-frame)] [&_*]:font-dashboard">
      {banner && <div className="z-50 h-10 shrink-0">{banner}</div>}
      <SidebarTakeoverProvider>
      <ItemActionsProvider>
      <SidebarProvider
        open={agentOpen ? false : sidebarOpen}
        onOpenChange={setSidebarOpen}
        style={{ "--sidebar-width": "14rem", "--sidebar-width-icon": "3.5rem" } as CSSProperties}
        className={cn(
          "!min-h-0 flex-1",
          banner && "[&_[data-slot=sidebar-container]]:top-10 [&_[data-slot=sidebar-container]]:h-[calc(100svh-2.5rem)]"
        )}
      >
        <AppSidebar
          navLinks={navLinks}
          rootHref={rootHref}
          navExtra={navExtra}
          brandName={agency?.name}
          brandLogoUrl={agency?.logoUrl}
          unreadEmailCount={unreadEmailCount}
          navCounts={navCounts}
          onSearch={openSearch}
          footer={!isMobile ? (
            <div className="flex items-center gap-1 px-2 pb-2 pt-2">
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <NavUser variant="sidebar" />
              </div>
              <div className="flex shrink-0 items-center gap-0.5 group-data-[collapsible=icon]:hidden">
                <AppSwitcher />
                <NotificationsButton />
              </div>
            </div>
          ) : undefined}
        />
        {/* overflow-y-auto: this column is the scroll container, not the body */}
        <SidebarInset
          className={cn(
            // The same framed, rounded work panel as the company dashboard:
            // a white sheet inset into the dark rail on desktop.
            "light-surface min-h-0 overflow-y-auto bg-card [scrollbar-gutter:stable_both-edges] [--shell-header-h:3.5rem] md:!m-2 md:!ml-0 md:!rounded-xl md:[clip-path:inset(0_round_0.75rem)] md:!shadow-none md:[--shell-gap:16px] md:[--shell-header-h:0px]",
            isChatRoute && "md:overflow-hidden",
            !hideMobileFooter && "max-md:pb-[calc(4.5rem+env(safe-area-inset-bottom))]",
            isEmailRoute && "lg:overflow-hidden",
          )}
        >
          <header
            className={cn(
              "surface-nav sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 bg-card px-4 text-foreground max-md:border-b max-md:border-border md:hidden",
            )}
          >
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              {/* While a campaign has taken over the sidebar, its back link lives in the sheet, so phones get the menu button. */}
              <TakeoverMenuButton>
              {isBackDetailRoute ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) {
                      router.back()
                    } else {
                      router.push(isTaskDetailRoute ? "/admin/tasks" : "/admin/projects")
                    }
                  }}
                  aria-label={isTaskDetailRoute ? "Back to tasks" : "Back to projects"}
                  title={isTaskDetailRoute ? "Back to tasks" : "Back to projects"}
                  className="flex size-8 items-center justify-center rounded-md text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft className="size-5" aria-hidden="true" />
                </button>
              ) : backAction ? (
                <button
                  type="button"
                  onClick={backAction.onClick}
                  aria-label={backAction.label}
                  title={backAction.label}
                  className="flex size-8 items-center justify-center rounded-md text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft className="size-5" aria-hidden="true" />
                </button>
              ) : (
                <SidebarTrigger className="-ml-1" />
              )}
              </TakeoverMenuButton>
              {!isProjectDetailRoute && !backAction && <Separator orientation="vertical" className="data-[orientation=vertical]:h-4 max-md:data-[orientation=vertical]:h-6" />}
            </div>
            <div className={cn("flex min-w-0 items-center gap-1 md:gap-3", titleNode && "flex-1")}>
              <div className="relative hidden w-64 shrink-0 md:block lg:w-72">
                {headerSearch ? (
                  <>
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input type="search" value={headerSearch.query} onChange={(event) => headerSearch.onQueryChange(event.target.value)} placeholder={headerSearch.placeholder} aria-label={headerSearch.placeholder} className="h-12 rounded-full border-0 bg-sidebar-accent/25 pl-9 pr-8 shadow-none [&::-webkit-search-cancel-button]:hidden" />
                    {headerSearch.query && <button type="button" onClick={() => headerSearch.onQueryChange("")} aria-label="Clear search" className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground"><X className="size-3.5" aria-hidden="true" /></button>}
                  </>
                ) : (
                  <button type="button" onClick={openSearch} className="flex h-12 w-full items-center gap-2 rounded-full bg-sidebar-accent/25 px-4 text-left text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Search workspace">
                    <Search className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Search workspace</span>
                  </button>
                )}
              </div>
              {titleOverride?.homeHref && (
                <Link
                  href={titleOverride.homeHref}
                  aria-label="Home"
                  title="Home"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground max-md:text-foreground"
                >
                  <Home className="size-4 max-md:size-5" aria-hidden="true" />
                </Link>
              )}
              <h1 className={cn("surface-title min-w-0 truncate max-md:[--surface-title-size:17px]", titleNode && "flex-1", !titleNode && "md:sr-only")}>
                {titleNode ?? titleOverride?.title ?? dashboardPageTitle(pathname ?? "/admin")}
              </h1>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {!isBackDetailRoute && <Button type="button" variant="ghost" size="icon" aria-label="Search workspace" onClick={openSearch} className={cn("size-10 md:hidden [&_svg]:size-5", replacesMobileDefaults && "max-sm:hidden")}><Search className="size-4" aria-hidden="true" /></Button>}
              <div ref={setHeaderSlot} className="contents" />
              {headerActions}
              {!isCompanyDetailRoute && !clientOpen && <AppSwitcher />}
              {/* Desktop puts the account and bell at the foot of the sidebar. */}
              {isMobile && (
                <>
                  <NotificationsButton />
                  <NavUser variant="header" />
                </>
              )}
            </div>
          </header>
          <div className={cn(
            // relative keeps absolutely placed bits inside the panel (hidden file inputs, screen-reader text) so they can't push the page longer than the card.
            "relative flex min-h-0 flex-1 flex-col bg-card dark:bg-background",
            // The panel stays fitted to the screen and its content scrolls inside it. Chat and email manage their own scrolling.
            !isChatRoute && !isEmailRoute && "md:overflow-y-auto md:pb-6",
            (isChatRoute || isEmailRoute) && "lg:overflow-hidden",
            // An open document or invoice fills the panel edge to edge; on desktop only its panels scroll, never the panel.
            pageHidesHeader && "md:pb-0 lg:overflow-hidden",
          )}>
            {children}
          </div>
        </SidebarInset>
        <NgaiSidePanel />
        {!hideMobileFooter && <DashboardMobileFooterNav unreadEmailCount={unreadEmailCount} />}
      </SidebarProvider>
      </ItemActionsProvider>
      </SidebarTakeoverProvider>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} results={searchResults} loading={searchLoading} placeholder="Search companies, projects, documents…" />
    </div>
  )
}
