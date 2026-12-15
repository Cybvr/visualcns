import { requireAgencyId } from "@/lib/require-agency-id"
import { NextRequest, NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"

export const runtime = "nodejs"
const COLLECTIONS = ["users", "projects", "tasks", "invoices", "contracts", "estimates", "companyDocuments", "documents", "approvals", "comments", "portalProjects", "portalTasks", "portalComments", "campaignPeople", "campaignCreatives", "emailMessages", "emailTemplates", "emailDrafts", "emailLists", "organizations", "settings", "invites", "agencyUsage"]

async function authorize(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) throw new Error("Missing authorization")
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token)
  const user = (await db.collection("users").doc(decoded.uid).get()).data() || {}
  if (user.role !== "superadmin") throw new Error("Admin access required")
  return { db, uid: decoded.uid, role: user.role, agencyId: requireAgencyId(user) }
}

export async function GET(request: NextRequest) {
  try {
    const { db, agencyId: requested } = await authorize(request)
    const data: Record<string, unknown[]> = {}
    for (const name of COLLECTIONS) {
      const snapshot = await db.collection(name).where("agencyId", "==", requested).get()
      data[name] = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    }
    return NextResponse.json({ agencyId: requested, exportedAt: new Date().toISOString(), data })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Export failed" }, { status: 403 }) }
}
