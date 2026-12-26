import { NextResponse, type NextRequest } from "next/server"
import { authorizeSocial, socialFailure, SocialRefused } from "@/lib/server/social-api"
import { SITE_ORIGIN } from "@/lib/server/email-branding"
import { renderWebsiteReportPdf } from "@/lib/server/website-report-pdf"
import { POST_COLUMNS, type ReportExtras } from "@/lib/report-extras"
import { MOODS, RECOMMENDATION_KINDS, SENTIMENTS, type Mood, type RecommendationKind, type Sentiment } from "@/lib/sentiment"

export const runtime = "nodejs"

const text = (v: unknown, max = 300) => typeof v === "string" ? v.slice(0, max) : ""
const numbers = (v: unknown) => Array.isArray(v) ? v.slice(0, 10).map(n => Number(n) || 0) : []
const rows = (v: unknown, max: number) => Array.isArray(v)
  ? v.slice(0, max).map(r => ({ label: text(r?.label), value: Number(r?.value) || 0 }))
  : []
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)

const list = (v: unknown, max: number): Record<string, unknown>[] => Array.isArray(v) ? v.slice(0, max).filter(r => r && typeof r === "object") : []

/** The PDF's font only has Latin letters, so other accents are dropped and emoji left out rather than printed as boxes. */
const printable = (v: unknown, max = 300) => text(v, max)
  .replace(/₦\s*/g, "NGN ")
  .replace(/[^\u0020-\u00ff\u2010-\u2026\u20ac\u2212]/gu, c => c.normalize("NFD").replace(/[^\u0020-\u007e]/gu, ""))
  .replace(/\s+/g, " ").trim()

const sentiment = (v: unknown): Sentiment => SENTIMENTS.includes(v as Sentiment) ? v as Sentiment : "neutral"
const size = (v: unknown) => Math.max(0, Number(v) || 0)

function extrasFrom(value: unknown): ReportExtras | undefined {
  if (!value || typeof value !== "object") return undefined
  const { overview, ads, social } = value as { overview?: Record<string, unknown> | null; ads?: Record<string, unknown> | null; social?: Record<string, unknown> | null }
  const chart = overview?.chart && typeof overview.chart === "object" ? overview.chart as Record<string, unknown> : null
  const spent = ads?.numbers && typeof ads.numbers === "object" ? ads.numbers as Record<string, unknown> : null
  return {
    overview: overview ? {
      period: printable(overview.period, 50),
      tone: typeof overview.tone === "string" && overview.tone in MOODS ? overview.tone as Mood : "mixed",
      mood: printable(overview.mood, 50),
      summary: (Array.isArray(overview.summary) ? overview.summary.slice(0, 3) : []).map(v => printable(v, 1500)).filter(Boolean),
      basis: printable(overview.basis, 150),
      bar: list(overview.bar, 3).map(b => ({ sentiment: sentiment(b.sentiment), size: size(b.size), value: printable(b.value, 10), label: printable(b.label, 30), details: [] })),
      chart: chart ? { title: printable(chart.title, 80), note: printable(chart.note, 60), suffix: printable(chart.suffix, 2), points: list(chart.points, 100).map(r => ({ label: printable(r.label, 20), value: size(r.value) })) } : null,
      boxes: list(overview.boxes, 4).map(b => ({ title: printable(b.title, 60), sentiment: sentiment(b.sentiment), rows: list(b.rows, 12).map(r => ({ label: printable(r.label, 60), value: printable(r.value, 12), size: size(r.size) })) })),
      recommendations: list(overview.recommendations, 5).filter(r => RECOMMENDATION_KINDS.includes(r.kind as RecommendationKind)).map(r => ({ kind: r.kind as RecommendationKind, text: printable(r.text, 120), reason: printable(r.reason, 200) })),
    } : null,
    ads: ads && spent ? {
      brand: printable(ads.brand, 80),
      numbers: {
        currency: /^[A-Z]{3}$/.test(text(spent.currency)) ? text(spent.currency) : "",
        spend: size(spent.spend), impressions: size(spent.impressions), clicks: size(spent.clicks), conversions: size(spent.conversions),
        days: size(spent.days), period: size(spent.period),
        daily: list(spent.daily, 100).map(d => ({ date: text(d.date, 10), spend: size(d.spend) })).filter(d => isDate(d.date)),
      },
    } : null,
    social: social ? {
      period: printable(social.period, 50),
      cards: list(social.cards, 20).map(c => ({ title: printable(c.title, 80), stats: list(c.stats, 8).map(s => ({ label: printable(s.label, 50), value: printable(s.value, 40) })) })),
      posts: list(social.posts, 20).map(p => ({ title: printable(p.title, 120) || "Post", values: POST_COLUMNS.map((_, i) => Number(Array.isArray(p.values) ? p.values[i] : 0) || 0) })),
    } : null,
  }
}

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
    const origin = body.emailed === true ? SITE_ORIGIN : request.nextUrl.origin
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
      extras: extrasFrom(body.extras),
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
