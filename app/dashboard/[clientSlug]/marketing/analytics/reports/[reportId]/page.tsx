"use client"

import { useEffect, useState } from "react"
import { useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useParams, usePathname, useRouter } from "next/navigation"
import { Download, EllipsisVertical, Eye, Pencil, Share, Trash2 } from "lucide-react"
import { ShareDialog } from "@/components/dashboard/share-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { BottomSheet, SheetAction, SheetActionGroup } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { gaDate, iso, rangeText, ReportMetrics, useAnalytics, type Report } from "../../report-ui"

export default function ReportPage() {
  const { reportId } = useParams<{ reportId: string }>()
  const router = useRouter()
  const pathname = usePathname()
  const dialogs = useItemActionDialogs()
  const { request, api, reportsHref, updateReport } = useAnalytics()
  const [report, setReport] = useState<(Report & { site: string; canManage: boolean }) | null>(null)
  const [error, setError] = useState("")
  const [panel, setPanel] = useState<"preview" | "share" | null>(null)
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

  function openPanel(next: "preview" | "share") {
    setMenuOpen(false)
    setPanel(next)
  }

  const period = report ? rangeText(range.start, range.end) : ""
  const actions = {
    noun: "report",
    name: report?.name || period,
    onRename: async (value: string) => {
      const { name } = await updateReport(reportId, value)
      setReport(current => current && { ...current, name })
    },
    onDelete: async () => {
      await updateReport(reportId)
      router.replace(reportsHref())
    },
  }
  function rename() {
    setMenuOpen(false)
    dialogs?.rename(actions)
  }
  function remove() {
    setMenuOpen(false)
    dialogs?.remove(actions)
  }

  return <div className="mx-auto mt-4 w-full max-w-3xl space-y-4 pb-10">
    {error ? <p role="alert">{error}</p> : !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted" /> : <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold">{actions.name}</h1>
          <p className="truncate text-muted-foreground">{report.name && `${period} · `}{site}</p>
        </div>
        <Button variant="outline" size="icon" className="max-md:hidden" aria-label="Report options" onClick={() => setMenuOpen(true)}><EllipsisVertical /></Button>
      </div>
      <PageActions heading={<PageActionsHeading title={report.name || site} description={period} />}>
        <Button variant="ghost" className="md:hidden" onClick={() => openPanel("preview")}><Eye />Preview report</Button>
        <Button variant="ghost" className="md:hidden" onClick={downloadReport}><Download />Download report</Button>
        <Button variant="ghost" className="md:hidden" onClick={() => openPanel("share")}><Share />Share report</Button>
        {report.canManage && <>
          <Button variant="ghost" className="md:hidden" onClick={rename}><Pencil />Rename</Button>
          <Button variant="ghost" className="md:hidden" data-destructive onClick={remove}><Trash2 />Delete</Button>
        </>}
      </PageActions>
      <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={report.name || site} description={period || ""}>
        <SheetActionGroup>
          <SheetAction icon={<Eye />} onClick={() => openPanel("preview")}>Preview report</SheetAction>
          <SheetAction icon={<Download />} onClick={downloadReport}>Download report</SheetAction>
          <SheetAction icon={<Share />} onClick={() => openPanel("share")}>Share report</SheetAction>
          {report.canManage && <>
            <SheetAction icon={<Pencil />} onClick={rename}>Rename</SheetAction>
            <SheetAction icon={<Trash2 />} destructive onClick={remove}>Delete</SheetAction>
          </>}
        </SheetActionGroup>
      </BottomSheet>
      <ShareDialog
        path={pathname}
        title={report.name || `${site} · ${period}`}
        companyOnly
        showTrigger={false}
        open={panel === "share"}
        onOpenChange={open => setPanel(open ? "share" : null)}
      />
      <Dialog open={panel === "preview"} onOpenChange={open => setPanel(open ? "preview" : null)}>
        <DialogContent className="h-[94dvh] max-w-3xl grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 [&>button]:size-10 [&>button]:top-2 [&>button]:right-2 [&>button]:grid [&>button]:place-items-center">
          <DialogHeader className="min-w-0 border-b p-4 pr-14">
            <DialogTitle className="line-clamp-2 break-words text-2xl">{actions.name}</DialogTitle>
            <DialogDescription className="truncate">{report.name && `${period} · `}{site}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-contain bg-background p-4 sm:p-6" tabIndex={0}>
            <ReportMetrics report={report} />
          </div>
        </DialogContent>
      </Dialog>
      {panel !== "preview" && <ReportMetrics report={report} />}
    </>}
  </div>
}
