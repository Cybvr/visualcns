"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { Download, EllipsisVertical, Share } from "lucide-react"
import { toast } from "sonner"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { BottomSheet, SheetAction, SheetActionGroup } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { gaDate, iso, number, rangeText, ReportMetrics, useAnalytics, type Report } from "../../report-ui"

export default function ReportPage() {
  const { reportId } = useParams<{ reportId: string }>()
  const { request, api } = useAnalytics()
  const [report, setReport] = useState<(Report & { site: string }) | null>(null)
  const [error, setError] = useState("")
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    let active = true
    setReport(null)
    setError("")
    request(`${api}&id=${encodeURIComponent(reportId)}`)
      .then(data => { if (active) setReport(data) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api, reportId, request])

  const site = report?.site.replace(/^https?:\/\//, "").replace(/\/$/, "") || ""
  const range = { start: report?.startDate || "", end: report?.endDate || "" }

  function summaryRows(): string[][] {
    if (!report) return []
    const [visitors, views, events] = report.current
    return [
      ["Website", site], ["Period", rangeText(range.start, range.end)], [],
      ["Visitors", String(visitors || 0)], ["Page views", String(views || 0)], ["Key events", String(events || 0)], [],
      ["Date", "Visitors"], ...report.daily.map((r) => [gaDate(r.label) ? iso(gaDate(r.label)!) : r.label, String(r.value)]), [],
      ["Source", "Sessions"], ...report.sources.map((r) => [r.label, String(r.value)]), [],
      ["Page", "Views"], ...report.pages.map((r) => [r.label, String(r.value)]),
    ]
  }

  function downloadReport() {
    const csv = summaryRows().map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = Object.assign(document.createElement("a"), { href: url, download: `${site || "website"}-analytics-${range.start}-to-${range.end}.csv` })
    a.click(); URL.revokeObjectURL(url)
    setMenuOpen(false)
  }

  async function shareReport() {
    if (!report) return
    const [visitors, views] = report.current
    const text = `${site} · ${rangeText(range.start, range.end)}\nVisitors: ${number(visitors)}\nPage views: ${number(views)}`
    setMenuOpen(false)
    try {
      if (navigator.share) await navigator.share({ title: `${site} analytics`, text, url: window.location.origin + window.location.pathname })
      else { await navigator.clipboard.writeText(`${text}\n${window.location.origin}${window.location.pathname}`); toast.success("Report copied.") }
    } catch { /* closed by the user */ }
  }

  const period = report && rangeText(range.start, range.end)
  return <div className="mx-auto mt-4 w-full max-w-3xl space-y-4 pb-10">
    {error ? <p role="alert">{error}</p> : !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted" /> : <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{period}</h1>
          <p className="truncate text-muted-foreground">{site}</p>
        </div>
        <Button variant="outline" size="icon" className="max-md:hidden" aria-label="Report options" onClick={() => setMenuOpen(true)}><EllipsisVertical /></Button>
      </div>
      <PageActions heading={<PageActionsHeading title={site} description={period} />}>
        <Button variant="ghost" className="md:hidden" onClick={downloadReport}><Download />Download report</Button>
        <Button variant="ghost" className="md:hidden" onClick={shareReport}><Share />Share report</Button>
      </PageActions>
      <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={site} description={period || ""}>
        <SheetActionGroup>
          <SheetAction icon={<Download />} onClick={downloadReport}>Download report</SheetAction>
          <SheetAction icon={<Share />} onClick={shareReport}>Share report</SheetAction>
        </SheetActionGroup>
      </BottomSheet>
      <ReportMetrics report={report} />
    </>}
  </div>
}
