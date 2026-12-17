import { NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { ga4WebsiteReport } from "@/lib/server/google-marketing"
import { getPlatformSecret } from "@/lib/server/platform-secrets"
import { SITE_ORIGIN, normalizeEmailAddress } from "@/lib/server/email-branding"

export const dynamic = "force-dynamic"
export const maxDuration = 60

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
      if (!org || !ga?.resourceId || !ga.refreshToken) continue
      const report = await ga4WebsiteReport(companyId, { start, end })
      const name = String(org.name || companyId).replace(/[\r\n]/g, " ")
      const link = `${SITE_ORIGIN}/dashboard/${encodeURIComponent(String(org.slug || companyId))}/marketing/analytics`
      const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)
      const text = `${name} · ${start} – ${end}\n\nVisitors: ${number(report.current[0])}\nPage views: ${number(report.current[1])}\nKey events: ${number(report.current[2])}\n\nAnalytics: ${link}`
      for (const [uid, to] of group) {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `website-analytics-${companyId}-${uid}-${period}` },
            body: JSON.stringify({ from: normalizeEmailAddress(from), to: [to], subject: `${name} · Website analytics · ${period}`, text }), cache: "no-store",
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
