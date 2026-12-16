import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"


export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Run and Pause: POST { projectId, action } switches an automation on, or off with "end". VisualCNS only. */
export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  if ((await db.collection("users").doc(decoded.uid).get()).get("role") !== "superadmin") {
    return NextResponse.json({ error: "You can't run this automation." }, { status: 403 })
  }

  const body = (await request.json().catch(() => ({}))) as { projectId?: unknown; action?: unknown }
  const projectId = typeof body.projectId === "string" ? body.projectId.trim() : ""
  const automation = projectId && !projectId.includes("/") ? await db.collection("projects").doc(projectId).get() : null
  const companyId = automation?.get("companyId")
  if (!automation?.exists || !companyId) return NextResponse.json({ error: "We couldn't find that automation." }, { status: 404 })
  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(automation.ref)
    const startedAt = current.get("timerStartedAt")
    const at = new Date().toISOString()
    if (body.action !== "end") {
      if (startedAt && current.get("status") === "in-progress") return
      transaction.update(automation.ref, {
        timerStartedAt: at, status: "in-progress",
        // The schedule waits for its next start time instead of catching up on one that has passed.
        ...(current.get("automation") ? { "automation.activeFrom": at } : {}),
      })
      return
    }
    if (!startedAt) return
    const stats = current.get("automationStats") ?? {}
    const number = (stats.runs ?? 0) + 1
    transaction.update(automation.ref, {
      timerStartedAt: null, status: "on-hold",
      automationStats: { ...stats, runs: number, lastRunAt: at },
    })
    transaction.set(db.collection("automationRuns").doc(), {
      companyId, projectId, title: current.get("title") || "Automation",
      number, trigger: "manual", status: "successful",
      summary: "Automation paused.", at,
      durationMs: Math.max(0, Date.now() - Date.parse(startedAt)),
    })
  })
  return NextResponse.json({ ok: true })
}
