"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"

import { GaiaPage } from "@/components/agent/ngai-page"
import { useDashboardEntryReady } from "@/components/dashboard/dashboard-entry-context"
import { useIsMobile } from "@/hooks/use-mobile"
import AdminOverview from "./overview/page"

export default function DashboardPage() {
  const markDashboardEntryReady = useDashboardEntryReady()
  const isMobile = useIsMobile()
  const searchParams = useSearchParams()

  useEffect(() => {
    markDashboardEntryReady?.()
  }, [markDashboardEntryReady])

  return isMobile || searchParams.has("open") ? <GaiaPage /> : <AdminOverview />
}
