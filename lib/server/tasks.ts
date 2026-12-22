import { FieldValue, Timestamp, type DocumentData, type DocumentReference, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore"
import type { NextRequest } from "next/server"

import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"

/*
 * A task is a chat with Gaia plus its settings, kept as one record in
 * agentConversations. It is private to its owner until they share it with the
 * company's team. The browser can't read these records itself: everything goes
 * through /api/tasks, which checks canOpenTask first.
 */

export const TASKS = "agentConversations"
const MAX_MESSAGES = 100

export type TaskViewer = { uid: string; data: DocumentData; superadmin: boolean }

/** Who is asking, or null when they aren't signed in with a finished account. */
export async function taskViewer(request: NextRequest): Promise<TaskViewer | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return null
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) return null
  const data = (await db.collection("users").doc(decoded.uid).get()).data()
  return data?.role ? { uid: decoded.uid, data, superadmin: data.role === "superadmin" } : null
}

export const isTask = (snapshot: DocumentSnapshot) => snapshot.exists && snapshot.get("kind") === "task"

/** The owner always; the company's team and VisualCNS once it is shared. */
export function canOpenTask(task: DocumentSnapshot, viewer: Pick<TaskViewer, "uid" | "data" | "superadmin">) {
  if (!isTask(task)) return false
  if (task.get("ownerUid") === viewer.uid) return true
  return task.get("shared") === true && (viewer.superadmin || worksAt(viewer.data, task.get("companyId")))
}

/** Its owner, or VisualCNS on a task they can open, can change its settings and run it. */
export const canManageTask = (task: DocumentSnapshot, viewer: TaskViewer) => canOpenTask(task, viewer) && (viewer.superadmin || task.get("ownerUid") === viewer.uid)

/** The task as the browser gets it, without its messages. */
export function taskJson(snapshot: DocumentSnapshot, viewer: TaskViewer) {
  const { messages: _messages, kind: _kind, createdAt, updatedAt, ...data } = snapshot.data() ?? {}
  void _messages
  void _kind
  const millis = (value: unknown) => value instanceof Timestamp ? value.toMillis() : 0
  return { ...data, id: snapshot.id, createdAt: millis(createdAt), updatedAt: millis(updatedAt), mine: data.ownerUid === viewer.uid }
}

/** Only fields a chat message may carry, so a record can't be filled with anything else. */
const MESSAGE_FIELDS = ["feedback", "images", "files", "mentions", "form", "plan", "choices", "marketingRun", "steps", "artifacts", "note", "link"]

export type TaskMessage = { id: string; role: "user" | "assistant"; content: string; [key: string]: unknown }

export function cleanMessages(value: unknown): TaskMessage[] {
  if (!Array.isArray(value)) return []
  return value.slice(-MAX_MESSAGES).flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const { id, role, content } = item as Record<string, unknown>
    if ((typeof id !== "string" && typeof id !== "number") || (role !== "user" && role !== "assistant") || typeof content !== "string") return []
    const extras = Object.fromEntries(MESSAGE_FIELDS.filter((key) => (item as Record<string, unknown>)[key] !== undefined).map((key) => [key, (item as Record<string, unknown>)[key]]))
    return [{ ...extras, id: String(id).slice(0, 100), role, content: content.slice(0, 20000) } as TaskMessage]
  })
}

/** What the task wrote itself, which nobody can rewrite. */
const isTaskLine = (id: string) => /^(run|status)-/.test(id)

/**
 * Adds messages, or replaces the ones with the same id, so two people and a run can
 * write to one chat. From a person, each new message is signed with their name, and
 * on anyone else's message only the rating can change.
 */
export async function saveMessages(db: Firestore, ref: DocumentReference, incoming: TaskMessage[], viewer?: TaskViewer) {
  if (!incoming.length) return
  await db.runTransaction(async (transaction) => {
    const task = await transaction.get(ref)
    if (!isTask(task)) return
    const merged = new Map(((task.get("messages") ?? []) as TaskMessage[]).map((message) => [message.id, message]))
    for (const message of incoming) {
      const existing = merged.get(message.id)
      if (!viewer) merged.set(message.id, message)
      else if (existing && (isTaskLine(message.id) || (existing.author as { uid?: string } | undefined)?.uid !== viewer.uid)) {
        const { feedback: _old, ...rest } = existing
        void _old
        merged.set(message.id, { ...rest, ...(message.feedback ? { feedback: message.feedback } : {}) } as TaskMessage)
      } else if (existing || !isTaskLine(message.id)) {
        merged.set(message.id, { ...message, author: { uid: viewer.uid, name: String(viewer.data.displayName || viewer.data.email || "Team member") } })
      }
    }
    transaction.update(ref, { messages: [...merged.values()].slice(-MAX_MESSAGES), updatedAt: FieldValue.serverTimestamp() })
  })
}

/** A line from the task itself, such as how a run went. */
export const postToTask = (db: Firestore, taskId: string, id: string, content: string, note = false) =>
  saveMessages(db, db.collection(TASKS).doc(taskId), [{ id, role: "assistant", content, ...(note ? { note: true } : {}) }])

/** Campaigns have a service or a brief; a task made on the Tasks page has neither. */
const isOldTask = (data: DocumentData) => Boolean(data.automation) && !data.service && !data.brief && data.taskMoved !== true

/**
 * Moves tasks saved among the campaigns into agentConversations, private to
 * whoever looks after them. Keeps the id, so old links work. The old record stays,
 * marked as moved, so this happens once and a deleted task doesn't come back.
 */
export async function moveOldTasks(db: Firestore, projects: DocumentSnapshot[], fallbackOwner = "") {
  for (const project of projects) {
    const data = project.data()
    if (!data || !isOldTask(data) || !data.companyId) continue
    const ownerUid = String(data.automation.notifyUid || data.createdBy || fallbackOwner)
    if (!ownerUid) continue
    // The chat that set it up comes along, when there is one.
    const chats = await db.collection(TASKS).doc(ownerUid).collection("chats").where("context.id", "==", project.id).get()
    const latest = chats.docs.sort((a, b) => (b.get("updatedAt")?.toMillis?.() ?? 0) - (a.get("updatedAt")?.toMillis?.() ?? 0))[0]
    const now = Timestamp.now()
    await db.runTransaction(async (transaction) => {
      const target = db.collection(TASKS).doc(project.id)
      const [current, existing] = [await transaction.get(project.ref), await transaction.get(target)]
      const fresh = current.data()
      if (!fresh || !isOldTask(fresh)) return
      if (!existing.exists) {
        transaction.set(target, {
          kind: "task", ownerUid, shared: false,
          companyId: fresh.companyId, client: fresh.client ?? "",
          title: fresh.title || "Untitled task", description: fresh.description ?? "",
          status: fresh.status ?? "review", isArchived: fresh.isArchived === true,
          automation: fresh.automation, automationStats: fresh.automationStats ?? {},
          messages: cleanMessages(latest?.get("messages")),
          createdAt: fresh.createdAt instanceof Timestamp ? fresh.createdAt : now,
          updatedAt: fresh.updatedAt instanceof Timestamp ? fresh.updatedAt : now,
        })
      }
      transaction.update(project.ref, { taskMoved: true })
    })
  }
}
