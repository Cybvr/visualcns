"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CalendarDays, ChevronDown, ChevronRight, EllipsisVertical, Download, Link2 } from "lucide-react"
import { SiGoogleanalytics } from "react-icons/si"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { AnalyticsHeader } from "@/components/company/analytics-header"
import { MetaAdsSetup } from "@/components/company/meta-ads-plugin"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { GoogleBusinessSetup, useSocialReturn } from "@/components/company/social-plugins"
import { SocialAnalytics } from "@/components/company/social-analytics"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

import { AnalyticsSetupCard, PRESETS, presetRange, rangeText, RangeSheet, ReportMetrics, useAnalytics, type AnalyticsConnection, type Range, type Report } from "./report-ui"

import { DEFAULT_REPORT_TITLE, ReportExportPreview, ReportSectionLinks, useReportExport } from "./report-export"
import { useReportExtras } from "./use-report-extras"
import { AiReferrals, type AiReferralData } from "./ai-referrals"
import { SentimentOverview } from "./sentiment-overview"
import { ReportsList } from "./reports-list"

type WebsiteReport = Report & { aiReferrals: AiReferralData | null }

function WebsiteReportExport({ report, site }: { report: Report; site: string }) {
  const [open, setOpen] = useState(false)
  const title = DEFAULT_REPORT_TITLE
  const { company } = useCompanyPage()
  // The Overview covers 7, 30 or 90 days, so the nearest one that fits the website's dates.
  const length = Math.round((Date.parse(report.endDate) - Date.parse(report.startDate)) / 86_400_000) + 1
  const { extras, missed, loading } = useReportExtras(company.id, length <= 7 ? 7 : length <= 31 ? 30 : 90, open)
  const { exporting, downloadReport, emailReportsHref } = useReportExport({ report, site, title, extras })

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}><Download aria-hidden />Export</Button>
      <ReportExportPreview
        open={open}
        onOpenChange={setOpen}
        report={report}
        title={title}
        site={site}
        emailReportsHref={emailReportsHref}
        busy={Boolean(exporting) || loading}
        extras={extras}
        note={loading ? "Adding Overview, Ads and Social…" : missed.length ? `Couldn't load ${missed.join(" and ")}, so it's left out.` : undefined}
        onDownload={downloadReport}
      />
    </>
  )
}

export default function WebsiteAnalyticsPage() {
  const { company, sectionHref } = useCompanyPage()
  const router = useRouter()
  const searchParams = useSearchParams()
  // A sign-in started from a tab comes back to that tab.
  const [tab, setTab] = useState(() => searchParams.get("tab") === "reports" ? "reports" : searchParams.get("metaads") ? "ads" : searchParams.get("social") || searchParams.get("connection") ? "business" : searchParams.get("google") ? "websites" : "overview")
  // Search can open Reports while Stats is already on screen.
  useEffect(() => { if (searchParams.get("tab") === "reports") setTab("reports") }, [searchParams])
  const { pending, clearPending } = useSocialReturn()
  const [listingVersion, setListingVersion] = useState(0)
  const reportId = useId()
  const sectionId = (key: string) => `${reportId}-${key}`
  const { user } = useAuth()
  const [connection, setConnection] = useState<AnalyticsConnection | null>(null)
  const canManage = connection?.canManage === true
  const [report, setReport] = useState<WebsiteReport | null>(null)
  const [range, setRange] = useState<Range>(() => presetRange("30"))
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [rangeOpen, setRangeOpen] = useState(false)

  const { request, loadConnection } = useAnalytics()
  const requestVersion = useRef(0)

  /** Opens the saved report for the dates. With `refresh`, it is read from Google again. */
  const load = useCallback(async (refresh = false) => {
    const version = ++requestVersion.current
    if (!user) { setLoading(false); return }
    setLoading(true); setError(""); if (!refresh) setReport(null)
    try {
      const ga = await loadConnection()
      if (version !== requestVersion.current) return
      setConnection(ga)
      if (ga.ready) {
        const result = await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&start=${range.start}&end=${range.end}&aiReferrals=1${refresh ? "&refresh=1" : ""}`)
        if (version === requestVersion.current) setReport(result)
      }
    } catch (err) {
      if (version === requestVersion.current) setError(err instanceof Error ? err.message : "Couldn't load analytics.")
    } finally {
      if (version === requestVersion.current) setLoading(false)
    }
  }, [user, request, loadConnection, company.id, range.start, range.end])
  useEffect(() => { void load() }, [load])

  const site = (company.website || report?.property || "").replace(/^https?:\/\//, "").replace(/\/$/, "")
  const rangeLabel = range.preset === "custom" ? "Custom range" : PRESETS.find((p) => p.id === range.preset)!.label

  return <div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">
    <PageActions heading={<PageActionsHeading title="Analytics" />}>
      {connection?.ready && canManage && report && !loading && <WebsiteReportExport report={report} site={site} />}
      {connection?.ready && canManage && <>
        <Button asChild variant="ghost" className="md:hidden"><Link href={sectionHref("plugins")}><Link2 aria-hidden /><span className="flex-1 text-left">Manage connection</span><ChevronRight aria-hidden /></Link></Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" className="max-md:hidden md:size-9 md:px-0" aria-label="More options" title="More options">
              <EllipsisVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild><Link href={sectionHref("plugins")}><Link2 aria-hidden />Manage connection</Link></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>}
    </PageActions>
    <Tabs value={tab} onValueChange={setTab} className="gap-0">
      <div className="border-b px-4 sm:px-6 lg:px-8">
      <TabsList variant="line" aria-label="Analytics sections" className="mx-auto flex h-auto! w-full max-w-3xl justify-start gap-5 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>button]:h-10 [&>button]:flex-none [&>button]:px-0 [&>button]:after:bottom-0!">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="websites">Websites</TabsTrigger>
        <TabsTrigger value="ads">Ads</TabsTrigger>
        <TabsTrigger value="business">Business</TabsTrigger>
        <TabsTrigger value="reports">Reports</TabsTrigger>
      </TabsList>
      </div>
      <div className="min-h-[60vh] px-4 pt-5 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl">
      <TabsContent value="overview" forceMount className="data-[state=inactive]:hidden">
        <SentimentOverview companyId={company.id} onConnect={() => router.push(sectionHref("plugins"))} />
      </TabsContent>
      <TabsContent value="websites" className="space-y-4">
        <AnalyticsHeader icon={<SiGoogleanalytics className="size-5 shrink-0 text-[#E37400]" aria-label="Google Analytics" />} title={site || "Website"} refreshing={loading} onRefresh={connection?.ready ? () => void load(true) : undefined}>
          {(report || connection?.ready) && <button type="button" disabled={loading} onClick={() => setRangeOpen(true)} className="flex h-9 min-w-0 items-center gap-2 rounded-lg border bg-card px-3 transition-colors hover:bg-muted/50">
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            <span className="shrink-0 text-foreground">{rangeLabel}</span>
            <span className="truncate text-muted-foreground">{rangeText(range.start, range.end)}</span>
            <ChevronDown className="size-4 shrink-0" aria-hidden />
          </button>}
        </AnalyticsHeader>

        {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-card p-4 text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}

        {loading && !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted/60" />
          : !error && connection && !connection.ready ? <AnalyticsSetupCard connection={connection} request={request} onReady={() => void load()} />
          : report && <div className={cn("space-y-4 transition-opacity", loading && "pointer-events-none opacity-60")} aria-busy={loading}>
            <ReportSectionLinks sectionId={sectionId} />
            <ReportMetrics report={report} sectionId={sectionId} />
            <AiReferrals data={report.aiReferrals} />
          </div>}

        <RangeSheet open={rangeOpen} onOpenChange={setRangeOpen} value={range} onApply={(r) => { setRange(r); setRangeOpen(false) }} />
      </TabsContent>
      <TabsContent value="ads" forceMount className="space-y-3 data-[state=inactive]:hidden">
        {/* Meta Ads first, then the numbers of the accounts the company posts from, when there are any. */}
        <MetaAdsSetup />
        <SocialAnalytics companyId={company.id} only="social" title={false} empty={() => null} />
      </TabsContent>
      <TabsContent value="reports"><ReportsList /></TabsContent>
      <TabsContent value="business" forceMount className="space-y-3 data-[state=inactive]:hidden">
        {/* The Google listing's numbers; until it's connected, a card that connects it right here. */}
        <SocialAnalytics key={listingVersion} companyId={company.id} only="business" title={false} empty={(connected) => connected
          ? <PluginSetupCard plugin="googlebusiness" title="Google Business connected" description="Numbers show here once Google has them" onClick={() => router.push(sectionHref("plugins"))} />
          : <GoogleBusinessSetup companyId={company.id} pending={pending} onDone={() => { clearPending(); setListingVersion((version) => version + 1) }} />} />
      </TabsContent>
      </div>
      </div>
    </Tabs>
  </div>
}
