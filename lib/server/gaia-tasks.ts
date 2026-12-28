import { FieldValue, Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore"

import { worksAt } from "@/lib/company-membership"
import { LATER_ID, nextTime, type Repeat } from "@/lib/gaia-later"
import { companyChats } from "@/lib/server/gaia-chats"
import { tellHome } from "@/lib/server/gaia-home"

export { companyChats }

/*
 * A task is an ordinary Gaia chat with a Task label. "Later" is Gaia sending a
 * message in that same chat at the agreed time, sometimes after a bit of work.
 * The chat holds the messages; gaiaReminders only holds when the next one is due.
 * The browser can't read either: everything goes through the server.
 */

export const REMINDERS = "gaiaReminders"
const MAX_MESSAGES = 100

type ChatPlace = { uid: string; companyId: string; chatId: string }

export type Reminder = ChatPlace & {
  /** When the next message is due. */
  at: Timestamp
  /** The first time it was set for, on the person's own clock. */
  first: string
  timeZone: string
  repeat: Repeat | null
  /** What Gaia says, or, with work, what it does before it writes. */
  message: string
  work: boolean
}

const chatAt = (db: Firestore, { uid, companyId, chatId }: ChatPlace) => companyChats(db, uid, companyId).doc(chatId)

/** A new message from Gaia at the end of a chat, which marks it unread. */
function withMessage(chat: DocumentData, id: string, content: string) {
  const messages = (chat.messages ?? []) as { id: string }[]
  if (messages.some((message) => message.id === id)) return null
  return {
    messages: [...messages, { id, role: "assistant", content }].slice(-MAX_MESSAGES),
    task: true, unread: true, updatedAt: FieldValue.serverTimestamp(),
  }
}

export async function postToChat(db: Firestore, place: ChatPlace, id: string, content: string) {
  const ref = chatAt(db, place)
  await db.runTransaction(async (transaction) => {
    const chat = (await transaction.get(ref)).data()
    const next = chat && withMessage(chat, id, content)
    if (next) transaction.update(ref, next)
  })
}

/** The person's messages still to come in a company's chats, soonest first. */
export async function remindersFor(db: Firestore, uid: string, companyId: string, chatId?: string) {
  const found = await db.collection(REMINDERS).where("uid", "==", uid).get()
  return found.docs
    .filter((item) => item.get("companyId") === companyId && (!chatId || item.get("chatId") === chatId))
    .sort((a, b) => a.get("at").toMillis() - b.get("at").toMillis())
}

/** What Gaia is asked when a reminder needs work first: the chat so far, then the job. */
function workMessages(chat: DocumentData, message: string) {
  const said = ((chat.messages ?? []) as { role: string; content: string }[])
    .filter((item) => typeof item.content === "string" && item.content.trim())
    .slice(-20)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 4000) }))
  return [...said, { role: "user", content: `(Sent by the app, not typed by the person.) It is the time you agreed in this chat. Do this now: ${message}` }]
}

/** Sends one due message, or queues the work it needs. Claimed in the same step, so two checks can't both send it. */
async function deliver(db: Firestore, id: string, now: number) {
  const ref = db.collection(REMINDERS).doc(id)
  const result = await db.runTransaction(async (transaction): Promise<{ jobId?: string; said?: Reminder } | null> => {
    const reminder = (await transaction.get(ref)).data() as Reminder | undefined
    if (!reminder || reminder.at.toMillis() > now) return null
    const chatRef = chatAt(db, reminder)
    const chat = (await transaction.get(chatRef)).data()
    const person = (await transaction.get(db.collection("users").doc(reminder.uid))).data()
    const company = await transaction.get(db.collection("organizations").doc(reminder.companyId))
    // The chat was deleted, or they have left the company since.
    if (!chat || !company.exists || !person?.role || (person.role !== "superadmin" && !worksAt(person, reminder.companyId))) {
      transaction.delete(ref)
      return null
    }
    const messageId = `${LATER_ID}${id}-${reminder.at.toMillis()}`
    if (reminder.repeat) transaction.update(ref, { at: Timestamp.fromMillis(nextTime(reminder.first, reminder.repeat, reminder.timeZone, now)) })
    else transaction.delete(ref)

    if (!reminder.work) {
      const next = withMessage(chat, messageId, reminder.message)
      if (next) transaction.update(chatRef, next)
      return next ? { said: reminder } : null
    }
    const job = db.collection("agentJobs").doc()
    transaction.set(job, {
      userId: reminder.uid,
      messages: workMessages(chat, reminder.message),
      surface: "platform_dashboard",
      companyContext: { id: reminder.companyId, name: String(company.get("name") || "") },
      chat: { uid: reminder.uid, companyId: reminder.companyId, chatId: reminder.chatId, messageId, ownerCompany: company.get("isOwner") === true },
      status: "queued", attempts: 0, maxAttempts: 2,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    })
    return { jobId: job.id }
  })
  if (result?.said) await tellHome(db, result.said, { content: result.said.message, state: "done" }).catch((error) => console.error("Couldn't tell the Gaia chat", error))
  return result?.jobId ?? null
}

/**
 * Sends every message that is due: one person's while they have the app open, or
 * everyone's from the hourly check. Returns the jobs for the ones that need work first.
 */
export async function deliverDue(db: Firestore, only?: { uid: string; companyId: string }) {
  const now = Date.now()
  const due = only
    ? (await remindersFor(db, only.uid, only.companyId)).filter((item) => item.get("at").toMillis() <= now)
    : (await db.collection(REMINDERS).where("at", "<=", Timestamp.fromMillis(now)).limit(200).get()).docs
  const jobIds: string[] = []
  for (const item of due) {
    try {
      const jobId = await deliver(db, item.id, now)
      if (jobId) jobIds.push(jobId)
    } catch (error) {
      console.error(`Couldn't send Gaia's message ${item.id}`, error)
    }
  }
  return jobIds
}

/**
 * Tasks used to be records of their own, with settings and a schedule. Each becomes a
 * chat once, for its owner. The old record stays, marked, so a deleted chat doesn't come back.
 */
export async function bringOldTasks(db: Firestore, uid: string, companyId: string) {
  const old = await db.collection("agentConversations").where("ownerUid", "==", uid).get()
  for (const item of old.docs) {
    const task = item.data()
    if (task.kind !== "task" || task.companyId !== companyId || task.isArchived === true || task.movedToChat === true) continue
    const ref = companyChats(db, uid, companyId).doc(item.id)
    const saved = Array.isArray(task.messages) ? task.messages : []
    const messages = saved.length ? saved : [{ id: "task", role: "user", content: String(task.description || task.title || "New task") }]
    const scheduled = task.automation?.enabled === true && task.status === "in-progress"
    await db.runTransaction(async (transaction) => {
      const [current, chat] = [await transaction.get(item.ref), await transaction.get(ref)]
      if (current.get("movedToChat") === true) return
      if (!chat.exists) {
        transaction.set(ref, {
          title: String(task.title || "Untitled task"), task: true,
          messages: [
            ...messages,
            ...(scheduled ? [{ id: "task-moved", role: "assistant", content: "I used to do this on a schedule, and that has stopped. Tell me when you'd like it and I'll do it then." }] : []),
          ].slice(-MAX_MESSAGES),
          updatedAt: task.updatedAt instanceof Timestamp ? task.updatedAt : FieldValue.serverTimestamp(),
        })
      }
      transaction.update(item.ref, { movedToChat: true })
    })
  }
}
