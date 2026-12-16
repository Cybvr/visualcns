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
    if (project.get("status") === body.status) return
    const at = new Date().toISOString()
    const automation = project.get("automation")
    transaction.update(ref, {
      status: body.status,
      ...(body.status !== "in-progress" ? { timerStartedAt: null } : {}),
      ...(body.status === "in-progress" && automation ? { automation: { ...automation, activeFrom: at } } : {}),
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
