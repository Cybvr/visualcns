import { NextResponse, type NextRequest } from "next/server"
import { adminServices } from "@/lib/firebase-admin"

export async function POST(request: NextRequest) {
  const { auth, db } = adminServices()
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  const user = token ? await auth.verifyIdToken(token).catch(() => null) : null
  if (!user || (await db.collection("users").doc(user.uid).get()).get("role") !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 })
  }
  const body = await request.json().catch(() => ({}))
  if (typeof body.projectId !== "string" || body.projectId.includes("/") || !["in-progress", "on-hold", "done"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid automation." }, { status: 400 })
  }
  const ref = db.collection("projects").doc(body.projectId)
  await db.runTransaction(async (transaction) => {
    const project = await transaction.get(ref)
    if (!project.exists) throw new Error("Automation not found.")
    const automation = project.get("automation")
    const on = body.status === "in-progress"
    // A campaign can be in progress without its task ever having been turned on.
    if (project.get("status") === body.status && (automation?.enabled === true) === on) return
    const at = new Date().toISOString()
    transaction.update(ref, {
      status: body.status,
      ...(body.status !== "in-progress" ? { timerStartedAt: null } : {}),
      ...(on
        ? { automation: { ...automation, notifyUid: automation?.notifyUid || user.uid, enabled: true, activeFrom: at } }
        : automation ? { automation: { ...automation, enabled: false } } : {}),
    })
    transaction.set(db.collection("automationRuns").doc(), {
      companyId: project.get("companyId"), projectId: ref.id,
      title: project.get("title"), number: 0, trigger: "manual",
      status: "successful", event: "status",
      summary: body.status === "in-progress" ? "Automation turned on." : body.status === "done" ? "Automation stopped." : "Automation paused.",
      at, durationMs: 0,
    })
  })
  return NextResponse.json({ ok: true })
}
