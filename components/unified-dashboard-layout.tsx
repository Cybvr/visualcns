"use client"

import dynamic from "next/dynamic"
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { BarChart3, Bell, Building2, Contact, Eye, FolderOpen, House, Link2, LogOut, MessageSquare, Settings, Zap } from "lucide-react"
import { FiMail } from "react-icons/fi"
import { AuthProvider, useAuth } from "@/components/auth-provider"
import { AgentProvider } from "@/components/agent/agent-context"
import { Button } from "@/components/ui/button"
import { DashboardShell, type NavLink } from "@/components/dashboard-shell"
import { PageTitleProvider } from "@/components/dashboard/page-title-context"
import { LegacyClientRedirect } from "@/components/portal/legacy-client-redirect"
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-page-skeleton"
import { AppEntryLoader } from "@/components/app-entry-loader"
import { DashboardEntryReadyContext } from "@/components/dashboard/dashboard-entry-context"
import { setPageCacheScope } from "@/lib/page-cache"

const AgentDock = dynamic(() => import("@/components/agent/agent-dock").then((module) => module.AgentDock), { ssr: false })

const DASHBOARD_NAV: NavLink[] = [
  { label: "Home", href: "/admin", icon: House },
  { label: "Chats", href: "/admin/chat", icon: MessageSquare },
  { label: "Agent builder", href: "/admin/gaia", icon: Zap, adminOnly: true },
  { label: "Email", href: "/admin/email/inbox", icon: FiMail, alsoActive: ["/admin/email"] },
  { label: "Companies", href: "/admin/companies", icon: Building2, adminOnly: true },
  { label: "Contacts", href: "/admin/users", icon: Contact, adminOnly: true, alsoActive: ["/admin/leads", "/admin/email/lists"] },
  { label: "Library", href: "/admin/artifacts", icon: FolderOpen, adminOnly: true, alsoActive: ["/admin/drive", "/admin/documents", "/admin/notes", "/admin/invoices"] },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, adminOnly: true },
  { label: "Integrations", href: "/admin/integrations", icon: Link2, adminOnly: true },
  { label: "Notifications", href: "/admin/notifications", icon: Bell, adminOnly: true },
  { label: "Settings", href: "/admin/settings", icon: Settings, adminOnly: true },
]

function UnifiedDashboardShell({ children, requireAdmin = false }: { children: ReactNode; requireAdmin?: boolean }) {
  const { user, appUser, role, isAdmin, isImpersonating, isViewingAs, impersonatedUser, stopViewingAs, loading, signOut } = useAuth()
  const router = useRouter()
  const [hasEntered, setHasEntered] = useState(false)
  const [homeReady, setHomeReady] = useState(false)
  const [entryComplete, setEntryComplete] = useState(false)
  const markHomeReady = useCallback(() => setHomeReady(true), [])
  // Before any page reads its remembered data: a different account or view-as starts clean.
  if (!loading) setPageCacheScope([user?.uid, impersonatedUser?.uid, role].join(":"))
  const pathname = usePathname()
  const openingHome = !loading && Boolean(user) && isAdmin && !isImpersonating && pathname === "/admin"

  useEffect(() => {
    if (loading || hasEntered) return
    if (!openingHome) {
      setHasEntered(true)
      return
    }
    if (!homeReady) return
    setEntryComplete(true)
    const timeout = window.setTimeout(() => setHasEntered(true), 350)
    return () => window.clearTimeout(timeout)
  }, [loading, hasEntered, openingHome, homeReady])

  useEffect(() => {
    if (!openingHome || hasEntered || homeReady) return
    // If a data source stalls, reveal the page and its existing loading/error state.
    const timeout = window.setTimeout(() => setHasEntered(true), 10000)
    return () => window.clearTimeout(timeout)
  }, [openingHome, hasEntered, homeReady])

  useEffect(() => {
    if (loading) return
    if (!user) router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
    else if (requireAdmin && !isAdmin) router.replace("/admin")
  }, [loading, user, isAdmin, role, pathname, requireAdmin, router])

  useEffect(() => {
    if (!loading && isAdmin && isImpersonating) stopViewingAs()
  }, [loading, isAdmin, isImpersonating, stopViewingAs])

  if (loading) {
    return hasEntered
      ? <div className="min-h-screen bg-background p-6"><DashboardPageSkeleton variant="home" rows={4} /></div>
      : <AppEntryLoader phase="auth" message="Signing you in" />
  }

  if (!user) return <div className="min-h-screen bg-background p-6"><DashboardPageSkeleton variant="home" rows={4} /></div>

  if (requireAdmin && !isAdmin) return null

  if (isAdmin && isImpersonating) return <AppEntryLoader phase="workspace" message="Loading your dashboard" />
  if ((role === "client" || role === "admin") && appUser?.companyId) return <Suspense><LegacyClientRedirect /></Suspense>

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <Image src="/visualhqlogo.svg" alt="VisualHQ" width={36} height={36} />
        <div>
          <h1>No dashboard for this account</h1>
          <p className="mt-1 max-w-sm text-muted-foreground">{user.email} has no company membership yet.</p>
        </div>
        <Button variant="outline" onClick={signOut}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
      </div>
    )
  }

  const showEntryLoader = openingHome && !hasEntered

  return (
    <DashboardEntryReadyContext.Provider value={markHomeReady}>
      <div className={showEntryLoader ? "invisible pointer-events-none" : undefined} aria-hidden={showEntryLoader}>
        <AgentProvider platform>
          <DashboardWithAgent
            navLinks={DASHBOARD_NAV
              .filter((link) => !link.adminOnly || isAdmin)
              .filter((link) => !link.superAdminOnly || role === "superadmin")
              .map((link) => ({
                ...link,
                alsoActive: isAdmin && link.href === "/admin/email/inbox" && pathname === "/admin/email/lists" ? undefined : link.alsoActive,
                items: link.items?.filter((item) => !item.adminOnly || isAdmin),
              }))}
            banner={isViewingAs ? (
              <div className="flex h-10 items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950 dark:text-amber-200 sm:px-6">
                <span className="flex min-w-0 items-center gap-2">
                  <Eye className="h-4 w-4 shrink-0" />
                  <span className="truncate">Viewing as <strong>{impersonatedUser?.displayName || impersonatedUser?.email}</strong></span>
                </span>
                <Button size="sm" variant="outline" className="h-7 shrink-0 border-amber-300 bg-white text-amber-900 dark:border-amber-500/40 dark:bg-transparent dark:text-amber-200" onClick={() => { stopViewingAs(); router.push("/admin/users") }}>Exit view</Button>
              </div>
            ) : undefined}
          >
            {children}
          </DashboardWithAgent>
        </AgentProvider>
      </div>
      {showEntryLoader && <AppEntryLoader phase={entryComplete ? "complete" : "workspace"} message={entryComplete ? "Dashboard ready" : "Loading your dashboard"} />}
    </DashboardEntryReadyContext.Provider>
  )
}

/**
 * The shared agent stays mounted when navigating between Chat and other pages.
 */
function DashboardWithAgent({
  navLinks,
  banner,
  children,
}: {
  navLinks: NavLink[]
  banner?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <PageTitleProvider>
        <DashboardShell title="VisualCNS" navLinks={navLinks} rootHref="/admin" banner={banner}>
          {children}
        </DashboardShell>
      </PageTitleProvider>

      <AgentDock />

    </>
  )
}

export function UnifiedDashboardLayout({ children, requireAdmin = false }: { children: ReactNode; requireAdmin?: boolean }) {
  return <AuthProvider><UnifiedDashboardShell requireAdmin={requireAdmin}>{children}</UnifiedDashboardShell></AuthProvider>
}
