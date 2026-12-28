import { FieldValue, Timestamp } from "firebase-admin/firestore"
import { after, type NextRequest } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { withLaterMessages } from "@/lib/gaia-later"
import { bringOldTasks, companyChats, deliverDue, remindersFor } from "@/lib/server/gaia-tasks"
import { reviveCampaignRuns, stopCampaignRun } from "@/lib/server/campaign-runs"
import { signedInViewer } from "@/lib/server/viewer"

// Work Gaia does at an agreed time can carry on here after the reply.
export const maxDuration = 300

const valid = (value: unknown): value is string =>
  typeof value === "string" && !!value && value === value.trim() && !value.includes("/") && value !== "." && value !== ".."

function row(id: string, data: FirebaseFirestore.DocumentData) {
  return {
    id, title: data.title || "Previous chat", messages: data.messages ?? [],
    updatedAt: data.updatedAt?.toMillis?.() ?? 0, context: data.context,
    ...(data.task === true ? { task: true } : {}), ...(data.unread === true ? { unread: true } : {}),
    ...(data.run ? { run: { id: data.run.id, label: data.run.label, ...(data.run.cards ? { cards: true } : {}), ...(data.run.pictures ? { pictures: true } : {}) } } : {}),
  }
}

// Private history is only accessible through this endpoint. Never accept a user id from the client.
export async function POST(request: NextRequest) {
  const viewer = await signedInViewer(request)
  if (!viewer) return Response.json({}, { status: 401 })
  const body = await request.json().catch(() => null)
  const { action, workspace, companyId, id } = body ?? {}
  const platform = workspace === "platform" && companyId === undefined && viewer.superadmin
  const company = workspace === "company" && valid(companyId) && (viewer.superadmin || worksAt(viewer.data, companyId))
  if (!platform && !company) return Response.json({}, { status: 403 })
  const { db } = adminServices()
  if (company && !(await db.collection("organizations").doc(companyId).get()).exists) return Response.json({}, { status: 403 })
  const chats = platform ? db.collection("gaiaHistory").doc(viewer.uid).collection("platform") : companyChats(db, viewer.uid, companyId)

  // Everything, or with "updates" only the chats that changed since the last look.
  if (action === "list" || action === "updates") {
    if (company) {
      const { origin } = new URL(request.url)
      after(() => reviveCampaignRuns(db, origin, viewer.uid).catch((error) => console.error("Couldn't pick up campaign runs", error)))
      try {
        if (action === "list") await bringOldTasks(db, viewer.uid, companyId)
        // Whatever Gaia said it would send by now arrives with the chats.
        const jobIds = await deliverDue(db, { uid: viewer.uid, companyId })
        if (jobIds.length) {
          const { processAgentJobs } = await import("@/lib/server/agent-jobs")
          after(() => processAgentJobs(db, origin, process.env.AGENT_JOB_SECRET || process.env.CRON_SECRET || "", jobIds))
        }
      } catch (error) {
        // The chats still open; this is tried again at the next look.
        console.error("Couldn't bring Gaia's tasks up to date", error)
      }
    }
    const since = action === "updates" ? Number(body.since) || 0 : 0
    const newest = chats.orderBy("updatedAt", "desc")
    const snapshot = await (since ? newest.where("updatedAt", ">", Timestamp.fromMillis(since + 1)) : newest).get()
    return Response.json(snapshot.docs.map(chat => row(chat.id, chat.data())))
  }
  if (!valid(id)) return Response.json({}, { status: 400 })
  if (action === "delete") {
    await chats.doc(id).delete()
    if (company) await Promise.all((await remindersFor(db, viewer.uid, companyId, id)).map(reminder => reminder.ref.delete()))
    return Response.json({})
  }
  if (action === "stop-run") {
    await stopCampaignRun(db, chats.doc(id))
    return Response.json({})
  }
  if (action === "read") {
    const chat = await chats.doc(id).get()
    if (chat.get("unread")) await chat.ref.update({ unread: FieldValue.delete() })
    return Response.json({})
  }
  if (action === "save" && Array.isArray(body.messages) && typeof body.title === "string") {
    const ref = chats.doc(id)
    await db.runTransaction(async (transaction) => {
      const saved = (await transaction.get(ref)).data()
      transaction.set(ref, {
        title: body.title,
        // A page that hasn't seen Gaia's latest message must not save over it.
        messages: withLaterMessages(body.messages, saved?.messages ?? []).slice(-100),
        updatedAt: FieldValue.serverTimestamp(),
        ...(body.context ? { context: body.context } : {}),
        ...(body.task === true || saved?.task === true ? { task: true } : {}),
        ...(saved?.unread === true ? { unread: true } : {}),
        ...(saved?.run ? { run: saved.run } : {}),
      })
    })
    return Response.json({})
  }
  return Response.json({}, { status: 400 })
}
