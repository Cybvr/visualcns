import { FieldValue } from "firebase-admin/firestore"
import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { canManageTask, canOpenTask, cleanMessages, saveMessages, taskJson, taskViewer, TASKS } from "@/lib/server/tasks"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

/** The task and who is asking. A task they can't open reads the same as one that isn't there. */
async function open(request: NextRequest, context: Context) {
  const viewer = await taskViewer(request)
  if (!viewer) return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) }
  const { id } = await context.params
  const { db } = adminServices()
  const task = await db.collection(TASKS).doc(id).get()
  if (!canOpenTask(task, viewer)) return { error: NextResponse.json({ error: "We couldn't find that task." }, { status: 404 }) }
  return { viewer, db, task }
}

export async function GET(request: NextRequest, context: Context) {
  const found = await open(request, context)
  if (found.error) return found.error
  return NextResponse.json({ task: taskJson(found.task, found.viewer), messages: found.task.get("messages") ?? [] })
}

/** Messages can be added by anyone who can open it; settings by VisualCNS; sharing by its owner. */
export async function PATCH(request: NextRequest, context: Context) {
  const found = await open(request, context)
  if (found.error) return found.error
  const { viewer, db, task } = found
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const denied = NextResponse.json({ error: "You can't change this task." }, { status: 403 })

  const patch: Record<string, unknown> = {}
  if (typeof body.shared === "boolean") {
    if (task.get("ownerUid") !== viewer.uid) return denied
    patch.shared = body.shared
  }
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 200)
  if (typeof body.description === "string") patch.description = body.description.trim().slice(0, 8000)
  if (typeof body.isArchived === "boolean") patch.isArchived = body.isArchived
  if (body.automation && typeof body.automation === "object") {
    // Turning it on or off has its own route, so a settings change never does.
    patch.automation = { ...body.automation, enabled: task.get("automation.enabled") === true, notifyUid: task.get("ownerUid") }
  }
  if (Object.keys(patch).some((key) => key !== "shared") && !canManageTask(task, viewer)) return denied

  if (Object.keys(patch).length) await task.ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() })
  if (body.messages !== undefined) await saveMessages(db, task.ref, cleanMessages(body.messages), viewer)
  return NextResponse.json({ task: taskJson(await task.ref.get(), viewer) })
}

export async function DELETE(request: NextRequest, context: Context) {
  const found = await open(request, context)
  if (found.error) return found.error
  if (found.task.get("ownerUid") !== found.viewer.uid) return NextResponse.json({ error: "Only its owner can delete this task." }, { status: 403 })
  await found.task.ref.delete()
  return NextResponse.json({ ok: true })
}
