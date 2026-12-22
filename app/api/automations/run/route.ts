import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { processAgentJobs, queueAutomationRun } from "@/lib/server/automation-runs"
import { canManageTask, taskViewer, TASKS } from "@/lib/server/tasks"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Run now: POST { projectId } runs a task once, straight away. Also how a waiting run is approved. VisualCNS only. */
export async function POST(request: NextRequest) {
  const viewer = await taskViewer(request)
  if (!viewer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  if (!viewer.superadmin) return NextResponse.json({ error: "You can't run this task." }, { status: 403 })
  const { db } = adminServices()

  const body = (await request.json().catch(() => ({}))) as { projectId?: unknown }
  const projectId = typeof body.projectId === "string" ? body.projectId.trim() : ""
  const automation = projectId && !projectId.includes("/") ? await db.collection(TASKS).doc(projectId).get() : null
  if (!automation || !canManageTask(automation, viewer)) return NextResponse.json({ error: "We couldn't find that task." }, { status: 404 })

  // A run waiting for approval is approved by running it now.
  const waiting = await db.collection("automationRuns").where("projectId", "==", projectId).where("status", "==", "waiting").get()
  await Promise.all(waiting.docs.map((doc) => doc.ref.set({ status: "successful", summary: "Approved and run." }, { merge: true })))

  let jobId: string | null
  try {
    jobId = await queueAutomationRun(db, automation, "manual")
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The task couldn't start." }, { status: 400 })
  }
  const secret = process.env.AGENT_JOB_SECRET || process.env.CRON_SECRET || ""
  if (!secret) return NextResponse.json({ error: "Background runs aren't set up yet." }, { status: 503 })
  const [result] = jobId ? await processAgentJobs(db, new URL(request.url).origin, secret, [jobId]) : []
  return NextResponse.json({ ok: true, status: result?.status ?? "queued" })
}
