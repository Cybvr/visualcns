import { NextResponse, type NextRequest } from "next/server"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"
import { ga4WebsiteReport, googleFailure, readGoogleConnections } from "@/lib/server/google-marketing"
import { readSavedResult, saveResult } from "@/lib/server/saved-results"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId") || ""
    const { db } = await authorizeSocial(request, companyId)
    const start = request.nextUrl.searchParams.get("start")
    const end = request.nextUrl.searchParams.get("end")
    const includeAiReferrals = request.nextUrl.searchParams.get("aiReferrals") === "1"
    if (start || end) {
      const valid = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
      if (!valid(start) || !valid(end)) return NextResponse.json({ error: "Invalid dates." }, { status: 400 })
      const span = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
      if (span < 0) return NextResponse.json({ error: "The start date must be before the end date." }, { status: 400 })
      if (span > 365) return NextResponse.json({ error: "Pick a range of one year or less." }, { status: 400 })
      // A range that has ended is saved. One that includes today is still changing, so it's always read.
      const name = `website-${start}-${end}${includeAiReferrals ? "-ai" : ""}`
      const property = (await readGoogleConnections(companyId)).ga4?.resourceId || ""
      const ended = end! < new Date().toISOString().slice(0, 10)
      if (property && ended && request.nextUrl.searchParams.get("refresh") !== "1") {
        const saved = await readSavedResult<Record<string, unknown>>(db, companyId, name, property)
        if (saved) return NextResponse.json({ ...saved.result, updatedAt: saved.updatedAt })
      }
      const report = await ga4WebsiteReport(companyId, { start: start!, end: end! }, includeAiReferrals)
      const complete = !includeAiReferrals || Boolean(report.aiReferrals)
      const updatedAt = property && ended && complete ? await saveResult(db, companyId, name, property, report) : Date.now()
      return NextResponse.json({ ...report, updatedAt })
    }
    const raw = Number(request.nextUrl.searchParams.get("days") || 30)
    if (raw !== 7 && raw !== 30 && raw !== 90) return NextResponse.json({ error: "Invalid reporting period." }, { status: 400 })
    return NextResponse.json(await ga4WebsiteReport(companyId, raw, includeAiReferrals))
  } catch (error) {
    const social = socialFailure(error)
    if (social.status !== 500) return NextResponse.json(social.body, { status: social.status })
    const failure = googleFailure(error)
    return NextResponse.json(failure.body, { status: failure.status })
  }
}
