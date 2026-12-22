import { FieldValue } from "firebase-admin/firestore"
import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { canManageTask, postToTask, taskViewer, TASKS } from "@/lib/server/tasks"

/** Turns a task on, pauses it or stops it. This is the only way one starts running by itself, besides asking Gaia to. */
export async function POST(request: NextRequest) {
  const viewer = await taskViewer(request)
  const body = await request.json().catch(() => ({}))
  if (typeof body.projectId !== "string" || !body.projectId || body.projectId.includes("/") || !["in-progress", "on-hold", "done"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid task." }, { status: 400 })
  }
  const { db } = adminServices()
  const ref = db.collection(TASKS).doc(body.projectId)
  if (!viewer || !canManageTask(await ref.get(), viewer)) return NextResponse.json({ error: "Unauthorized." }, { status: 403 })
  const on = body.status === "in-progress"
  const changed = await db.runTransaction(async (transaction) => {
    const task = await transaction.get(ref)
    if (!task.exists) return false
    if (task.get("status") === body.status && (task.get("automation.enabled") === true) === on) return false
    transaction.update(ref, {
      status: body.status,
      "automation.enabled": on,
      ...(on ? { "automation.activeFrom": new Date().toISOString() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    })
    return true
  })
  if (changed) await postToTask(db, ref.id, `status-${Date.now()}`, on ? "Turned on." : body.status === "done" ? "Stopped." : "Paused.", true)
  return NextResponse.json({ ok: true })
}
