"use client"

import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { ChartNoAxesColumn, ChevronRight, FileText, Gauge, Layers, PanelTop, Star } from "lucide-react"
import { toast } from "sonner"

import { BrandLockup } from "@/components/brand-lockup"
import { useCompanyPage } from "@/components/company/company-page-context"
import { companySettingsPath } from "@/components/company/settings-sidebar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { rangeText, ReportMetrics, type Report } from "./report-ui"

export const DEFAULT_REPORT_TITLE = "Marketing Report"

function ReportDashboardLink() {
  const { sectionHref } = useCompanyPage()
  return (
    <Link href={sectionHref("analytics")} data-report-link className="surface-title inline-flex items-center gap-1 hover:underline">
      View dashboard in Gaia <ChevronRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

function ReportFooterLinks() {
  const { sectionHref } = useCompanyPage()
  return (
    <nav aria-label="Report links" className="surface-body flex flex-wrap justify-center gap-x-8 gap-y-2 border-t border-border py-4">
      <Link href={sectionHref("analytics")} data-report-link className="hover:underline">View dashboard</Link>
      <Link href="https://visualcns.com" data-report-link className="hover:underline">visualcns.com</Link>
      <Link href="https://visualcns.com/privacy" data-report-link className="hover:underline">Privacy Policy</Link>
    </nav>
  )
}

function EmailReportsFooter({ href }: { href: string }) {
  return (
    <aside className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-xl bg-primary/10 px-4 py-3 text-foreground">
      <Star className="size-5 shrink-0 fill-current text-primary" aria-hidden="true" />
      <div>
        <h2 className="surface-section-label">Get monthly analytics by email</h2>
        <p className="surface-body">See key trends and performance in one summary.</p>
      </div>
      <Button asChild className="justify-self-start rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
        <Link href={href} data-report-link>Set up email reports</Link>
      </Button>
    </aside>
  )
}

function ReportMasthead({ title, period, site }: { title: string; period: string; site: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <BrandLockup logoSize={28} gapClassName="gap-1.5" wordmarkScale={0.82} wordmarkWeight={600} />
        <div className="min-w-0 border-l border-border pl-4">
          <h2 className="surface-record-title break-words">{title}</h2>
          <p className="surface-body">{period}</p>
        </div>
      </div>
      {site && <span className="surface-body max-w-full break-all">{site}</span>}
    </div>
  )
}

/** True when the snapshot has something drawn on it, not just the white background. */
function hasContent(canvas: HTMLCanvasElement) {
  if (!canvas.width || !canvas.height) return false
  const small = document.createElement("canvas")
  small.width = 100
  small.height = Math.max(1, Math.round(100 * canvas.height / canvas.width))
  const ctx = small.getContext("2d", { willReadFrequently: true })
  if (!ctx) return true
  ctx.drawImage(canvas, 0, 0, small.width, small.height)
  const { data } = ctx.getImageData(0, 0, small.width, small.height)
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) return true
  }
  return false
}

export function useReportExport({ report, site, title }: { report: Report | null; site: string; title: string }) {
  const { company } = useCompanyPage()
  const emailReportsHref = `${companySettingsPath(company)}/notifications`
  const exportRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)

  const start = report?.startDate
  const end = report?.endDate

  /** Draws the report off screen at a fixed width, then saves it as a picture or a PDF. */
  function downloadReport() {
    setExporting(true)
  }

  useEffect(() => {
    if (!exporting || !start || !end) return
    let cancelled = false
    let completed = false
    const toastId = toast.loading("Making PDF…")
    // Give the charts a moment to measure and draw before taking the picture.
    const timer = window.setTimeout(async () => {
      try {
        const node = exportRef.current
        if (!node || cancelled) return
        // Wait for every font and picture, or the snapshot can come out empty.
        await document.fonts.ready
        await Promise.all(Array.from(node.querySelectorAll("img"), img => img.decode().catch(() => undefined)))
        const { toCanvas } = await import("html-to-image")
        // Some browsers (Safari above all) draw an empty first snapshot, so try again until it has content.
        let canvas: HTMLCanvasElement | null = null
        for (let attempt = 0; attempt < 3 && !cancelled; attempt++) {
          const next = await toCanvas(node, { pixelRatio: 2, backgroundColor: "#ffffff" })
          if (hasContent(next)) { canvas = next; break }
        }
        if (cancelled) return
        if (!canvas) throw new Error("Report snapshot came out blank")
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95)
        const fileName = `${site || "website"}-marketing-report-${start}-to-${end}`
        if (cancelled) return
        const { jsPDF } = await import("jspdf")
        if (cancelled) return
        // One page sized to the report, A4 wide, so nothing is cut or split.
        const width = 595, height = Math.round(node.offsetHeight * width / node.offsetWidth)
        const pdf = new jsPDF({ unit: "pt", format: [width, height], orientation: height > width ? "portrait" : "landscape" })
        pdf.setProperties({ title, author: "VisualCNS" })
        pdf.addImage(dataUrl, "JPEG", 0, 0, width, height)
        const frame = node.getBoundingClientRect()
        const scaleX = width / frame.width
        const scaleY = height / frame.height
        for (const link of node.querySelectorAll<HTMLAnchorElement>("[data-report-link]")) {
          const bounds = link.getBoundingClientRect()
          pdf.link((bounds.left - frame.left) * scaleX, (bounds.top - frame.top) * scaleY, bounds.width * scaleX, bounds.height * scaleY, { url: link.href })
        }
        pdf.save(`${fileName}.pdf`)
        toast.success("Report downloaded.", { id: toastId })
      } catch (err) {
        console.error("Report export failed", err)
        if (!cancelled) toast.error("Couldn't download the report.", { id: toastId })
      } finally {
        if (!cancelled) {
          completed = true
          setExporting(false)
        }
      }
    }, 600)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (!completed) toast.dismiss(toastId)
    }
  }, [exporting, site, start, end, title])

  return {
    exporting,
    downloadReport,
    emailReportsHref,
    exportFrame: exporting && report && <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px]">
        <div ref={exportRef} className="light-surface w-[800px] space-y-4 bg-muted/40 p-8">
          <div className="border-b border-border pb-4">
            <ReportMasthead title={title} period={rangeText(report.startDate, report.endDate)} site={site} />
            <div className="mt-3 flex justify-end"><ReportDashboardLink /></div>
          </div>
          <ReportMetrics report={report} />
          <EmailReportsFooter href={emailReportsHref} />
          <ReportFooterLinks />
        </div>
      </div>,
  }
}

const REPORT_SECTIONS = [
  { key: "traffic", label: "Traffic", icon: ChartNoAxesColumn },
  { key: "metrics", label: "Key metrics", icon: Gauge },
  { key: "sources", label: "Sources", icon: Layers },
  { key: "pages", label: "Pages", icon: PanelTop },
] as const

export function ReportSectionLinks({ sectionId }: { sectionId: (key: string) => string }) {
  return (
    <nav aria-label="Report sections" className="flex flex-wrap gap-2">
      {REPORT_SECTIONS.map(({ key, label, icon: Icon }) => (
        <Button key={key} type="button" size="sm" variant="ghost" className="h-8 gap-1.5 px-2" onClick={() => document.getElementById(sectionId(key))?.scrollIntoView({ block: "start" })}>
          <Icon className="size-4" aria-hidden="true" />{label}
        </Button>
      ))}
    </nav>
  )
}

export function ReportExportPreview({ open, onOpenChange, report, title, site, emailReportsHref, busy, onDownload }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  report: Report
  title: string
  site: string
  emailReportsHref: string
  busy: boolean
  onDownload: () => void
}) {
  const id = useId()
  const sectionId = (key: string) => `${id}-${key}`
  const period = rangeText(report.startDate, report.endDate)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ scale: 1, height: 0 })

  useEffect(() => {
    if (!viewport || !sheet) return
    const measure = () => setSize({ scale: Math.min(1, viewport.clientWidth / 800), height: sheet.offsetHeight })
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(sheet)
    measure()
    return () => observer.disconnect()
  }, [viewport, sheet])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[94dvh] max-w-[52rem] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 [&>button]:size-10 [&>button]:top-2 [&>button]:right-2 [&>button]:grid [&>button]:place-items-center">
        <DialogHeader className="min-w-0 border-b p-4 pr-14 text-left">
          <DialogTitle className="surface-title break-words">Preview - {title}</DialogTitle>
          <DialogDescription className="sr-only">{[site, period].filter(Boolean).join(" · ")}</DialogDescription>
        </DialogHeader>
        <div ref={setViewport} className="min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-background" tabIndex={0}>
          <div className="relative mx-auto" style={{ width: 800 * size.scale, height: size.height * size.scale }}>
          <div ref={setSheet} className="absolute inset-x-0 top-0 w-[800px] origin-top-left space-y-4 p-8" style={{ transform: `scale(${size.scale})` }}>
          <header className="space-y-3 border-b border-border pb-3">
            <ReportMasthead title={title} period={period} site={site} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ReportSectionLinks sectionId={sectionId} />
              <ReportDashboardLink />
            </div>
          </header>
          <ReportMetrics report={report} sectionId={sectionId} />
          <EmailReportsFooter href={emailReportsHref} />
          <ReportFooterLinks />
          </div>
          </div>
        </div>
        <DialogFooter className="flex-row flex-wrap justify-end border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" disabled={busy} onClick={onDownload}><FileText />Download PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
