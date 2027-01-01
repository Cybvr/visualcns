"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { isCompanySection, useCompanyPage } from "@/components/company/company-page-context"
import { HomeHeading, HomeShortcut, HomeShortcuts, HomeStats } from "@/components/company/home-overview"
import MarketingHome from "@/components/company/sections/marketing-home"
import { Gaia } from "@/components/agent/ngai"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { useIsMobile } from "@/hooks/use-mobile"
import { oldDocumentPath } from "@/lib/navigation"
import { AnalyticsSetupCard, useAnalytics, type AnalyticsConnection, type Report } from "./marketing/analytics/report-ui"

function HomeAnalytics() {
  const { company, sectionHref } = useCompanyPage()
  const { loadConnection, request } = useAnalytics()
  const [summary, setSummary] = useState<{ companyId: string; values?: number[]; message?: string; setup?: AnalyticsConnection } | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const companyId = company.id
    async function load() {
      try {
        const connection = await loadConnection()
        if (controller.signal.aborted) return
        if (!connection.ready) {
          setSummary({ companyId, setup: connection })
          return
        }
        const report: Report = await request(`/api/google/website-analytics?companyId=${encodeURIComponent(companyId)}&days=30`, { signal: controller.signal })
        if (!controller.signal.aborted) setSummary({ companyId, values: report.current })
      } catch {
        if (!controller.signal.aborted) setSummary({ companyId, message: "Website analytics are temporarily unavailable." })
      }
    }
    void load()
    return () => controller.abort()
  }, [company.id, loadConnection, request, revision])

  const current = summary?.companyId === company.id ? summary : null
  if (current?.setup) return <AnalyticsSetupCard key={company.id} connection={current.setup} request={request} onReady={() => {
    setSummary(null)
    setRevision((value) => value + 1)
  }} />

  return <HomeStats values={current?.values} message={current?.message} analyticsHref={sectionHref("analytics")} />
}

export default function CompanyHomePage() {
  const { company, sections, sectionHref } = useCompanyPage()
  const isMobile = useIsMobile()
  const canChat = Boolean(useCompanyGaia())
  const searchParams = useSearchParams()
  const router = useRouter()
  const redirected = useRef(false)

  // Older links put the section in ?tab=, and shared document links used /{slug}?doc=.
  // Task links intentionally stay on this page so TaskDetailSheet can open in place.
  const tab = searchParams.get("tab")
  const legacySettings = tab === "about"
  const doc = searchParams.get("doc")
  const legacyDocument = ["media", "documents", "invoices", "finance", "finance-home", "drive", "notes"].includes(tab ?? "") || (!tab && Boolean(doc))
  const legacySection = !legacyDocument && isCompanySection(tab) && tab !== "about" ? tab : null

  useEffect(() => {
    if ((!legacySection && !legacySettings && !legacyDocument) || redirected.current) return
    redirected.current = true
    if (legacyDocument) {
      router.replace(oldDocumentPath(company.slug || company.id, doc))
      return
    }
    const query = Object.fromEntries(searchParams.entries())
    delete query.tab
    if (legacySettings) {
      const homePath = sectionHref("about").split("?")[0]
      const nextSearch = new URLSearchParams(query).toString()
      router.replace(`${homePath}/settings${nextSearch ? `?${nextSearch}` : ""}`)
      return
    }
    router.replace(sectionHref(legacySection!, query))
  }, [legacySection, legacySettings, legacyDocument, doc, company.slug, company.id, router, searchParams, sectionHref])

  if (legacySection || legacySettings || legacyDocument) return null

  const has = (key: string) => sections.some((section) => section.key === key)

  // On phones Home is the Gaia chat: its first message is your day, with buttons to act on it.
  // The margin keeps the composer above the floating bottom bar.
  if (isMobile && canChat) return (
    <Gaia scope={{ kind: "company" }} layout="panel" fitToWindow menuInSidebar className="-mx-4 -mt-4 mb-[calc(4.75rem+env(safe-area-inset-bottom))]" />
  )

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 px-1 pt-4 sm:pt-6">
      <div className="mx-auto max-w-3xl">
        <HomeHeading />
        <div className="space-y-4">
          <HomeAnalytics />
          <HomeShortcuts>
            {has("email") && <HomeShortcut href={sectionHref("email")} label="Inbox" description="Check messages" />}
            {has("projects") && <HomeShortcut href={sectionHref("projects")} label="Tasks" description="Plan your day" />}
          </HomeShortcuts>
        </div>
      </div>
      {has("marketing") && (
        <section aria-label="Marketing" className="mt-6 empty:hidden">
          <MarketingHome embedded />
        </section>
      )}
    </div>
  )
}
