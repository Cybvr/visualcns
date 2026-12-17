"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useParams, usePathname, useRouter } from "next/navigation"
import { EllipsisVertical, FileText, Image as ImageIcon, Eye, Pencil, Share, Trash2 } from "lucide-react"
import { ShareDialog } from "@/components/dashboard/share-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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

  const exportRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState<"jpeg" | "pdf" | null>(null)

  /** Draws the report off screen at a fixed width, then saves it as a picture or a PDF. */
  async function downloadReport(format: "jpeg" | "pdf") {
    setMenuOpen(false)
    setExporting(format)
  }

  useEffect(() => {
    if (!exporting) return
    let cancelled = false
    const toastId = toast.loading(exporting === "pdf" ? "Making PDF…" : "Making image…")
    // Give the charts a moment to measure and draw before taking the picture.
    const timer = window.setTimeout(async () => {
      try {
        const node = exportRef.current
        if (!node || cancelled) return
        const { toJpeg } = await import("html-to-image")
        const dataUrl = await toJpeg(node, { quality: 0.95, pixelRatio: 2, backgroundColor: "#ffffff" })
        const fileName = `${site || "website"}-analytics-${range.start}-to-${range.end}`
        if (exporting === "jpeg") {
          Object.assign(document.createElement("a"), { href: dataUrl, download: `${fileName}.jpg` }).click()
        } else {
          const { jsPDF } = await import("jspdf")
          // One page sized to the report, A4 wide, so nothing is cut or split.
          const width = 595, height = Math.round(node.offsetHeight * width / node.offsetWidth)
          const pdf = new jsPDF({ unit: "pt", format: [width, height], orientation: height > width ? "portrait" : "landscape" })
          pdf.addImage(dataUrl, "JPEG", 0, 0, width, height)
          pdf.save(`${fileName}.pdf`)
        }
        toast.success("Report downloaded.", { id: toastId })
      } catch (err) {
        console.error("Report export failed", err)
        toast.error("Couldn't download the report.", { id: toastId })
      } finally {
        if (!cancelled) setExporting(null)
      }
    }, 600)
    return () => { cancelled = true; window.clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exporting])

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
        <Button variant="ghost" className="md:hidden" disabled={!!exporting} onClick={() => void downloadReport("pdf")}><FileText />Download PDF</Button>
        <Button variant="ghost" className="md:hidden" disabled={!!exporting} onClick={() => void downloadReport("jpeg")}><ImageIcon />Download image</Button>
        <Button variant="ghost" className="md:hidden" onClick={() => openPanel("share")}><Share />Share report</Button>
        {report.canManage && <>
          <Button variant="ghost" className="md:hidden" onClick={rename}><Pencil />Rename</Button>
          <Button variant="ghost" className="md:hidden" data-destructive onClick={remove}><Trash2 />Delete</Button>
        </>}
      </PageActions>
      <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={report.name || site} description={period || ""}>
        <SheetActionGroup>
          <SheetAction icon={<Eye />} onClick={() => openPanel("preview")}>Preview report</SheetAction>
          <SheetAction icon={<FileText />} disabled={!!exporting} onClick={() => void downloadReport("pdf")}>Download PDF</SheetAction>
          <SheetAction icon={<ImageIcon />} disabled={!!exporting} onClick={() => void downloadReport("jpeg")}>Download image</SheetAction>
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
      {exporting && <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px]">
        <div ref={exportRef} className="light-surface w-[800px] space-y-4 bg-muted/40 p-8">
          <div className="pb-2">
            <div className="text-3xl font-bold text-foreground">{actions.name}</div>
            <div className="mt-1 text-base text-muted-foreground">{report.name && `${period} · `}{site} · Google Analytics</div>
          </div>
          <ReportMetrics report={report} />
        </div>
      </div>}
    </>}
  </div>
}
