"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CalendarDays, ChevronDown, ChevronRight, CircleX, FilePlus, EllipsisVertical, Link2, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { DisconnectDialog } from "@/components/company/plugin-row"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { BottomSheet, SheetAction, SheetActionGroup } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { PRESETS, presetRange, rangeText, RangeSheet, ReportMetrics, useAnalytics, type Range, type Report } from "./report-ui"

type Connection = { connected: boolean; resourceId?: string }

export default function WebsiteAnalyticsPage() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const [connection, setConnection] = useState<Connection | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [range, setRange] = useState<Range>(() => presetRange("30"))
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  const { request, reportsHref, createReport, creating } = useAnalytics()

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true); setError(""); setReport(null)
    try {
      const data = await request(`/api/google/resources?companyId=${encodeURIComponent(company.id)}`)
      const ga = data.connections.find((item: { service: string }) => item.service === "ga4") as Connection
      setConnection(ga)
      setCanManage(data.canManage === true)
      if (ga?.connected && ga.resourceId) setReport(await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&start=${range.start}&end=${range.end}`))
      else setReport(null)
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't load analytics.") }
    finally { setLoading(false) }
  }, [user, request, company.id, range.start, range.end])
  useEffect(() => { void load() }, [load])

  async function disconnect() {
    setBusy(true)
    try {
      await request("/api/google/resources", { method: "DELETE", body: JSON.stringify({ companyId: company.id, service: "ga4" }) })
      setConfirmDisconnect(false)
      toast.success("Site disconnected.")
      await load()
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't disconnect the site.") }
    finally { setBusy(false) }
  }

  const site = (company.website || report?.property || "").replace(/^https?:\/\//, "").replace(/\/$/, "")
  const rangeLabel = range.preset === "custom" ? "Custom range" : PRESETS.find((p) => p.id === range.preset)!.label

  function create() {
    setMenuOpen(false)
    void createReport(range)
  }

  return <div className="mx-auto mt-4 w-full max-w-3xl space-y-4 pb-10">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Website analytics</h1>
        {site && <p className="mt-1 truncate text-base! text-muted-foreground">{site}</p>}
      </div>
      <Button asChild variant="outline"><Link href={reportsHref()}>Reports</Link></Button>
      {report && <button type="button" aria-label="Analytics options" onClick={() => setMenuOpen(true)} className="grid size-12 shrink-0 place-items-center rounded-lg bg-card shadow-sm ring-1 ring-border/60 transition-colors hover:bg-muted max-md:hidden">
        <EllipsisVertical className="size-5" />
      </button>}
      {/* Phones: the same actions go in the shared ⋮ sheet at the top of the page. */}
      {report && <PageActions heading={<PageActionsHeading title={site || "Website"} description={`Google Analytics · ${rangeLabel}`} />}>
        {canManage && <Button variant="ghost" className="md:hidden" disabled={creating || loading} onClick={create}><FilePlus aria-hidden />Create report</Button>}
        <Button variant="ghost" className="md:hidden" onClick={() => void load()}><RefreshCw aria-hidden />Refresh data</Button>
        {canManage && <Button asChild variant="ghost" className="md:hidden"><Link href={sectionHref("plugins")}><Link2 aria-hidden /><span className="flex-1 text-left">Manage connection</span><ChevronRight aria-hidden /></Link></Button>}
        {canManage && <Button variant="ghost" data-destructive className="md:hidden" onClick={() => setConfirmDisconnect(true)}><CircleX aria-hidden />Disconnect site</Button>}
      </PageActions>}
    </div>

    {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}

    {(report || connection?.resourceId) && <button type="button" disabled={loading || creating} onClick={() => setRangeOpen(true)} className="flex w-full items-center gap-4 rounded-lg border bg-card px-5 py-3.5 text-left transition-colors hover:bg-muted/50">
      <CalendarDays className="size-6 shrink-0 text-foreground/70" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-foreground">{rangeLabel}</span>
        <span className="block truncate text-sm text-muted-foreground">{rangeText(range.start, range.end)}</span>
      </span>
      <ChevronDown className="size-5 shrink-0 text-foreground/60" />
    </button>}

    {loading && !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted/60" />
      : !connection?.connected || !connection.resourceId ? <div className="rounded-xl bg-card p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">{canManage ? (connection?.connected ? "Select a website in Plugins." : "Connect Google Analytics in Plugins.") : "Google Analytics is disconnected."}</p>
        {canManage && <Button asChild className="mt-4"><Link href={sectionHref("plugins")}>Plugins</Link></Button>}
      </div>
      : report && <div className={cn("space-y-4 transition-opacity", loading && "pointer-events-none opacity-60")} aria-busy={loading}>
        <ReportMetrics report={report} />
      </div>}

    <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={site || "Website"} description={`Google Analytics · ${rangeLabel}`}>
      <SheetActionGroup>
        {canManage && <SheetAction icon={<FilePlus />} disabled={creating || loading} onClick={create}>Create report</SheetAction>}
        <SheetAction icon={<RefreshCw />} onClick={() => { setMenuOpen(false); void load() }}>Refresh data</SheetAction>
      </SheetActionGroup>
      {canManage && <SheetActionGroup className="mt-3">
        <Link href={sectionHref("plugins")} className="flex min-h-14 w-full items-center gap-4 px-4 text-base transition-colors hover:bg-muted [&_svg]:size-5">
          <Link2 className="text-foreground/70" /><span className="flex-1">Manage connection</span><ChevronRight className="text-foreground/50" />
        </Link>
        <SheetAction destructive icon={<CircleX />} onClick={() => { setMenuOpen(false); setConfirmDisconnect(true) }}>Disconnect site</SheetAction>
      </SheetActionGroup>}
    </BottomSheet>

    <RangeSheet open={rangeOpen} onOpenChange={setRangeOpen} value={range} onApply={(r) => { setRange(r); setRangeOpen(false) }} />

    <DisconnectDialog name="Google Analytics" open={confirmDisconnect} busy={busy} onOpenChange={setConfirmDisconnect} onConfirm={() => void disconnect()}>
      Live analytics will be unavailable until a site is connected.
    </DisconnectDialog>
  </div>
}
