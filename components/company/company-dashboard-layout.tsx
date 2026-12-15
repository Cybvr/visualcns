"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"

import { AuthProvider, useAuth } from "@/components/auth-provider"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { companyTeamRole, worksAt } from "@/lib/company-membership"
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

  if (loading || !user) return <CompanyLoadingShell progress={0} />
  return <>{children}</>
}

function CompanyLoadingShell({ progress }: { progress: number }) {
  return <AppEntryLoader progress={progress} message="Loading your dashboard" />
}

/** Signed in, but this company is not theirs. */
function NoAccess() {
  const { user, appUser, isViewingAs, stopViewingAs } = useAuth()
  const account = appUser?.email || user?.email || "this account"
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-6">
      <h1 className="text-xl font-semibold">{!appUser ? "Couldn’t load your account profile" : "You don’t have access to this company"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {isViewingAs ? `You’re viewing this dashboard as ${account}.` : `Signed in as ${account}.`}
      </p>
      {isViewingAs ? (
        <button type="button" className="mt-6 self-start text-sm font-medium text-primary" onClick={stopViewingAs}>Return to my account</button>
      ) : !appUser ? (
        <button type="button" className="mt-6 self-start text-sm font-medium text-primary" onClick={() => window.location.reload()}>Retry loading profile</button>
      ) : (
        <Link href="/dashboard" className="mt-6 text-sm font-medium text-primary underline-offset-4 hover:underline">Open my dashboard</Link>
      )}
    </main>
  )
}

function CompanyDashboard({ children }: { children: ReactNode }) {
  const params = useParams<{ clientSlug: string }>()
  const router = useRouter()
  const pathname = usePathname()
  const { loading, companyResolved, error, client, organization, projects, invoices, contracts, documents, workspaceId, name, categoryLabel, reload } = useCompanyState()
  const { appUser, role, isImpersonating, user, loading: authLoading } = useAuth()
  const member = Boolean(organization?.agencyId && appUser?.agencyId === organization.agencyId && worksAt(appUser, workspaceId))
  const platformAdmin = !isImpersonating && role === "superadmin"
  const memberKey = member && appUser ? JSON.stringify([workspaceId, appUser.uid]) : ""
  const [permissions, setPermissions] = useState({ key: "", admin: false })
  useEffect(() => {
    if (!memberKey || !appUser || platformAdmin) return
    return onSnapshot(doc(db, "organizations", workspaceId, "teamRoles", appUser.uid), (snapshot) => {
      const admin = companyTeamRole(appUser.role, organization?.primaryContactId === appUser.uid, snapshot.data()?.role) === "admin"
      setPermissions({ key: memberKey, admin })
    }, () => setPermissions({ key: memberKey, admin: false }))
  }, [memberKey, appUser?.uid, appUser?.role, organization?.primaryContactId, platformAdmin, workspaceId])
  const companyAdmin = platformAdmin || (member && permissions.key === memberKey && permissions.admin)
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

  if (loading || denied || authLoading) return <CompanyLoadingShell progress={authLoading ? 0 : companyResolved && !denied ? 67 : 33} />
  if (error || !client) return <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-6"><h1 className="text-xl font-semibold">Company page unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error ?? "This company could not be loaded."}</p></main>
  if (!platformAdmin && !member) return <NoAccess />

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
        admin={companyAdmin ? {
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
 * company's staff and the agency's admins get past the gates above.
 */
export function CompanyDashboardLayout({ children }: { children: ReactNode }) {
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
