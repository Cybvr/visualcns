import { randomUUID } from "node:crypto"
import { FieldValue, Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore"

import type { AgentMessage } from "@/components/agent/agent-context"
import { readReply, replyPayload, splitStream } from "@/lib/agent/reply"
import { greetingFor, HOME_CHAT_ID, STARTERS, type HomeChatLink, type HomeJob, type HomeJobState } from "@/lib/gaia-home"
import { LATER_ID, localTime, validTimeZone } from "@/lib/gaia-later"
import { NEEDED_STEPS, type FlowState } from "@/lib/marketing-flow"
import { companyChats } from "@/lib/server/gaia-chats"
import { notify } from "@/lib/server/push"

/*
 * The Gaia chat: one lasting chat per person, across every company they work with. Gaia
 * talks there and never works there. Work gets a chat of its own in its company, done on
 * the server, and the Gaia chat is told how it went. gaiaHomes holds the chat, and how
 * each chat it opened is going. The browser can't read it: everything goes through the server.
 */

const HOMES = "gaiaHomes"
const MAX_MESSAGES = 100
const MAX_JOBS = 50
/** Work with no news for longer than this was cut off. The server stops a request at five minutes. */
const CUT_OFF_MS = 6 * 60_000
/** The same thing isn't brought up again for this long. */
const REPEAT_MS = 14 * 86_400_000
const DAY_MS = 86_400_000

export type HomeCompany = { id: string; name: string; slug: string }
type Place = { uid: string; companyId: string; chatId: string }
type WorkRun = { id: string; label: string; at?: number; campaign?: string }

export const homeRef = (db: Firestore, uid: string) => db.collection(HOMES).doc(uid)
const laterId = () => `${LATER_ID}${randomUUID()}`

const companyFrom = (id: string, data: DocumentData | undefined): HomeCompany => ({ id, name: String(data?.name || "Your company"), slug: String(data?.slug || id) })

/** The companies someone works with: all of them for the superadmin. */
export async function companiesOf(db: Firestore, person: DocumentData): Promise<HomeCompany[]> {
  const all = db.collection("organizations")
  if (person.role === "superadmin") return (await all.select("name", "slug").get()).docs.map((item) => companyFrom(item.id, item.data()))
  const ids = [...new Set([person.companyId, ...(Array.isArray(person.companyIds) ? person.companyIds : [])])].filter((id): id is string => typeof id === "string" && Boolean(id) && !id.includes("/"))
  return (await Promise.all(ids.map((id) => all.doc(id).get()))).filter((item) => item.exists).map((item) => companyFrom(item.id, item.data()))
}

/** The newest jobs, so a chat that never ends doesn't outgrow its record. */
const keep = (jobs: Record<string, HomeJob>) => Object.fromEntries(Object.entries(jobs).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_JOBS))

/** Changes the Gaia chat, for someone who has one. */
async function changeHome(db: Firestore, uid: string, change: (home: DocumentData) => DocumentData | null) {
  const ref = homeRef(db, uid)
  await db.runTransaction(async (transaction) => {
    const home = (await transaction.get(ref)).data()
    const next = home && change(home)
    if (next) transaction.update(ref, { ...next, updatedAt: FieldValue.serverTimestamp() })
  })
}

/** Says how a chat went, in the Gaia chat, with a card that opens it. */
export async function tellHome(db: Firestore, { uid, companyId, chatId }: Place, news: { content: string; state: HomeJobState; choices?: AgentMessage["choices"] }) {
  const [company, chat] = await Promise.all([db.collection("organizations").doc(companyId).get(), companyChats(db, uid, companyId).doc(chatId).get()])
  if (!company.exists || !chat.exists) return
  const { name, slug } = companyFrom(companyId, company.data())
  const link: HomeChatLink = { id: chatId, companyId, company: name, slug, title: String(chat.get("title") || "Chat") }
  const words = news.content.trim()
  // The chat has the whole of it; here a line or two is enough.
  const first = (words.split(/\n\s*\n/)[0] || words).slice(0, 300)
  const short = first.endsWith(":") ? `"${link.title}" is ready.` : first
  await changeHome(db, uid, (home) => ({
    messages: [...(home.messages ?? []), { id: laterId(), role: "assistant", at: Date.now(), content: `${name}: ${short}`, chats: [link], ...(news.choices ? { choices: news.choices } : {}) }].slice(-MAX_MESSAGES),
    jobs: keep({ ...home.jobs, [chatId]: { ...link, state: news.state, at: Date.now() } }),
    unread: true, unreadCount: (home.unreadCount ?? 0) + 1,
  }))
}

/** Marks how a chat the Gaia chat opened is going, without saying anything. Null forgets it. */
export async function markJob(db: Firestore, uid: string, chatId: string, state: HomeJobState | null) {
  await changeHome(db, uid, (home) => {
    const job = home.jobs?.[chatId] as HomeJob | undefined
    if (!job || job.state === state) return null
    const { [chatId]: _, ...others } = home.jobs as Record<string, HomeJob>
    return { jobs: state ? { ...others, [chatId]: { ...job, state, at: Date.now() } } : others }
  })
}

const asks = (message: Partial<AgentMessage>) => Boolean(message.choices || message.form || message.plan)
/** How a chat stands, from its last message. */
export const stateOf = (messages: AgentMessage[]): HomeJobState => asks(messages.at(-1) ?? {}) ? "needs" : "done"

export class ChatBusy extends Error {}

/** Opens a chat in a company with its first message, or adds one to a chat already there. Its work starts with doWork. */
export async function giveWork(db: Firestore, uid: string, company: HomeCompany, work: { chatId?: string; title?: string; message: string; images?: string[]; files?: AgentMessage["files"] }) {
  const chatId = work.chatId || randomUUID()
  const ref = companyChats(db, uid, company.id).doc(chatId)
  const run: WorkRun = { id: randomUUID(), label: "Working on it", at: Date.now() }
  const title = await db.runTransaction(async (transaction) => {
    const chat = (await transaction.get(ref)).data()
    if (work.chatId && !chat) throw new Error("That chat is gone. Open a new one.")
    if (chat?.run) throw new ChatBusy("That chat is still working. Try again when it's done.")
    const name = String(chat?.title || work.title || work.message).slice(0, 56)
    transaction.set(ref, {
      title: name, run, fromHome: true, updatedAt: FieldValue.serverTimestamp(),
      messages: [...(chat?.messages ?? []), { id: laterId(), role: "user", at: Date.now(), content: work.message, ...(work.images?.length ? { images: work.images } : {}), ...(work.files?.length ? { files: work.files } : {}) }].slice(-MAX_MESSAGES),
    }, { merge: true })
    return name
  })
  const link: HomeChatLink = { id: chatId, companyId: company.id, company: company.name, slug: company.slug, title }
  await changeHome(db, uid, (home) => ({ jobs: keep({ ...home.jobs, [chatId]: { ...link, state: "working", at: Date.now() } }) }))
  return { link, runId: run.id }
}

type Worker = {
  /** The chat's own route, called as the person who asked. */
  agent: (request: Request) => Promise<Response>
  origin: string
  authorization: string
  uid: string
  /** What the browser sent with the message: their name, clock, page and which Gaia they have. */
  sent: Record<string, unknown>
}

/** Does what was asked in a chat giveWork opened, saves the reply there and says so in the Gaia chat. */
export async function doWork(db: Firestore, worker: Worker, { link, runId }: Awaited<ReturnType<typeof giveWork>>) {
  const { uid } = worker
  const ref = companyChats(db, uid, link.companyId).doc(link.id)
  let reply: ReturnType<typeof readReply> = { message: { content: "Sorry, I couldn't finish that. Ask me to try again." }, labelled: false }
  let failed = true
  try {
    const history = ((await ref.get()).get("messages") ?? []) as AgentMessage[]
    const response = await worker.agent(new Request(`${worker.origin}/api/agent`, {
      method: "POST", headers: { "content-type": "application/json", authorization: worker.authorization },
      body: JSON.stringify({ ...worker.sent, messages: replyPayload(history), companyContext: { id: link.companyId, name: link.company }, conversationId: link.id }),
    }))
    if (response.status === 402) reply.message.content = ((await response.json()) as { error: string }).error
    else if (response.ok && response.body) {
      const decoder = new TextDecoder()
      let raw = ""
      let label = ""
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        raw += decoder.decode(chunk, { stream: true })
        const doing = splitStream(raw).steps.at(-1)
        if (!doing || doing === label) continue
        label = doing
        // Shown in the chat if they open it meanwhile.
        await db.runTransaction(async (transaction) => {
          const run = (await transaction.get(ref)).get("run") as WorkRun | undefined
          if (run?.id === runId) transaction.update(ref, { run: { ...run, label }, updatedAt: FieldValue.serverTimestamp() })
        })
      }
      reply = readReply(raw)
      failed = false
    }
  } catch (error) {
    console.error("Work from the Gaia chat failed", error)
  }

  const saved = await db.runTransaction(async (transaction) => {
    const chat = (await transaction.get(ref)).data()
    const mine = chat?.run?.id === runId
    // Deleted or stopped meanwhile. A campaign it started has taken the run over, and says itself when it's done.
    if (!chat || (!mine && !reply.run)) return false
    transaction.update(ref, {
      messages: [...(chat.messages ?? []), { id: laterId(), role: "assistant", at: Date.now(), ...reply.message }].slice(-MAX_MESSAGES),
      ...(mine ? { run: FieldValue.delete(), unread: true } : {}), updatedAt: FieldValue.serverTimestamp(),
    })
    return mine
  })
  if (!saved) return
  const { content, choices } = reply.message
  const state: HomeJobState = failed || asks(reply.message) ? "needs" : "done"
  await tellHome(db, { uid, companyId: link.companyId, chatId: link.id }, { content, state, choices })
  await notify(db, uid, { title: state === "needs" ? "Gaia needs you" : "Gaia has finished", body: link.title, chatId: link.id, url: `/dashboard/${encodeURIComponent(link.slug)}` }).catch((error) => console.error("Notification not sent", error))
}

/** Work the server was cut off from says so, rather than looking busy for good. */
async function settleCutOff(db: Firestore, uid: string, jobs: Record<string, HomeJob>) {
  const now = Date.now()
  for (const job of Object.values(jobs)) {
    if (job.state !== "working" || now - job.at < CUT_OFF_MS) continue
    const ref = companyChats(db, uid, job.companyId).doc(job.id)
    const content = "I was cut off before I finished. Ask me to try again."
    const found = await db.runTransaction(async (transaction) => {
      const chat = (await transaction.get(ref)).data()
      // A campaign looks after its own run.
      if (chat?.run?.campaign) return "busy"
      if (!chat?.run) return chat ? stateOf(chat.messages ?? []) : null
      transaction.update(ref, {
        run: FieldValue.delete(), unread: true, updatedAt: FieldValue.serverTimestamp(),
        messages: [...(chat.messages ?? []), { id: laterId(), role: "assistant", at: Date.now(), content }].slice(-MAX_MESSAGES),
      })
      return "cut"
    })
    if (found === "cut") await tellHome(db, { uid, companyId: job.companyId, chatId: job.id }, { content, state: "needs" })
    else if (found !== "busy") await markJob(db, uid, job.id, found)
  }
}

type Finding = { key: string; content: string; options: string[] }

/** The most useful thing to bring up, or null. Read from the records alone, so looking costs nothing. */
async function lookAround(db: Firestore, companies: HomeCompany[], told: Record<string, number>, now: number): Promise<Finding | null> {
  const names = new Map(companies.map((company) => [company.id, company.name]))
  const rows = async (name: string, fields: string[]) => {
    const ids = [...names.keys()]
    const groups = Array.from({ length: Math.ceil(ids.length / 30) }, (_, index) => ids.slice(index * 30, index * 30 + 30))
    const found = await Promise.all(groups.map((group) => db.collection(name).where("companyId", "in", group).select("companyId", ...fields).get()))
    return found.flatMap((snapshot) => snapshot.docs)
  }
  const fresh = (key: string) => !(now - (told[key] ?? 0) < REPEAT_MS)
  const [projects, customers, invoices] = await Promise.all([
    rows("marketingProjects", ["title", "status", "flowId"]), rows("customers", ["status", "email", "createdAt"]), rows("invoices", ["status"]),
  ])

  // A campaign left part way.
  const open = projects.filter((item) => item.get("status") === "active" && fresh(`campaign-${item.id}`)).slice(0, 60)
  const flows = open.length ? await db.getAll(...open.map((item) => db.collection("marketingFlows").doc(String(item.get("flowId") || item.id)))) : []
  for (const [index, item] of open.entries()) {
    const flow = flows[index].get("flow") as FlowState | undefined
    const next = NEEDED_STEPS.find((step) => !flow?.[step.key])
    const last = Date.parse(flow?.updatedAt ?? "")
    if (!flow?.research || !next || !(now - last > DAY_MS) || now - last > 60 * DAY_MS) continue
    return { key: `campaign-${item.id}`, content: `${names.get(item.get("companyId"))}: the campaign "${item.get("title")}" stopped part way. The next step is "${next.title.toLowerCase()}". Want me to carry on?`, options: ["Yes, carry on", "Not now"] }
  }

  // New leads this week, by company.
  const leads = new Map<string, number>()
  for (const item of customers) {
    const added = item.get("createdAt") instanceof Timestamp ? item.get("createdAt").toMillis() : 0
    if (item.get("status") !== "customer" && item.get("email") && now - added < 7 * DAY_MS) leads.set(item.get("companyId"), (leads.get(item.get("companyId")) ?? 0) + 1)
  }
  for (const [companyId, count] of [...leads].sort(([, a], [, b]) => b - a)) {
    if (!fresh(`leads-${companyId}`)) continue
    return { key: `leads-${companyId}`, content: `${names.get(companyId)}: ${count === 1 ? "1 new lead was" : `${count} new leads were`} added this week. Want me to draft a first email to ${count === 1 ? "them" : "send them"}?`, options: ["Yes, draft it", "Not now"] }
  }

  const overdue = new Map<string, number>()
  for (const item of invoices) if (item.get("status") === "overdue") overdue.set(item.get("companyId"), (overdue.get(item.get("companyId")) ?? 0) + 1)
  for (const [companyId, count] of overdue) {
    if (!fresh(`overdue-${companyId}`)) continue
    return { key: `overdue-${companyId}`, content: `${names.get(companyId)}: ${count === 1 ? "1 invoice is" : `${count} invoices are`} overdue. Want to see ${count === 1 ? "it" : "them"}?`, options: ["Yes, show me", "Not now"] }
  }
  return null
}

/** Once a day, in the morning or when they next open the app: has a look, and writes only if there is something to say. */
async function checkUp(db: Firestore, uid: string, person: DocumentData, home: DocumentData, here: boolean) {
  const now = Date.now()
  const clock = localTime(now, validTimeZone(home.timeZone))
  const day = clock.slice(0, 10)
  if (home.checkedOn === day || (!here && Number(clock.slice(11, 13)) < 8)) return
  const companies = await companiesOf(db, person)
  const finding = companies.length ? await lookAround(db, companies, home.told ?? {}, now) : null
  let wrote = false
  await changeHome(db, uid, (current) => {
    if (current.checkedOn === day) return null
    wrote = Boolean(finding)
    return {
      checkedOn: day,
      ...(finding ? {
        messages: [...(current.messages ?? []), { id: laterId(), role: "assistant", at: Date.now(), content: finding.content, choices: { options: finding.options } }].slice(-MAX_MESSAGES),
        told: { ...current.told, [finding.key]: now }, unread: true, unreadCount: (current.unreadCount ?? 0) + 1,
      } : {}),
    }
  })
  if (wrote && finding && !here) await notify(db, uid, { title: "Gaia", body: finding.content, chatId: HOME_CHAT_ID, url: `/dashboard/${encodeURIComponent(companies[0].slug)}` }).catch((error) => console.error("Notification not sent", error))
}

/** Someone's Gaia chat, made the first time they open the app, with anything new in it. */
export async function openHome(db: Firestore, uid: string, person: DocumentData, sent: { firstName: string; timeZone: string }) {
  const ref = homeRef(db, uid)
  let home = (await ref.get()).data()
  if (!home) {
    const hello = `Hi${sent.firstName ? ` ${sent.firstName}` : ""}, I'm Gaia. I help run the marketing for your ${(await companiesOf(db, person)).length > 1 ? "companies" : "company"}.\n\nYou can ask me anything here. When there's work to do, I'll open a new chat for it and tell you when it's ready.`
    home = {
      title: "Gaia", timeZone: sent.timeZone, jobs: {}, unread: true, unreadCount: 1, updatedAt: FieldValue.serverTimestamp(),
      messages: [
        { id: laterId(), role: "assistant", at: Date.now(), content: hello, intro: true },
        { id: laterId(), role: "assistant", at: Date.now(), content: greetingFor(Number(localTime(Date.now(), sent.timeZone).slice(11, 13)), "").split("\n\n")[1], intro: true, prompts: STARTERS },
      ],
    }
    // Two pages opened at once make one.
    await ref.create(home).catch(() => undefined)
  } else if (home.timeZone !== sent.timeZone) await ref.update({ timeZone: sent.timeZone })
  try {
    await settleCutOff(db, uid, home.jobs ?? {})
    await checkUp(db, uid, person, { ...home, timeZone: sent.timeZone }, true)
  } catch (error) {
    // The chat still opens; this is tried again next time.
    console.error("Couldn't bring the Gaia chat up to date", error)
  }
  return ref.get()
}

/** Looks around for everyone who has a Gaia chat and hasn't had today's look yet. */
export async function checkUpAll(db: Firestore) {
  for (const home of (await db.collection(HOMES).get()).docs) {
    try {
      const person = (await db.collection("users").doc(home.id).get()).data()
      if (person?.role) await checkUp(db, home.id, person, home.data(), false)
    } catch (error) {
      console.error(`Couldn't look around for ${home.id}`, error)
    }
  }
}

/** What Gaia knows before it answers in the Gaia chat: the companies, and how the chats it opened are going. */
export function homeText(companies: HomeCompany[], openCompanyId: string, jobs: Record<string, HomeJob>) {
  const open = companies.find((company) => company.id === openCompanyId)
  const recent = Object.values(jobs).sort((a, b) => b.at - a.at).slice(0, 20)
  return [
    `Their companies:\n${companies.map((company) => `- ${company.name} (company id ${company.id})`).join("\n")}`,
    open ? `They have ${open.name}'s dashboard open. When they don't say which company and the chat doesn't make it clear, use that one and name it in your reply.` : "",
    recent.length ? `Chats you opened from here, newest first:\n${recent.map((job) => `- "${job.title}" for ${job.company}: ${job.state === "needs" ? "waiting for their answer" : job.state} (chat id ${job.id}, company id ${job.companyId})`).join("\n")}` : "You haven't opened any chats from here yet.",
  ].filter(Boolean).join("\n\n")
}
