"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { isCompanySection, useCompanyPage } from "@/components/company/company-page-context"
import MarketingHome from "@/components/company/sections/marketing-home"
import { AnalyticsSetupCard, number, useAnalytics, type AnalyticsConnection, type Report } from "./marketing/analytics/report-ui"

const metrics = ["Visitors", "Page views", "Key events"]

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

  return <section aria-labelledby="home-analytics-heading" className="rounded-lg border bg-card px-3 py-2.5">
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <h2 id="home-analytics-heading" className="font-medium">Website analytics <span className="font-normal text-muted-foreground">· Last 30 days</span></h2>
      <Link href={sectionHref("analytics")} className="text-sm font-medium hover:underline">View analytics</Link>
    </div>
    {current?.values ? (
      <dl className="mt-2 grid grid-cols-3 gap-2 border-t pt-2">
        {metrics.map((label, index) => <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-lg font-semibold tabular-nums">{number(current.values?.[index])}</dd>
        </div>)}
      </dl>
    ) : <p role="status" className="mt-2 border-t pt-2 text-sm text-muted-foreground">{current?.message ?? "Loading website analytics…"}</p>}
  </section>
}

export default function CompanyHomePage() {
  const { sections, sectionHref } = useCompanyPage()
  const searchParams = useSearchParams()
  const router = useRouter()
  const redirected = useRef(false)

  // Older links put the section in ?tab=, and shared document links used /{slug}?doc=.
  // Task links intentionally stay on this page so TaskDetailSheet can open in place.
  const tab = searchParams.get("tab")
  const legacySettings = tab === "about"
  const legacySection = tab === "media" || tab === "documents" || tab === "finance" || tab === "drive" || tab === "notes"
    ? "documents"
    : isCompanySection(tab) && tab !== "about"
      ? tab
      : searchParams.get("doc")
        ? "documents"
        : null

  useEffect(() => {
    if ((!legacySection && !legacySettings) || redirected.current) return
    redirected.current = true
    const query = Object.fromEntries(searchParams.entries())
    delete query.tab
    if (legacySettings) {
      const homePath = sectionHref("about").split("?")[0]
      const nextSearch = new URLSearchParams(query).toString()
      router.replace(`${homePath}/settings${nextSearch ? `?${nextSearch}` : ""}`)
      return
    }
    router.replace(sectionHref(legacySection!, query))
  }, [legacySection, legacySettings, router, searchParams, sectionHref])

  if (legacySection || legacySettings) return null

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 px-1 pt-4 sm:pt-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-3 text-base font-medium">Home</h1>
        <HomeAnalytics />
      </div>
      {sections.some((section) => section.key === "marketing") && (
        <section aria-labelledby="home-marketing-heading" className="mt-6">
          <h2 id="home-marketing-heading" className="text-base font-medium">Marketing</h2>
          <MarketingHome embedded />
        </section>
      )}
    </div>
  )
}
