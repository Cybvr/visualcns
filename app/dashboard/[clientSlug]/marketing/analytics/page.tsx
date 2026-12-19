"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CalendarDays, ChevronDown, ChevronRight, Ellipsis, FilePlus, Link2, RefreshCw, Star } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { companySettingsPath } from "@/components/company/settings-sidebar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

import { AnalyticsSetupCard, PRESETS, presetRange, rangeText, RangeSheet, ReportMetrics, useAnalytics, type AnalyticsConnection, type Range, type Report } from "./report-ui"
import { SeoAnalytics } from "./seo-analytics"

export default function WebsiteAnalyticsPage() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const initialTab = searchParams.get("tab") === "seo" || searchParams.get("service") === "searchConsole" ? "seo" : "websites"
  const [connection, setConnection] = useState<AnalyticsConnection | null>(null)
  const canManage = connection?.canManage === true
  const [report, setReport] = useState<Report | null>(null)
  const [range, setRange] = useState<Range>(() => presetRange("30"))
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [rangeOpen, setRangeOpen] = useState(false)

  const { request, reportsHref, createReport, creating, loadConnection } = useAnalytics()

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true); setError(""); setReport(null)
    try {
      const ga = await loadConnection()
      setConnection(ga)
      if (ga.ready) setReport(await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&start=${range.start}&end=${range.end}`))
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't load analytics.") }
    finally { setLoading(false) }
  }, [user, request, loadConnection, company.id, range.start, range.end])
  useEffect(() => { void load() }, [load])

  const site = (company.website || report?.property || "").replace(/^https?:\/\//, "").replace(/\/$/, "")
  const rangeLabel = range.preset === "custom" ? "Custom range" : PRESETS.find((p) => p.id === range.preset)!.label

  return <div className="mx-auto mt-4 w-full max-w-3xl pb-10">
    <PageActions heading={<PageActionsHeading title="Analytics" />}>
      {connection?.ready && <>
        <Button variant="ghost" className="md:hidden" onClick={() => void load()}><RefreshCw aria-hidden />Refresh data</Button>
        {canManage && <Button asChild variant="ghost" className="md:hidden"><Link href={sectionHref("plugins")}><Link2 aria-hidden /><span className="flex-1 text-left">Manage connection</span><ChevronRight aria-hidden /></Link></Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" className="max-md:hidden md:size-9 md:px-0" aria-label="More options" title="More options">
              <Ellipsis className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void load()}><RefreshCw aria-hidden />Refresh data</DropdownMenuItem>
            {canManage && <DropdownMenuItem asChild><Link href={sectionHref("plugins")}><Link2 aria-hidden />Manage connection</Link></DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </>}
      <Button asChild variant="outline"><Link href={reportsHref()}>Reports</Link></Button>
      {connection?.ready && canManage && <Button type="button" disabled={creating || loading} onClick={() => void createReport(range)}><FilePlus aria-hidden />Create report</Button>}
    </PageActions>
    <Tabs defaultValue={initialTab} className="gap-4">
      <section aria-labelledby="analytics-email-heading" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-xl bg-primary/10 px-4 py-3 text-foreground sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <Star className="size-5 shrink-0 fill-current text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="analytics-email-heading" className="text-sm font-semibold">Get monthly analytics by email</h2>
          <p className="mt-0.5 text-sm">See key trends and performance in one summary.</p>
        </div>
        <Button asChild className="col-start-2 justify-self-start rounded-full bg-primary text-primary-foreground hover:bg-primary/90 sm:col-start-3">
          <Link href={`${companySettingsPath(company)}/notifications`}>Set up email reports</Link>
        </Button>
      </section>
      <TabsList variant="line" aria-label="Analytics sections">
        <TabsTrigger value="websites">Websites</TabsTrigger>
        <TabsTrigger value="social">Social</TabsTrigger>
        <TabsTrigger value="seo">SEO</TabsTrigger>
        <TabsTrigger value="email">Email</TabsTrigger>
      </TabsList>
      <TabsContent value="websites" className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Website analytics</h1>
          {site && <p className="mt-1 truncate text-base! text-muted-foreground">{site}</p>}
        </div>

        {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}

        {(report || connection?.ready) && <button type="button" disabled={loading || creating} onClick={() => setRangeOpen(true)} className="flex w-full items-center gap-4 rounded-lg border bg-card px-5 py-3.5 text-left transition-colors hover:bg-muted/50">
          <CalendarDays className="size-6 shrink-0 text-foreground/70" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-foreground">{rangeLabel}</span>
            <span className="block truncate text-sm text-muted-foreground">{rangeText(range.start, range.end)}</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-foreground/60" />
        </button>}

        {loading && !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted/60" />
          : !error && connection && !connection.ready ? <AnalyticsSetupCard connection={connection} request={request} onReady={() => void load()} />
          : report && <div className={cn("space-y-4 transition-opacity", loading && "pointer-events-none opacity-60")} aria-busy={loading}>
            <ReportMetrics report={report} />
          </div>}

        <RangeSheet open={rangeOpen} onOpenChange={setRangeOpen} value={range} onApply={(r) => { setRange(r); setRangeOpen(false) }} />
      </TabsContent>
      <TabsContent value="social" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Coming soon
      </TabsContent>
      <TabsContent value="seo">
        <SeoAnalytics />
      </TabsContent>
      <TabsContent value="email" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Coming soon
      </TabsContent>
    </Tabs>
  </div>
}
