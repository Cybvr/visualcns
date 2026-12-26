import { NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { ga4WebsiteReport } from "@/lib/server/google-marketing"
import { getPlatformSecret } from "@/lib/server/platform-secrets"
import { SITE_ORIGIN, normalizeEmailAddress } from "@/lib/server/email-branding"

import { renderWebsiteReportPdf, type WebsiteReportPdfData } from "@/lib/server/website-report-pdf"
import { buildSentimentReport } from "@/lib/server/sentiment"
import { readSocialNumbers } from "@/lib/server/social-analytics"
import { companyAdAccount, metaAdsConnection, metaAdsNumbers } from "@/lib/server/meta-ads"
import { overviewFrom, socialFrom } from "@/lib/report-extras-view"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  const { db, auth } = adminServices()
  const users = await db.collection("users")
    .select("monthlyAnalyticsCompanyIds", "role", "companyId", "companyIds").get()
  const result = { checked: users.size, sent: 0, failed: 0 }
  const recipients = new Map<string, Map<string, string>>()
  for (const doc of users.docs) {
    const user = doc.data()
    if (!user.role || !Array.isArray(user.monthlyAnalyticsCompanyIds)) continue
    const ids = user.monthlyAnalyticsCompanyIds.filter((id: unknown): id is string =>
      typeof id === "string" && !!id && !id.includes("/") && (user.role === "superadmin" || worksAt(user, id)))
    if (!ids.length) continue
    try {
      const account = await auth.getUser(doc.id)
      if (account.disabled || !account.email) continue
      for (const id of ids) {
        const group = recipients.get(id) ?? new Map<string, string>()
        group.set(doc.id, account.email)
        recipients.set(id, group)
      }
    } catch (error) {
      console.error("Analytics recipient lookup failed", doc.id, error)
      result.failed++
    }
  }
  if (!recipients.size) return NextResponse.json(result)
  const [apiKey, from] = await Promise.all([
    getPlatformSecret("RESEND_API_KEY", process.env.RESEND_API_KEY || ""),
    getPlatformSecret("EMAIL_FROM", process.env.EMAIL_FROM || ""),
  ])
  if (!apiKey || !from) return NextResponse.json({ error: "Email is not configured." }, { status: 500 })

  const now = new Date()
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const start = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10)
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  const period = start.slice(0, 7)
  for (const [companyId, group] of recipients) {
    try {
      const org = (await db.collection("organizations").doc(companyId).get()).data()
      const ga = org?.marketingGoogle?.ga4
      if (!org) continue
      const name = String(org.name || companyId).replace(/[\r\n]/g, " ")
      const link = `${SITE_ORIGIN}/dashboard/${encodeURIComponent(String(org.slug || companyId))}/marketing/analytics`
      const saved = db.collection("organizations").doc(companyId).collection("monthlyMarketingReports").doc(period)
      let data = (await saved.get()).data()?.report as WebsiteReportPdfData | undefined
      if (!data) {
        const days = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1
        const [website, sentiment, social, ads] = await Promise.all([
          ga?.resourceId && ga.refreshToken ? ga4WebsiteReport(companyId, { start, end }) : Promise.resolve(null),
          buildSentimentReport(db, companyId, org, "client", days, { start, end }),
          readSocialNumbers(db, companyId, "client"),
          (async () => {
            const connection = await metaAdsConnection(org)
            if (!connection) return null
            const account = await companyAdAccount(connection.id, String(org.name || ""))
            if (!account) return null
            const before = Math.round((Date.parse(now.toISOString().slice(0, 10)) - Date.parse(end)) / 86_400_000)
            const numbers = await metaAdsNumbers(connection.id, account.id, days, before)
            return numbers.days ? { brand: account.brand, numbers: { ...numbers, period: days } } : null
          })(),
        ])
        if (sentiment.hasData && !sentiment.reading) throw new Error("Monthly summary could not be generated; report was not sent.")
        const overview = overviewFrom(sentiment, days)
        if (overview) overview.period = start + " – " + end
        data = {
          title: "Marketing Report", site: String(ga?.resourceLabel || org.website || name), startDate: start, endDate: end,
          current: website?.current ?? [], previous: website?.previous ?? [], daily: website?.daily ?? [], sources: website?.sources ?? [], pages: website?.pages ?? [],
          extras: { overview, ads, social: socialFrom(social) },
          links: { dashboard: link, emailReports: SITE_ORIGIN + "/dashboard/" + encodeURIComponent(String(org.slug || companyId)) + "/settings/notifications" },
        }
        // Store the completed snapshot before sending, so retries use the same report.
        await saved.set({ report: JSON.parse(JSON.stringify(data)), createdAt: new Date().toISOString() })
      }
      const pdf = await renderWebsiteReportPdf(data)
      const summary = data.extras?.overview?.summary.join("\n\n") || "Your marketing analytics report is attached."
      const text = name + " · " + start + " – " + end + "\n\n" + summary + "\n\nThe attached PDF includes your available website, ads and social results, plus recommendations. Social metrics use the rolling window shown in the report.\n\nAnalytics: " + link
      for (const [uid, to] of group) {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `website-analytics-${companyId}-${uid}-${period}` },
            body: JSON.stringify({ from: normalizeEmailAddress(from), to: [to], subject: `${name} · Marketing report · ${period}`, text, attachments: [{ filename: `marketing-report-${period}.pdf`, content: pdf.toString("base64") }] }), cache: "no-store",
          })
          if (!response.ok) throw new Error(`Email delivery failed: ${response.status}`)
          result.sent++
        } catch (error) {
          console.error("Analytics email failed", companyId, uid, error)
          result.failed++
        }
      }
    } catch (error) {
      console.error("Website analytics report failed", companyId, error)
      result.failed += group.size
    }
  }
  return NextResponse.json(result)
}
