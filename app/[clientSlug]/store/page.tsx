"use client"

import { useParams } from "next/navigation"

import { AuthProvider } from "@/components/auth-provider"
import { PublicStore } from "@/components/company/sections/ecommerce-sections"
import { CompanyProvider, useCompanyState } from "@/components/dashboard/company-context"

/** Resolves the company behind the slug, then shows its store scoped to it. */
function StoreScopeBridge() {
  const { workspaceId, organization, loading, error } = useCompanyState()
  if (loading) return <main className="mx-auto w-full max-w-5xl px-4 py-6"><p className="text-sm text-muted-foreground">Loading store…</p></main>
  if (error || !workspaceId) return <main className="mx-auto w-full max-w-5xl px-4 py-6"><p className="text-sm text-muted-foreground">This store could not be found.</p></main>
  return <PublicStore scope={{ agencyId: organization?.agencyId ?? "", companyId: workspaceId }} />
}

/** The company's public store, its own page outside the dashboard. */
export default function StorePage() {
  const params = useParams<{ clientSlug: string }>()
  return (
    <AuthProvider>
      <CompanyProvider key={params?.clientSlug} companyRef={params?.clientSlug} publicView>
        <StoreScopeBridge />
      </CompanyProvider>
    </AuthProvider>
  )
}
