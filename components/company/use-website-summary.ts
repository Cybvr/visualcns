"use client"

import { useEffect, useState } from "react"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useAnalytics, type Report } from "@/app/dashboard/[clientSlug]/marketing/analytics/report-ui"

export type WebsiteSummary =
  | { state: "loading" }
  | { state: "setup" }
  | { state: "error" }
  | { state: "ready"; visitors: number; pageViews: number; keyEvents: number }

// Gaia's welcome shows on every page until a chat starts, so the last 30 days are kept for five minutes.
const cache = new Map<string, { at: number; summary: WebsiteSummary }>()
const FRESH_FOR = 5 * 60 * 1000

/** The website's last 30 days for Gaia's welcome: visitors, page views and key events. */
export function useWebsiteSummary(): WebsiteSummary {
  const { company } = useCompanyPage()
  const { loadConnection, request } = useAnalytics()
  const cached = cache.get(company.id)
  const [result, setResult] = useState<{ companyId: string; summary: WebsiteSummary } | null>(
    cached && Date.now() - cached.at < FRESH_FOR ? { companyId: company.id, summary: cached.summary } : null,
  )

  useEffect(() => {
    const companyId = company.id
    const hit = cache.get(companyId)
    if (hit && Date.now() - hit.at < FRESH_FOR) {
      setResult({ companyId, summary: hit.summary })
      return
    }
    const controller = new AbortController()
    const done = (summary: WebsiteSummary) => {
      if (controller.signal.aborted) return
      if (summary.state !== "error") cache.set(companyId, { at: Date.now(), summary })
      setResult({ companyId, summary })
    }
    void (async () => {
      try {
        const connection = await loadConnection()
        if (!connection.ready) return done({ state: "setup" })
        const report: Report = await request(`/api/google/website-analytics?companyId=${encodeURIComponent(companyId)}&days=30`, { signal: controller.signal })
        const [visitors = 0, pageViews = 0, keyEvents = 0] = report.current ?? []
        done({ state: "ready", visitors, pageViews, keyEvents })
      } catch {
        done({ state: "error" })
      }
    })()
    return () => controller.abort()
  }, [company.id, loadConnection, request])

  return result?.companyId === company.id ? result.summary : { state: "loading" }
}
