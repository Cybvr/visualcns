"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"

import { GaiaPage } from "@/components/agent/ngai-page"
import { useDashboardEntryReady } from "@/components/dashboard/dashboard-entry-context"
import AdminOverview from "./overview/page"

export default function DashboardPage() {
  const markDashboardEntryReady = useDashboardEntryReady()
  const searchParams = useSearchParams()

  useEffect(() => {
    markDashboardEntryReady?.()
  }, [markDashboardEntryReady])

  return searchParams.has("open") ? <GaiaPage /> : <AdminOverview />
}
