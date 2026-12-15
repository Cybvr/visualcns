"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { AppEntryLoader } from "@/components/app-entry-loader"
import { AuthProvider, useAuth } from "@/components/auth-provider"
import { getOrganization, organizationRef } from "@/lib/organizations"

/**
 * The bare /dashboard link (the marketing header's account button): sends the
 * signed-in person to their own company dashboard, or to the platform dashboard
 * when they are not linked to a company.
 */
function DashboardEntry() {
  const { appUser, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    if (!appUser?.companyId) {
      router.replace(appUser?.role === "superadmin" ? "/admin" : "/onboarding?mode=add-company")
      return
    }
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => {
        if (!active) return
        const ref = organization ? organizationRef(organization) : appUser.companyId!
        router.replace(`/dashboard/${encodeURIComponent(ref)}`)
      })
      .catch(() => { if (active) router.replace("/admin") })
    return () => { active = false }
  }, [appUser?.companyId, appUser?.role, loading, router])

  return <AppEntryLoader phase="workspace" message="Opening your dashboard" />
}

export default function DashboardHome() {
  return (
    <AuthProvider>
      <DashboardEntry />
    </AuthProvider>
  )
}
