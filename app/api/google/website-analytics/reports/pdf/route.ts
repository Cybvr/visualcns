import { NextResponse, type NextRequest } from "next/server"
import { authorizeSocial, socialFailure, SocialRefused } from "@/lib/server/social-api"
import { renderWebsiteReportPdf } from "@/lib/server/website-report-pdf"

export const runtime = "nodejs"

const text = (v: unknown, max = 300) => typeof v === "string" ? v.slice(0, max) : ""
const numbers = (v: unknown) => Array.isArray(v) ? v.slice(0, 10).map(n => Number(n) || 0) : []
const rows = (v: unknown, max: number) => Array.isArray(v)
  ? v.slice(0, max).map(r => ({ label: text(r?.label), value: Number(r?.value) || 0 }))
  : []
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Builds the marketing report PDF on the server, so it works the same on every phone and computer. */
export async function POST(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId") || ""
    await authorizeSocial(request, companyId)
    const body = await request.json().catch(() => null)
    const report = body?.report
    const startDate = text(report?.startDate, 10)
    const endDate = text(report?.endDate, 10)
    if (!report || !isDate(startDate) || !isDate(endDate)) throw new SocialRefused("Invalid report.", 400)
    // Links point back into this app only.
    const origin = request.nextUrl.origin
    const appLink = (path: unknown) => {
      const value = text(path, 500)
      return value.startsWith("/") && !value.startsWith("//") ? origin + value : origin
    }
    const pdf = await renderWebsiteReportPdf({
      title: text(body.title, 150) || "Marketing Report",
      site: text(body.site, 200),
      startDate,
      endDate,
      current: numbers(report.current),
      previous: numbers(report.previous),
      daily: rows(report.daily, 400),
      sources: rows(report.sources, 50),
      pages: rows(report.pages, 50),
      links: { dashboard: appLink(body.dashboardPath), emailReports: appLink(body.emailReportsPath) },
    })
    return new NextResponse(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" },
    })
  } catch (error) {
    const failure = socialFailure(error)
    return NextResponse.json(failure.body, { status: failure.status })
  }
}
