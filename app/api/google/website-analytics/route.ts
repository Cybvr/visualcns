import { NextResponse, type NextRequest } from "next/server"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"
import { ga4WebsiteReport, googleFailure } from "@/lib/server/google-marketing"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId") || ""
    await authorizeSocial(request, companyId)
    const start = request.nextUrl.searchParams.get("start")
    const end = request.nextUrl.searchParams.get("end")
    if (start || end) {
      const valid = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
      if (!valid(start) || !valid(end)) return NextResponse.json({ error: "Invalid dates." }, { status: 400 })
      const span = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
      if (span < 0) return NextResponse.json({ error: "The start date must be before the end date." }, { status: 400 })
      if (span > 365) return NextResponse.json({ error: "Pick a range of one year or less." }, { status: 400 })
      return NextResponse.json(await ga4WebsiteReport(companyId, { start: start!, end: end! }))
    }
    const raw = Number(request.nextUrl.searchParams.get("days") || 30)
    if (raw !== 7 && raw !== 30 && raw !== 90) return NextResponse.json({ error: "Invalid reporting period." }, { status: 400 })
    return NextResponse.json(await ga4WebsiteReport(companyId, raw))
  } catch (error) {
    const social = socialFailure(error)
    if (social.status !== 500) return NextResponse.json(social.body, { status: social.status })
    const failure = googleFailure(error)
    return NextResponse.json(failure.body, { status: failure.status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { companyId?: string; email?: string; enabled?: boolean }
    const companyId = typeof body.companyId === "string" ? body.companyId : ""
    const { db } = await authorizeSocial(request, companyId, { managerOnly: true })
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    if (body.enabled && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
    await db.collection("organizations").doc(companyId).set({ websiteAnalyticsEmail: { enabled: body.enabled === true, email } }, { merge: true })
    return NextResponse.json({ ok: true })
  } catch (error) {
    const social = socialFailure(error)
    if (social.status !== 500) return NextResponse.json(social.body, { status: social.status })
    return NextResponse.json({ error: "Couldn't save email settings." }, { status: 500 })
  }
}
