import { FieldValue, Timestamp } from "firebase-admin/firestore"
import { after, type NextRequest } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { withLaterMessages } from "@/lib/gaia-later"
import { HOME_CHAT_ID } from "@/lib/gaia-home"
import { validTimeZone } from "@/lib/gaia-later"
import { companyOf, homeRef, markJob, openHome, stateOf, writeMorning } from "@/lib/server/gaia-home"
import { bringOldTasks, companyChats, deliverDue, remindersFor } from "@/lib/server/gaia-tasks"
import { ownRunId, reviveCampaignRuns, stopCampaignRun } from "@/lib/server/campaign-runs"
import { signedInViewer } from "@/lib/server/viewer"

// Work Gaia does at an agreed time can carry on here after the reply.
export const maxDuration = 300

const valid = (value: unknown): value is string =>
  typeof value === "string" && !!value && value === value.trim() && !value.includes("/") && value !== "." && value !== ".."

function row(id: string, data: FirebaseFirestore.DocumentData, ownRun = "") {
  return {
    id, title: data.title || "Previous chat", messages: data.messages ?? [],
    updatedAt: data.updatedAt?.toMillis?.() ?? 0, context: data.context,
    ...(data.jobs ? { jobs: data.jobs } : {}),
    ...(data.task === true ? { task: true } : {}), ...(data.unread === true ? { unread: true } : {}), ...(data.unreadCount ? { unreadCount: data.unreadCount } : {}),
    ...(data.run ? { run: { id: data.run.id, label: data.run.label, ...(ownRun && data.run.campaign === ownRun ? { own: true } : {}), ...(data.run.cards ? { cards: true } : {}), ...(data.run.pictures ? { pictures: true } : {}) } } : {}),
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
    const rows = snapshot.docs.map(chat => row(chat.id, chat.data(), company ? ownRunId(db, companyId) : ""))
    // Their Gaia chat in this company comes along. The platform's own Gaia has none.
    // Its changes are counted apart, as a chat and its news here are saved one after the other.
    if (company) {
      try {
        const firstName = typeof body.firstName === "string" ? body.firstName.trim().slice(0, 60) : ""
        const mine = body.home === true ? await companyOf(db, viewer.data, companyId) : null
        const home = mine ? await openHome(db, viewer.uid, mine, { firstName, timeZone: validTimeZone(body.timeZone) }) : null
        if (mine) after(async () => {
          const { POST: agent } = await import("@/app/api/agent/route")
          await writeMorning(db, agent, viewer.uid, mine.id, { here: true }).catch((error) => console.error("No morning message", error))
        })
        const chat = home && row(HOME_CHAT_ID, home.data() ?? {})
        if (chat && chat.updatedAt > (Number(body.homeSince) || 0)) rows.unshift(chat)
      } catch (error) {
        console.error("Couldn't open the Gaia chat", error)
      }
    }
    return Response.json(rows)
  }
  // What Gaia has agreed to do later in this company, soonest first, for the Library.
  if (action === "scheduled") {
    if (!company) return Response.json([])
    return Response.json((await remindersFor(db, viewer.uid, companyId)).map((item) => ({
      id: item.id, chatId: item.get("chatId"), message: item.get("message") ?? "", at: item.get("at").toMillis(), repeat: item.get("repeat") ?? null,
    })))
  }
  if (!valid(id)) return Response.json({}, { status: 400 })
  if (id === HOME_CHAT_ID) {
    if (!company) return Response.json({}, { status: 400 })
    const home = homeRef(db, viewer.uid, companyId)
    if (action === "read") {
      if ((await home.get()).get("unread")) await home.update({ unread: FieldValue.delete(), unreadCount: FieldValue.delete() })
      return Response.json({})
    }
    if (action !== "save" || !Array.isArray(body.messages)) return Response.json({}, { status: 400 })
    await db.runTransaction(async (transaction) => {
      const saved = (await transaction.get(home)).data()
      if (saved) transaction.update(home, { messages: withLaterMessages(body.messages, saved.messages ?? []).slice(-100), updatedAt: FieldValue.serverTimestamp() })
    })
    return Response.json({})
  }
  if (action === "delete") {
    await chats.doc(id).delete()
    await markJob(db, viewer.uid, companyId, id, null)
    if (company) await Promise.all((await remindersFor(db, viewer.uid, companyId, id)).map(reminder => reminder.ref.delete()))
    return Response.json({})
  }
  if (action === "stop-run") {
    await stopCampaignRun(db, chats.doc(id))
    await markJob(db, viewer.uid, companyId, id, "stopped")
    return Response.json({})
  }
  if (action === "read") {
    const chat = await chats.doc(id).get()
    if (chat.get("unread")) await chat.ref.update({ unread: FieldValue.delete() })
    return Response.json({})
  }
  if (action === "save" && Array.isArray(body.messages) && typeof body.title === "string") {
    const ref = chats.doc(id)
    const fromHome = await db.runTransaction(async (transaction) => {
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
        ...(saved?.fromHome === true ? { fromHome: true } : {}),
      })
      return saved?.fromHome === true && !saved.run
    })
    // They carried on in the chat itself, so its card in the Gaia chat keeps up.
    if (fromHome) await markJob(db, viewer.uid, companyId, id, body.messages.at(-1)?.role === "user" ? "working" : stateOf(body.messages))
    return Response.json({})
  }
  return Response.json({}, { status: 400 })
}
