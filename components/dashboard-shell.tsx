"use client"

import { ItemActionsProvider } from "@/components/dashboard/item-menu"
import { SidebarTakeoverProvider, useSidebarTakeoverState } from "@/components/company/sidebar-takeover"
import { useNavCounts } from "@/components/dashboard/use-nav-counts"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Home, Inbox, ListTodo, Search, X } from "lucide-react"

import { Gaia } from "@/components/agent/ngai"
import { GaiaPanelFrame } from "@/components/agent/gaia-panel-frame"
import { useAgent } from "@/components/agent/agent-context"
import { GaiaOpenItemContext } from "@/components/agent/open-item-context"
import type { ArtifactRef } from "@/components/dashboard/document-artifact"
import { BrandLockup } from "@/components/brand-lockup"
import { AppSidebar, type NavLink } from "@/components/app-sidebar"
import { MobileMenuBar } from "@/components/company/mobile-menu-bar"
import { PHONE_SEARCH_SLOT } from "@/components/dashboard/phone-search"
import { MobileNavBar } from "@/components/mobile-nav-bar"
import { useDashboardSearch } from "@/components/dashboard/sidebar-search"
import { NavUser } from "@/components/nav-user"
import { GlobalSearchDialog } from "@/components/search/global-search"
import { useUnreadEmailCount } from "@/components/dashboard/email/use-unread-email-count"
import { useIsMobile } from "@/hooks/use-mobile"
import { Input } from "@/components/ui/input"
import { dashboardPageTitle } from "@/lib/page-titles"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import {
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

import { AppSwitcher } from "@/components/dashboard/app-switcher"
import { NotificationsButton } from "@/components/dashboard/notifications-button"
import { DashboardSidebarFrame, dashboardChromeInset, dashboardInsetClass } from "@/components/dashboard/sidebar-frame"

export type { NavLink }

/** The floating bar on phones, the same one a company's dashboard has. Must render inside SidebarProvider. */
function DashboardMobileNav({ rootHref, unreadEmailCount, searchOpen, onSearchChange }: { rootHref: string; unreadEmailCount: number; searchOpen: boolean; onSearchChange: (open: boolean) => void }) {
  const pathname = usePathname() ?? ""
  const { reset, setOpen } = useAgent()
  return (
    <MobileNavBar
      homeHref={rootHref}
      homeActive={pathname === rootHref}
      items={[
        { key: "email", label: "Inbox", icon: Inbox, href: "/admin/email/inbox", active: pathname.startsWith("/admin/email"), badge: unreadEmailCount },
        { key: "projects", label: "Tasks", icon: ListTodo, href: "/admin/projects", active: pathname.startsWith("/admin/projects") },
      ]}
      searchOpen={searchOpen}
      onSearchChange={onSearchChange}
      onGaia={() => { reset(); setOpen(true) }}
    />
  )
}

/** Phones without the bar at the foot: the menu button while a campaign has taken over the sidebar (its sheet holds the way back). Otherwise whatever the page normally shows. */
function TakeoverMenuButton({ barHidden, children }: { barHidden: boolean; children: ReactNode }) {
  return useSidebarTakeoverState() && barHidden ? <SidebarTrigger className="-ml-1" /> : <>{children}</>
}

/**
 * Admin navigation and page actions inside the dashboard workspace frame.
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
  const searchParams = useSearchParams()
  const { activeConversationId } = useAgent()
  const isHome = pathname === rootHref
  // Document detail and editor screens keep the focused layout, while the
  // navigation remains available as a collapsed icon rail.
  const isDocumentRoute = /^\/admin\/documents\/[^/]+/.test(pathname ?? "")
  const isProjectDetailRoute = /^\/admin\/projects\/[^/]+$/.test(pathname ?? "")
  const isBackDetailRoute = isProjectDetailRoute
  const isChatRoute = (isHome && searchParams.has("open")) || /^\/admin\/chat(?:\/[^/]+)?$/.test(pathname ?? "")
  // These pages already own a Gaia workspace with their record opened beside it.
  const hasGaiaWorkspace = isChatRoute || pathname === "/admin/documents" || /^\/admin\/invoices\/(?!new$)[^/]+$/.test(pathname ?? "")
  const isEmailRoute = pathname?.startsWith("/admin/email") ?? false
  // An open email, sent message, draft or template (/admin/email/<folder>/<id>).
  const isEmailDetailRoute = /^\/admin\/email\/[^/]+\/[^/]+/.test(pathname ?? "")
  // Invoice, contract and document pages (and their editors), not their lists or the New screens.
  const isRecordDetailRoute = /^\/admin\/(?:invoices|contracts|documents)\/(?!new(?:\/|$))[^/]+/.test(pathname ?? "")
  const [sidebarOpen, setSidebarOpen] = useState(!isDocumentRoute)
  const [gaiaOpen, setGaiaOpen] = useState(true)
  const isMobile = useIsMobile()
  const unreadEmailCount = useUnreadEmailCount()
  const navCounts = useNavCounts()
  const { override: titleOverride, titleNode, headerSearch, actions: headerActions, setHeaderSlot, hideMobileFooter: pageHidesMobileFooter, backAction, hideHeader: pageHidesHeader } = usePageHeaderOverride()
  // Detail pages (anything with a back arrow) give the phone screen to the record, without the tab bar.
  const hideMobileFooter = pageHidesMobileFooter || isBackDetailRoute || isRecordDetailRoute || isEmailDetailRoute || Boolean(backAction)
  const { open: searchOpen, setOpen: setSearchOpen, openSearch, results: searchResults, loading: searchLoading } = useDashboardSearch()

  const openHomeArtifact = useCallback((item: ArtifactRef) => {
    const href = activeConversationId ? `/admin/chat/${encodeURIComponent(activeConversationId)}` : rootHref
    router.push(`${href}?open=${item.kind}:${encodeURIComponent(item.id)}`)
  }, [activeConversationId, rootHref, router])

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
      <div className="flex min-h-0 flex-1">
      {!hasGaiaWorkspace && (
        <GaiaPanelFrame desktopOpen={gaiaOpen} onToggle={() => setGaiaOpen((open) => !open)}>
          <GaiaOpenItemContext.Provider value={isHome ? openHomeArtifact : null}>
            <Gaia scope={{ kind: "app" }} layout="panel" className="min-h-0 flex-1" closeControl={<NavUser variant="header" accountLabel="Settings" />} />
          </GaiaOpenItemContext.Provider>
        </GaiaPanelFrame>
      )}
      <DashboardSidebarFrame
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        className={hasGaiaWorkspace || !gaiaOpen ? "md:ml-2" : undefined}
      >
        <AppSidebar
          navLinks={navLinks}
          rootHref={rootHref}
          navExtra={navExtra}
          brandName="VisualCNS"
          unreadEmailCount={unreadEmailCount}
          navCounts={navCounts}
          onSearch={openSearch}
          headerActions={<NotificationsButton />}
          // Phones: a full-screen menu with Settings and close at its foot, as on a company's dashboard.
          className="max-md:!w-full max-md:!max-w-none"
          footer={isMobile ? <MobileMenuBar settingsHref="/admin/account" /> : <div className="flex px-2 pb-2 pt-2 group-data-[collapsible=icon]:justify-center"><AppSwitcher /></div>}
        />
        {/* overflow-y-auto: this column is the scroll container, not the body */}
        <SidebarInset
          className={cn(
            dashboardInsetClass,
            hasGaiaWorkspace ? "md:!mt-0" : dashboardChromeInset,
            banner && (hasGaiaWorkspace ? "md:[--shell-gap:56px]" : "md:[--shell-gap:96px]"),
            isChatRoute && "md:overflow-hidden",
            !hideMobileFooter && "max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))]",
            isEmailRoute && "lg:overflow-hidden",
          )}
        >
          <header
            className={cn(
              "surface-nav sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 px-4 text-foreground md:hidden",
              // Home has the account, name and bell; other pages have a plain title, as on a company's dashboard.
              isHome ? "h-16 bg-sidebar" : "bg-card",
            )}
          >
            <div className={cn("flex shrink-0 items-center gap-2 empty:hidden md:hidden", isHome && "w-12")}>
              {/* While a campaign has taken over the sidebar, its back link lives in the sheet, so phones get the menu button. */}
              <TakeoverMenuButton barHidden={hideMobileFooter}>
              {isBackDetailRoute ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) {
                      router.back()
                    } else {
                      router.push("/admin/projects")
                    }
                  }}
                  aria-label="Back to projects"
                  title="Back to projects"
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
              ) : isHome ? (
                <NavUser variant="header" accountLabel="Settings" />
              ) : hideMobileFooter ? (
                // No bar at the foot here, so the menu opens from the top.
                <SidebarTrigger className="-ml-1" />
              ) : null}
              </TakeoverMenuButton>
            </div>
            <div className={cn("flex min-w-0 items-center gap-1 md:gap-3", titleNode && "flex-1", isHome && "flex-1 justify-center")}>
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
              <h1 className={cn("surface-title min-w-0 truncate max-md:[--surface-title-size:19px]", titleNode && "flex-1", !titleNode && "md:sr-only")}>
                {isHome ? (
                  <BrandLockup logoSize={24} gapClassName="gap-1.5" brandName="VisualCNS" />
                ) : titleNode ?? titleOverride?.title ?? dashboardPageTitle(pathname ?? "/admin")}
              </h1>
            </div>
            <div className={cn("ml-auto flex shrink-0 items-center gap-2", isHome && "min-w-12 justify-end")}>
              <div ref={setHeaderSlot} className="contents" />
              {/* The page's list puts its search and filter here on phones. */}
              <div id={PHONE_SEARCH_SLOT} className="contents [--phone-search-inset:1rem]" />
              {headerActions}
              {isMobile && isHome && <NotificationsButton />}
            </div>
          </header>
          <div className={cn("flex min-h-0 flex-1 flex-col", isHome && "max-md:bg-sidebar")}>
          <div className={cn(
            isHome && "max-md:rounded-t-[1.75rem]",
            // relative keeps absolutely placed bits inside the panel (hidden file inputs, screen-reader text) so they can't push the page longer than the card.
            "relative flex min-h-0 flex-1 flex-col bg-card",
            // The panel stays fitted to the screen and its content scrolls inside it. Chat and email manage their own scrolling.
            !isChatRoute && !isEmailRoute && "md:overflow-y-auto md:pb-6",
            (isChatRoute || isEmailRoute) && "lg:overflow-hidden",
            // An open document or invoice fills the panel edge to edge; on desktop only its panels scroll, never the panel.
            pageHidesHeader && "md:pb-0 lg:overflow-hidden",
          )}>
            {children}
          </div>
          </div>
        </SidebarInset>
        {!hideMobileFooter && <DashboardMobileNav rootHref={rootHref} unreadEmailCount={unreadEmailCount} searchOpen={searchOpen} onSearchChange={setSearchOpen} />}
      </DashboardSidebarFrame>
      </div>
      </ItemActionsProvider>
      </SidebarTakeoverProvider>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} results={searchResults} loading={searchLoading} placeholder="Search companies, projects, documents…" />
    </div>
  )
}
