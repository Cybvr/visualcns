"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"

import { AuthProvider, useAuth } from "@/components/auth-provider"
import { AppEntryLoader } from "@/components/app-entry-loader"
import { CompanyPageProvider } from "@/components/company/company-page-context"
import { CompanyProfileShell } from "@/components/company/company-profile-shell"
import { CompanyProvider, useCompanyState } from "@/components/dashboard/company-context"
import { PageTitleProvider } from "@/components/dashboard/page-title-context"
import { updateOrganization } from "@/lib/organizations"

/**
 * A company's dashboard is private: signed-out visitors are sent to sign in
 * before any of the company's data is read.
 */
function SignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (loading || user) return
    router.replace(`/login?next=${encodeURIComponent(pathname || "/")}`)
  }, [loading, user, pathname, router])

  if (loading) return <AppEntryLoader phase="workspace" message="Checking your account" />
  if (!user) return <AppEntryLoader phase="workspace" message="Taking you to sign in" />
  return <>{children}</>
}

/** Signed in, but this company is not theirs. */
function NoAccess() {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-6">
      <h1 className="text-xl font-semibold">You don&apos;t have access to this company</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This dashboard belongs to another company. Open your own from the menu, or sign in with an account that is part of it.
      </p>
      <Link href="/" className="mt-6 text-sm font-medium text-primary underline-offset-4 hover:underline">Back to VisualCNS</Link>
    </main>
  )
}

function CompanyDashboard({ children }: { children: ReactNode }) {
  const params = useParams<{ clientSlug: string }>()
  const router = useRouter()
  const pathname = usePathname()
  const { loading, error, client, organization, projects, invoices, contracts, documents, workspaceId, name, categoryLabel, reload } = useCompanyState()
  const { appUser, role, isImpersonating, user, loading: authLoading } = useAuth()
  // The agency's own admins get the same menus and edit controls here as on the dashboard.
  const agencyAdmin = !isImpersonating && (role === "superadmin" || (role === "admin" && Boolean(appUser?.agencyId) && appUser?.agencyId === organization?.agencyId))
  // The company's own staff, whatever their role.
  const member = Boolean(appUser && workspaceId && (appUser.companyId === workspaceId || (appUser.companyIds ?? []).includes(workspaceId)))
  const [hasOpened, setHasOpened] = useState(false)
  const [entryComplete, setEntryComplete] = useState(false)
  const retried = useRef(false)

  // A permission error means this viewer doesn't belong on this company page:
  // signed in, the first read can still land before auth resolves, so retry once,
  // then send them to their own dashboard; signed out, back to sign in.
  const denied = Boolean(error && /insufficient permissions|permission-denied/i.test(error))
  useEffect(() => {
    if (authLoading || !denied) return
    if (user && !retried.current) {
      retried.current = true
      void reload()
      return
    }
    router.replace(user ? "/admin" : `/login?next=${encodeURIComponent(pathname || "/")}`)
  }, [authLoading, denied, user, reload, pathname, router])

  useEffect(() => {
    if (loading || error || !client || hasOpened) return
    setEntryComplete(true)
    const timeout = window.setTimeout(() => setHasOpened(true), 350)
    return () => window.clearTimeout(timeout)
  }, [loading, error, client, hasOpened])

  if (loading) return <AppEntryLoader phase="workspace" message="Loading company page" />
  if (denied) return <AppEntryLoader phase="workspace" message={user ? "Opening your dashboard" : "Taking you to sign in"} />
  if (error || !client) return <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-6"><h1 className="text-xl font-semibold">Company page unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error ?? "This company could not be loaded."}</p></main>
  if (!agencyAdmin && !member) return <NoAccess />
  if (!hasOpened) return <AppEntryLoader phase={entryComplete ? "complete" : "workspace"} message={entryComplete ? "Company page ready" : "Loading company page"} />

  const publicPeople = organization?.publicTeam ?? []

  return (
    <PageTitleProvider>
      <CompanyPageProvider
        mode="routes"
        company={{
          id: workspaceId,
          agencyId: organization?.agencyId,
          name,
          slug: params?.clientSlug,
          logoUrl: organization?.logoUrl || client.photoURL,
          categoryLabel,
          industry: organization?.industry,
          location: organization?.location,
          address: organization?.address,
          phone: organization?.phone,
          website: organization?.website,
          description: organization?.description,
          targetCustomers: organization?.targetCustomers,
          companySize: organization?.companySize,
          source: organization?.source,
          linkedIn: organization?.linkedIn,
          tags: organization?.tags,
          primaryContactId: organization?.primaryContactId,
          media: organization?.media,
          links: organization?.links,
          brandKit: organization?.brandKit,
          publicTeam: organization?.publicTeam,
        }}
        people={publicPeople.map((person) => ({
          id: person.uid,
          name: person.name,
          subtitle: person.role || "Team member",
          role: person.role || "client",
          photoUrl: person.photoUrl,
        }))}
        projects={projects}
        invoices={invoices}
        contracts={contracts}
        documents={documents}
        admin={agencyAdmin ? {
          sharePath: `/dashboard/${encodeURIComponent(params?.clientSlug ?? workspaceId)}`,
          // People here come from the public team, so there is no account to switch into.
          onViewWorkspace: () => {},
          onMediaChange: async (media) => {
            await updateOrganization(workspaceId, { media })
            await reload()
          },
          onUpdateCompany: async (patch) => {
            await updateOrganization(workspaceId, patch)
            await reload()
          },
          reload,
        } : undefined}
      >
        <CompanyProfileShell>{children}</CompanyProfileShell>
      </CompanyPageProvider>
    </PageTitleProvider>
  )
}

/**
 * The company dashboard frame. It loads the company once and holds the sidebar,
 * so moving between section pages doesn't reload anything. Private: only the
 * company's staff and the agency's admins get past the gates below.
 */
export default function CompanyDashboardLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ clientSlug: string }>()
  return (
    <AuthProvider>
      <SignedIn>
        <CompanyProvider key={params?.clientSlug} companyRef={params?.clientSlug} publicView>
          <CompanyDashboard>{children}</CompanyDashboard>
        </CompanyProvider>
      </SignedIn>
    </AuthProvider>
  )
}
