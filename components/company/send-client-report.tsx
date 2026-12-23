"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { DEFAULT_REPORT_TITLE, ReportExportPreview, useReportExport } from "@/app/dashboard/[clientSlug]/marketing/analytics/report-export"
import { presetRange, rangeText, useAnalytics, type Report } from "@/app/dashboard/[clientSlug]/marketing/analytics/report-ui"
import { useReportExtras } from "@/app/dashboard/[clientSlug]/marketing/analytics/use-report-extras"
import { useCompanyPage } from "@/components/company/company-page-context"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { plainTextToEditorHtml } from "@/lib/email-composer"
import { getLastEmailAbout, type EmailMessageRecord } from "@/lib/email-messages"
import { CLIENT_REPORT } from "@/lib/report-extras"

const DAYS = 30

/** An admin checks a company's report for the last 30 days, then emails it to the client. Mount it to open it. */
export function SendClientReport({ email = "", name, onClose }: { email?: string; name?: string; onClose: () => void }) {
  const { company } = useCompanyPage()
  const { request, loadConnection } = useAnalytics()
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState("")
  const [lastSent, setLastSent] = useState<EmailMessageRecord | null>(null)
  const [making, setMaking] = useState(false)
  const [pdf, setPdf] = useState<File | null>(null)

  useEffect(() => {
    let active = true
    const { start, end } = presetRange("30")
    void (async () => {
      const connection = await loadConnection()
      if (!connection.ready) throw new Error(`${company.name} hasn't connected Google Analytics, so there is no report to send yet.`)
      const result = await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&start=${start}&end=${end}`)
      if (active) setReport(result)
    })().catch((error) => { if (active) setError(error instanceof Error ? error.message : "Couldn't load the report.") })
    getLastEmailAbout(CLIENT_REPORT, company.id)
      .then((message) => { if (active) setLastSent(message) })
      .catch((error) => console.error("The last sent report couldn't be read:", error))
    return () => { active = false }
  }, [company.id, company.name, loadConnection, request])

  const { extras: loaded, missed, loading } = useReportExtras(company.id, DAYS, Boolean(report))
  // Drafts waiting to be sent are for whoever runs the marketing, not for the client.
  const extras = useMemo(() => loaded && {
    ...loaded,
    overview: loaded.overview && { ...loaded.overview, recommendations: loaded.overview.recommendations.filter((item) => item.kind !== "email") },
  }, [loaded])

  const site = (company.website || report?.property || "").replace(/^https?:\/\//, "").replace(/\/$/, "")
  const { exporting, createPdf, downloadReport, emailReportsHref } = useReportExport({ report, site, title: DEFAULT_REPORT_TITLE, extras })

  async function writeEmail() {
    if (making) return
    setMaking(true)
    try {
      setPdf(await createPdf(true))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't make the report.")
    } finally {
      setMaking(false)
    }
  }

  if (!report) return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send report</DialogTitle>
          <DialogDescription role={error ? "alert" : "status"} className="flex items-center gap-2">
            {error || <><Loader2 className="size-4 animate-spin" aria-hidden="true" />Getting the last {DAYS} days…</>}
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )

  const period = rangeText(report.startDate, report.endDate)
  if (pdf) return (
    <QuickEmailComposer
      open
      onOpenChange={(open) => { if (!open) onClose() }}
      email={email}
      name={name}
      companyName={company.name}
      initialSubject={`${company.name} marketing report, ${period}`}
      initialBody={plainTextToEditorHtml([
        `Hi ${name?.trim().split(/\s+/)[0] || "there"},`,
        `Here is your marketing report for ${period}.`,
        ...(extras?.overview?.summary ?? []),
        "The full report is attached.",
      ].join("\n\n"))}
      initialAttachments={[pdf]}
      // No companyId: with one, the email would go out under the client's own name and Gmail.
      context={{ companyName: company.name, recipientEmail: email, recipientName: name, documentType: CLIENT_REPORT, documentId: company.id, documentTitle: `Marketing report, ${period}` }}
    />
  )

  const notes = loading ? ["Adding Overview, Ads and Social…"] : [
    ...(missed.length ? [`Couldn't load ${missed.join(" and ")}, so it's left out.`] : []),
    ...(lastSent ? [`Last ${lastSent.status === "scheduled" ? "scheduled" : "sent"} ${new Date(lastSent.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} to ${lastSent.to}`] : []),
  ]
  return (
    <ReportExportPreview
      open
      onOpenChange={(open) => { if (!open) onClose() }}
      report={report}
      title={DEFAULT_REPORT_TITLE}
      site={site}
      emailReportsHref={emailReportsHref}
      busy={exporting || making || loading}
      extras={extras}
      note={notes.join(" ") || undefined}
      onDownload={downloadReport}
      onSend={() => void writeEmail()}
    />
  )
}
