import { FieldValue } from "firebase-admin/firestore"
import { NextResponse, type NextRequest } from "next/server"

import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"
import { canOpenTask, moveOldTasks, taskJson, taskViewer, TASKS } from "@/lib/server/tasks"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** A company's tasks: your own, and the ones shared with its team. */
export async function GET(request: NextRequest) {
  const viewer = await taskViewer(request)
  if (!viewer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
  if (!companyId || !(viewer.superadmin || worksAt(viewer.data, companyId))) return NextResponse.json({ error: "You can't see these tasks." }, { status: 403 })
  const { db } = adminServices()
  try {
    const old = await db.collection("projects").where("companyId", "==", companyId).get()
    await moveOldTasks(db, old.docs, viewer.superadmin ? viewer.uid : "")
  } catch (error) {
    // The rest of the list still opens; the move is tried again next time.
    console.error("Couldn't move older tasks", error)
  }
  const found = await db.collection(TASKS).where("companyId", "==", companyId).get()
  return NextResponse.json({ tasks: found.docs.filter((task) => canOpenTask(task, viewer)).map((task) => taskJson(task, viewer)) })
}

/** Makes a task: private to whoever makes it, and switched off. */
export async function POST(request: NextRequest) {
  const viewer = await taskViewer(request)
  if (!viewer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
  if (!companyId || companyId.includes("/")) return NextResponse.json({ error: "Choose a company first." }, { status: 400 })
  if (!(viewer.superadmin || worksAt(viewer.data, companyId))) return NextResponse.json({ error: "You can't make tasks here." }, { status: 403 })
  const { db } = adminServices()
  const company = await db.collection("organizations").doc(companyId).get()
  if (!company.exists) return NextResponse.json({ error: "We couldn't find that company." }, { status: 404 })
  const automation = body.automation && typeof body.automation === "object" ? body.automation : { content: { type: "everything" } }
  const ref = db.collection(TASKS).doc()
  await ref.set({
    kind: "task", ownerUid: viewer.uid, shared: false,
    companyId, client: String(company.get("name") || ""),
    title: (typeof body.title === "string" && body.title.trim().slice(0, 200)) || "New task",
    description: typeof body.description === "string" ? body.description.trim().slice(0, 8000) : "",
    status: "review", isArchived: false,
    automation: { ...automation, enabled: false, notifyUid: viewer.uid }, automationStats: {},
    messages: [],
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  })
  return NextResponse.json({ task: taskJson(await ref.get(), viewer) })
}
