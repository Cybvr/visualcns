"use client"

import { useEffect, useState } from "react"
import { useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useParams, usePathname, useRouter } from "next/navigation"
import { EllipsisVertical, FileText, Eye, Pencil, Share, Trash2 } from "lucide-react"
import { ShareDialog } from "@/components/dashboard/share-dialog"
import { DEFAULT_REPORT_TITLE, ReportExportPreview, useReportExport } from "../../report-export"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { BottomSheet, SheetAction, SheetActionGroup } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { rangeText, ReportMetrics, useAnalytics, type Report } from "../../report-ui"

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

  const period = report ? rangeText(range.start, range.end) : ""
  const reportTitle = report?.name || DEFAULT_REPORT_TITLE
  const { exporting, downloadReport: exportReport, emailReportsHref, exportFrame } = useReportExport({
    report,
    site,
    title: reportTitle,
  })

  function downloadReport() {
    setMenuOpen(false)
    exportReport()
  }

  function openPanel(next: "preview" | "share") {
    setMenuOpen(false)
    setPanel(next)
  }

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
        <Button variant="ghost" className="md:hidden" disabled={!!exporting} onClick={downloadReport}><FileText />Download PDF</Button>
        <Button variant="ghost" className="md:hidden" onClick={() => openPanel("share")}><Share />Share report</Button>
        {report.canManage && <>
          <Button variant="ghost" className="md:hidden" onClick={rename}><Pencil />Rename</Button>
          <Button variant="ghost" className="md:hidden" data-destructive onClick={remove}><Trash2 />Delete</Button>
        </>}
      </PageActions>
      <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={report.name || site} description={period || ""}>
        <SheetActionGroup>
          <SheetAction icon={<Eye />} onClick={() => openPanel("preview")}>Preview report</SheetAction>
          <SheetAction icon={<FileText />} disabled={!!exporting} onClick={downloadReport}>Download PDF</SheetAction>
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
      <ReportExportPreview
        open={panel === "preview"}
        onOpenChange={open => setPanel(open ? "preview" : null)}
        report={report}
        title={reportTitle}
        site={site}
        emailReportsHref={emailReportsHref}
        busy={Boolean(exporting)}
        onDownload={downloadReport}
      />
      {panel !== "preview" && <ReportMetrics report={report} />}
      {exportFrame}
    </>}
  </div>
}
