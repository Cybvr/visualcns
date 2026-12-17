import { NextResponse, type NextRequest } from "next/server"
import { authorizeSocial, socialFailure, SocialRefused } from "@/lib/server/social-api"
import { ga4WebsiteReport, googleFailure } from "@/lib/server/google-marketing"

async function reports(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const companyId = params.get("companyId") || ""
    const { db, role, org } = await authorizeSocial(request, companyId, { managerOnly: request.method !== "GET" })
    const collection = db.collection("organizations").doc(companyId).collection("websiteReports")
    const id = params.get("id")
    if (id !== null) {
      if (!/^[a-zA-Z0-9]{20}$/.test(id)) throw new SocialRefused("Report not found.", 404)
      const ref = collection.doc(id)
      if (request.method === "DELETE") {
        await ref.delete()
        return NextResponse.json({ ok: true })
      }
      if (request.method !== "GET" && request.method !== "PATCH") throw new SocialRefused("Invalid request.", 400)
      const doc = await ref.get()
      if (!doc.exists) throw new SocialRefused("Report not found.", 404)
      if (request.method === "PATCH") {
        const body = await request.json().catch(() => null)
        const name = typeof body?.name === "string" ? body.name.trim() : ""
        if (!name || name.length > 150) throw new SocialRefused("Enter a report name of 1 to 150 characters.", 400)
        await ref.update({ name })
        return NextResponse.json({ name })
      }
      return NextResponse.json({ ...doc.data(), canManage: role === "manager" })
    }
    if (request.method === "GET") {
      const list = await collection.orderBy("createdAt", "desc").select("name", "site", "createdAt", "startDate", "endDate", "current").get()
      return NextResponse.json({ canManage: role === "manager", reports: list.docs.map(doc => ({ id: doc.id, ...doc.data() })) })
    }
    if (request.method !== "POST") throw new SocialRefused("Missing report ID.", 400)
    const start = params.get("start") || ""
    const end = params.get("end") || ""
    const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)
    if (!valid(start) || !valid(end) || start > end || Date.parse(end) - Date.parse(start) > 365 * 86400000) {
      throw new SocialRefused("Select a valid date range of up to 366 days.", 400)
    }
    const report = await ga4WebsiteReport(companyId, { start, end })
    const doc = await collection.add({ ...report, site: org.website || report.property, createdAt: Date.now() })
    return NextResponse.json({ id: doc.id }, { status: 201 })
  } catch (error) {
    const social = socialFailure(error)
    const failure = social.status === 500 ? googleFailure(error) : social
    return NextResponse.json(failure.body, { status: failure.status })
  }
}

export { reports as GET, reports as POST, reports as PATCH, reports as DELETE }
