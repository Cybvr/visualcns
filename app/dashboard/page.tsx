"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { AppEntryLoader } from "@/components/app-entry-loader"
import { AuthProvider, useAuth } from "@/components/auth-provider"
import { readDevice, saveDevice, START_PAGE } from "@/lib/device-cache"
import { getOrganization, organizationRef } from "@/lib/organizations"

/**
 * The bare /dashboard link (the marketing header's account button): sends the
 * signed-in person to their own company dashboard, or to the platform dashboard
 * when they are not linked to a company.
 */
function DashboardEntry() {
  const { user, appUser, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace("/login")
      return
    }
    if (!appUser?.companyId) {
      router.replace(appUser?.role === "superadmin" ? "/admin" : "/onboarding?mode=add-company")
      return
    }
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => {
        if (!active) return
        const ref = organization ? organizationRef(organization) : appUser.companyId!
        const path = `/dashboard/${encodeURIComponent(ref)}`
        // The next launch skips this step.
        if (readDevice(START_PAGE) === "/dashboard") saveDevice(START_PAGE, path)
        router.replace(path)
      })
      .catch(() => { if (active) router.replace("/admin") })
    return () => { active = false }
  }, [user, appUser?.companyId, appUser?.role, loading, router])

  return <AppEntryLoader phase="workspace" message="Opening your dashboard" />
}

export default function DashboardHome() {
  return (
    <AuthProvider>
      <DashboardEntry />
    </AuthProvider>
  )
}
