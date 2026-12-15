import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { invoiceRow, loadSender, runReminderAutomation } from "@/lib/server/reminder-runs"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Run now: POST { projectId } runs one automation straight away. VisualCNS only, like turning one on. */
export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  if ((await db.collection("users").doc(decoded.uid).get()).get("role") !== "superadmin") {
    return NextResponse.json({ error: "You can't run this automation." }, { status: 403 })
  }

  const body = (await request.json().catch(() => ({}))) as { projectId?: unknown }
  const projectId = typeof body.projectId === "string" ? body.projectId.trim() : ""
  const automation = projectId && !projectId.includes("/") ? await db.collection("projects").doc(projectId).get() : null
  const companyId = automation?.get("companyId")
  if (!automation?.exists || !companyId) return NextResponse.json({ error: "We couldn't find that automation." }, { status: 404 })
  if (automation.get("automation.job") !== "invoice-reminders") {
    return NextResponse.json({ error: "This automation can't run yet." }, { status: 400 })
  }

  try {
    const invoices = await db.collection("invoices").where("companyId", "==", companyId).get()
    const { status, summary } = await runReminderAutomation(db, automation, invoices.docs.map(invoiceRow), await loadSender(db), "manual")
    return NextResponse.json({ status, summary })
  } catch (error) {
    console.error("Run now failed", error)
    return NextResponse.json({ error: "The automation couldn't run. Try again." }, { status: 500 })
  }
}
