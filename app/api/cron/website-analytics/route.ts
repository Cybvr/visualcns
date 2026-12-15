import { NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { ga4WebsiteReport } from "@/lib/server/google-marketing"
import { getAgencySecret } from "@/lib/server/agency-secrets"
import { SITE_ORIGIN, normalizeEmailAddress } from "@/lib/server/email-branding"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  const { db } = adminServices()
  const orgs = await db.collection("organizations").where("websiteAnalyticsEmail.enabled", "==", true).get()
  const period = new Date().toISOString().slice(0, 7)
  const result = { checked: orgs.size, sent: 0, failed: 0 }
  for (const doc of orgs.docs) {
    const org = doc.data()
    const to = String(org.websiteAnalyticsEmail?.email || "").trim()
    const agencyId = String(org.agencyId || "")
    if (!agencyId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { result.failed++; continue }
    try {
      const [report, apiKey, from] = await Promise.all([
        ga4WebsiteReport(doc.id, 30),
        getAgencySecret(agencyId, "RESEND_API_KEY", process.env.RESEND_API_KEY || ""),
        getAgencySecret(agencyId, "EMAIL_FROM", process.env.EMAIL_FROM || ""),
      ])
      if (!apiKey || !from) throw new Error("Email is not configured")
      const name = String(org.name || "Your company").replace(/[\r\n]/g, " ")
      const link = `${SITE_ORIGIN}/dashboard/${encodeURIComponent(String(org.slug || doc.id))}/marketing/analytics`
      const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)
      const text = `Here's how your website did over the last 30 days:\n\nVisitors: ${number(report.current[0])}\nPage views: ${number(report.current[1])}\nKey events: ${number(report.current[2])}\n\nSee your full report: ${link}\n\nVisualCNS`
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `website-analytics-${doc.id}-${period}` },
        body: JSON.stringify({ from: normalizeEmailAddress(from), to: [to], subject: `${name}: your monthly website report`, text }), cache: "no-store",
      })
      if (!response.ok) throw new Error(`Email delivery failed: ${response.status}`)
      result.sent++
    } catch (error) { console.error("Website analytics report failed", doc.id, error); result.failed++ }
  }
  return NextResponse.json(result)
}
