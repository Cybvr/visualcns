import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { processAgentJobs, queueAutomationRun } from "@/lib/server/automation-runs"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Run now: POST { projectId } runs an automation once, straight away. Also how a waiting run is approved. VisualCNS only. */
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
  if (!automation?.exists || !automation.get("automation")) return NextResponse.json({ error: "We couldn't find that automation." }, { status: 404 })

  // A run waiting for approval is approved by running it now.
  const waiting = await db.collection("automationRuns").where("projectId", "==", projectId).where("status", "==", "waiting").get()
  await Promise.all(waiting.docs.map((doc) => doc.ref.set({ status: "successful", summary: "Approved and run." }, { merge: true })))

  let jobId: string | null
  try {
    jobId = await queueAutomationRun(db, automation, "manual")
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The automation couldn't start." }, { status: 400 })
  }
  const secret = process.env.AGENT_JOB_SECRET || process.env.CRON_SECRET || ""
  if (!secret) return NextResponse.json({ error: "Background runs aren't set up yet." }, { status: 503 })
  const [result] = jobId ? await processAgentJobs(db, new URL(request.url).origin, secret, [jobId]) : []
  return NextResponse.json({ ok: true, status: result?.status ?? "queued" })
}
