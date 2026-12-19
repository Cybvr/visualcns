"use client"

import { useEffect } from "react"

import { GaiaPage } from "@/components/agent/ngai-page"
import { useDashboardEntryReady } from "@/components/dashboard/dashboard-entry-context"

/** Home is Gaia: a new chat, and anything it brings up opens beside it. Past chats are in the sidebar. */
export default function DashboardPage() {
  const markDashboardEntryReady = useDashboardEntryReady()

  useEffect(() => {
    markDashboardEntryReady?.()
  }, [markDashboardEntryReady])

  return <GaiaPage />
}
