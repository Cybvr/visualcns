"use client"

import { useEffect, useId, useState } from "react"
import Link from "next/link"
import { ChartNoAxesColumn, ChevronRight, FileText, Gauge, Layers, Mail, Megaphone, PanelTop, Star } from "lucide-react"
import { SiMeta } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { BrandLockup } from "@/components/brand-lockup"
import { useCompanyPage } from "@/components/company/company-page-context"
import { MetaAdsResults } from "@/components/company/meta-ads-results"
import { companySettingsPath } from "@/components/company/settings-sidebar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { POST_COLUMNS, type ReportExtras, type ReportSocial } from "@/lib/report-extras"
import { number, rangeText, ReportMetrics, type Report } from "./report-ui"
import { MoodLabel, SentimentVisual } from "./sentiment-visual"

export const DEFAULT_REPORT_TITLE = "Marketing Report"

/** The client's own Analytics page, also when an admin opens the report from the admin dashboard. */
function useDashboardHref() {
  const { company, mode, sectionHref } = useCompanyPage()
  return mode === "tabs" ? `/dashboard/${encodeURIComponent(company.slug || company.id)}/marketing/analytics` : sectionHref("analytics")
}

function ReportDashboardLink() {
  const dashboardHref = useDashboardHref()
  return (
    <Link href={dashboardHref} data-report-link className="surface-title inline-flex items-center gap-1 hover:underline">
      View dashboard in Gaia <ChevronRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

function ReportFooterLinks() {
  const dashboardHref = useDashboardHref()
  return (
    <nav aria-label="Report links" className="surface-body flex flex-wrap justify-center gap-x-8 gap-y-2 border-t border-border py-4">
      <Link href={dashboardHref} data-report-link className="hover:underline">View dashboard</Link>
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

export function useReportExport({ report, site, title, extras }: { report: Report | null; site: string; title: string; extras?: ReportExtras | null }) {
  const { company } = useCompanyPage()
  const dashboardHref = useDashboardHref()
  const { user } = useAuth()
  const emailReportsHref = `${companySettingsPath(company)}/notifications`
  const [exporting, setExporting] = useState(false)

  /** Asks the server to build the PDF. `emailed` makes its links point at the live site, wherever it was made. */
  async function createPdf(emailed = false) {
    if (!report) throw new Error("The report isn't ready yet.")
    if (!user) throw new Error("Please sign in again.")
    const token = await user.getIdToken()
    const response = await fetch(`/api/google/website-analytics/reports/pdf?companyId=${encodeURIComponent(company.id)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ report, site, title, extras, emailed, dashboardPath: dashboardHref, emailReportsPath: emailReportsHref }),
    })
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw new Error(data?.error || "Couldn't make the report.")
    }
    const name = (site || "website").replace(/[^\w.-]+/g, "-")
    return new File([await response.blob()], `${name}-marketing-report-${report.startDate}-to-${report.endDate}.pdf`, { type: "application/pdf" })
  }

  /** Makes the PDF, then saves the finished file. */
  async function downloadReport() {
    if (!report || exporting) return
    setExporting(true)
    const toastId = toast.loading("Making PDF…")
    try {
      const file = await createPdf()
      const url = URL.createObjectURL(file)
      const link = document.createElement("a")
      link.href = url
      link.download = file.name
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      toast.success("Report downloaded.", { id: toastId })
    } catch (err) {
      console.error("Report export failed", err)
      toast.error(err instanceof Error ? err.message : "Couldn't download the report.", { id: toastId })
    } finally {
      setExporting(false)
    }
  }

  return { exporting, createPdf, downloadReport, emailReportsHref }
}

const REPORT_SECTIONS = [
  { key: "traffic", label: "Traffic", icon: ChartNoAxesColumn },
  { key: "metrics", label: "Key metrics", icon: Gauge },
  { key: "sources", label: "Sources", icon: Layers },
  { key: "pages", label: "Pages", icon: PanelTop },
] as const

const PART_LINKS = {
  overview: { key: "overview", label: "Overview", icon: Gauge },
  website: { key: "website", label: "Website", icon: PanelTop },
  ads: { key: "ads", label: "Ads", icon: Megaphone },
  social: { key: "social", label: "Social", icon: Layers },
}

export function ReportSectionLinks({ sectionId, extras }: { sectionId: (key: string) => string; extras?: ReportExtras | null }) {
  const links = extras?.overview || extras?.ads || extras?.social
    ? [...(extras.overview ? [PART_LINKS.overview] : []), PART_LINKS.website, ...(extras.ads ? [PART_LINKS.ads] : []), ...(extras.social ? [PART_LINKS.social] : [])]
    : REPORT_SECTIONS
  // One row; on phones it scrolls sideways instead of wrapping.
  return (
    <nav aria-label="Report sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:px-0">
      {links.map(({ key, label, icon: Icon }) => (
        <Button key={key} type="button" size="sm" variant="ghost" className="h-8 shrink-0 gap-1.5 px-2" onClick={() => document.getElementById(sectionId(key))?.scrollIntoView({ block: "start" })}>
          <Icon className="size-4" aria-hidden="true" />{label}
        </Button>
      ))}
    </nav>
  )
}

function PartHeading({ id, title, period }: { id: string; title: string; period: string }) {
  return (
    <div id={id} className="flex items-baseline justify-between gap-3 pt-2">
      <h2 className="text-2xl font-bold text-foreground">{title}</h2>
      <span className="text-sm text-muted-foreground">{period}</span>
    </div>
  )
}

function SocialPart({ social }: { social: ReportSocial }) {
  return <>
    {social.cards.length > 0 && <div className="grid grid-cols-2 gap-3">
      {social.cards.map((card, index) => (
        <section key={index} className="rounded-xl bg-card p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-foreground">{card.title}</h3>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            {card.stats.map((stat) => <div key={stat.label}><dt className="text-sm text-muted-foreground">{stat.label}</dt><dd className="text-2xl font-bold text-foreground tabular-nums">{stat.value}</dd></div>)}
          </dl>
        </section>
      ))}
    </div>}
    {social.posts.length > 0 && <section className="rounded-xl bg-card p-6 shadow-sm">
      <table className="w-full text-sm">
        <thead><tr><th scope="col" className="pb-3 text-left text-xl font-semibold text-foreground">Recent posts</th>{POST_COLUMNS.map((column) => <th key={column} scope="col" className="w-21 pb-3 text-right align-bottom font-normal text-muted-foreground">{column}</th>)}</tr></thead>
        <tbody>{social.posts.map((post, index) => <tr key={index} className="border-t"><td className="py-3 pr-3 break-words">{post.title}</td>{post.values.map((value, n) => <td key={n} className="py-3 text-right font-semibold tabular-nums">{number(value)}</td>)}</tr>)}</tbody>
      </table>
    </section>}
  </>
}

export function ReportExportPreview({ open, onOpenChange, report, title, site, emailReportsHref, busy, onDownload, onSend, extras, note }: {
  /** The Overview, Ads and Social parts. Saved reports only hold website numbers, so they have none. */
  extras?: ReportExtras | null
  /** Shown beside the download button, e.g. while the other parts load. */
  note?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  report: Report
  title: string
  site: string
  emailReportsHref: string
  busy: boolean
  onDownload: () => void
  /** Admins only: goes on to the email. */
  onSend?: () => void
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
              <ReportSectionLinks sectionId={sectionId} extras={extras} />
              <ReportDashboardLink />
            </div>
          </header>
          {extras?.overview && <>
            <PartHeading id={sectionId("overview")} title="Overview" period={extras.overview.period} />
            <section className="rounded-xl bg-card p-6 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3"><h3 className="text-lg font-semibold text-foreground">Summary</h3><MoodLabel view={extras.overview} /></div>
              <SentimentVisual view={extras.overview} />
            </section>
          </>}
          {(extras?.overview || extras?.ads || extras?.social) && <PartHeading id={sectionId("website")} title="Website" period={period} />}
          <ReportMetrics report={report} sectionId={sectionId} exported />
          {extras?.ads && <>
            <PartHeading id={sectionId("ads")} title="Ads" period={`Last ${extras.ads.numbers.period} days`} />
            <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground"><SiMeta className="size-5 shrink-0 text-[#0866FF]" aria-label="Meta Ads" />{extras.ads.brand}</h3>
            <MetaAdsResults numbers={extras.ads.numbers} />
          </>}
          {extras?.social && <>
            <PartHeading id={sectionId("social")} title="Social" period={extras.social.period} />
            <SocialPart social={extras.social} />
          </>}
          <EmailReportsFooter href={emailReportsHref} />
          <ReportFooterLinks />
          </div>
          </div>
        </div>
        <DialogFooter className="flex-row flex-wrap items-center justify-end border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {note && <p role="status" className="mr-auto text-sm text-muted-foreground">{note}</p>}
          <Button type="button" variant={onSend ? "outline" : "default"} disabled={busy} onClick={onDownload}><FileText />Download PDF</Button>
          {onSend && <Button type="button" disabled={busy} onClick={onSend}><Mail />Send to client</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
