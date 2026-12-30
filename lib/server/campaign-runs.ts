import { createHash, randomUUID } from "node:crypto"
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { POST as marketingRoute } from "@/app/api/marketing/route"
import { didLabels, doingLabel, stepSummary } from "@/lib/agent/marketing-trail"
import { LATER_ID } from "@/lib/gaia-later"
import { FLOW_STEPS, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { actAs } from "@/lib/server/acting-user"
import { companyChats } from "@/lib/server/gaia-chats"
import { tellHome } from "@/lib/server/gaia-home"
import { notify } from "@/lib/server/push"

/*
 * A campaign run on the server: one step at a time, each in a request of its own that
 * starts the next, so it goes on with nobody watching. campaignRuns holds one record per
 * campaign; the chat it was asked for in gets each result, and shows what is being done
 * now from its `run`. The browser can't read either: everything goes through the server.
 */

const RUNS = "campaignRuns"
/** A step gets five minutes. Quiet for longer than this means it was cut off. */
const CUT_OFF_MS = 6 * 60_000
/** The longest one step may take. */
const STEP_MS = 270_000
const MAX_MESSAGES = 100
const READY = "Gaia has finished every step. Open the chat to see it."

/** Steps whose results are shown as cards with a picture. */
const PICTURED: Partial<Record<FlowStep, string>> = { social: "Making pictures for the posts", ads: "Making pictures for the ads", articles: "Making pictures for the articles" }
const cards = (step: FlowStep) => PICTURED[step] ? { cards: true } : {}

type StepArgs = { skip?: boolean; website?: string; name?: string; description?: string; keywords?: string[] }
export type CampaignRun = {
  runId: string; uid: string; companyId: string; chatId: string; projectId: string
  /** The page to go back to from the notification. */
  page: string
  step: FlowStep; args: StepArgs; attempt: number
  /** The step itself is done, and its pictures are being made. */
  pictures?: boolean
  status: "running" | "stopping" | "ended"
  /** Changes each time a request takes the run on, so only one ever does. */
  token: string
  beatAt: number
}

const runRef = (db: Firestore, companyId: string, projectId: string) =>
  // The company's first campaign and its own run are the same one.
  db.collection(RUNS).doc(createHash("sha256").update(JSON.stringify([companyId, projectId === `first-${companyId}` ? "" : projectId])).digest("hex"))

/** Which run is the company's own, the one its Home shows. */
export const ownRunId = (db: Firestore, companyId: string) => runRef(db, companyId, "").id

const working = (run: CampaignRun | undefined, now = Date.now()) => Boolean(run && run.status !== "ended" && now - run.beatAt < CUT_OFF_MS)

export async function campaignBusy(db: Firestore, companyId: string, projectId: string) {
  return working((await runRef(db, companyId, projectId).get()).data() as CampaignRun | undefined)
}

export const BUSY = "This campaign is still running. Press Stop first if you want to change it."
export class CampaignBusy extends Error {}

/** Hands the run to a request of its own. That one answers at once and works on afterwards. */
async function handOn(origin: string, id: string, token: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(new URL("/api/marketing/run", origin), {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, token }), signal: AbortSignal.timeout(20_000),
      })
      // 409: an earlier try got through after all.
      if (response.ok || response.status === 409) return true
      console.error("Campaign step not started", response.status)
    } catch (error) {
      console.error("Campaign step not started", error)
    }
  }
  return false
}

export async function startCampaignRun(db: Firestore, origin: string, input: Pick<CampaignRun, "uid" | "companyId" | "chatId" | "projectId" | "page" | "step" | "args"> & { title: string }) {
  const { title, ...rest } = input
  const ref = runRef(db, input.companyId, input.projectId)
  const chatRef = companyChats(db, input.uid, input.companyId).doc(input.chatId)
  const run: CampaignRun = { ...rest, runId: randomUUID(), attempt: 0, status: "running", token: randomUUID(), beatAt: Date.now() }
  const label = doingLabel(input.step, { skip: input.args.skip, website: input.args.website, businessName: input.args.name })
  const same = await db.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as CampaignRun | undefined
    const chat = await transaction.get(chatRef)
    // Work asked for in the Gaia chat has a run too, with no campaign.
    const other = chat.get("run") as { campaign?: string } | undefined
    const elsewhere = other?.campaign && other.campaign !== ref.id ? (await transaction.get(db.collection(RUNS).doc(other.campaign))).data() as CampaignRun | undefined : undefined
    // Asked to carry on with what is still under way here, or was just stopped: it goes on from there.
    const order = (step: FlowStep) => FLOW_STEPS.findIndex((item) => item.key === step)
    if (current && working(current) && current.chatId === input.chatId && chat.exists && !input.args.skip && order(input.step) >= order(current.step)) {
      const now = { id: current.runId, label: current.pictures ? PICTURED[current.step] ?? "" : doingLabel(current.step, {}), ...cards(current.step), ...(current.pictures ? { pictures: true } : {}) }
      transaction.update(ref, { status: "running" })
      transaction.update(chatRef, { run: { campaign: ref.id, ...now }, updatedAt: FieldValue.serverTimestamp() })
      return now
    }
    if (working(current) || working(elsewhere)) throw new CampaignBusy(BUSY)
    transaction.set(ref, run)
    transaction.set(chatRef, {
      run: { campaign: ref.id, id: run.runId, label, ...cards(input.step) }, updatedAt: FieldValue.serverTimestamp(),
      // The chat page saves its own words a moment later.
      ...(chat.exists ? {} : { title, messages: [] }),
    }, { merge: true })
    return null
  })
  if (same) return same
  if (!(await handOn(origin, ref.id, run.token))) {
    await settle(db, ref.id, run.token, { end: true })
    throw new Error("The campaign couldn't be started just now.")
  }
  return { id: run.runId, label, ...cards(input.step) }
}

/** Takes the run on for one step. Null when another request has it, or it is over. */
export async function claimCampaignRun(db: Firestore, id: string, token: string) {
  const ref = db.collection(RUNS).doc(id)
  return db.runTransaction(async (transaction) => {
    const run = (await transaction.get(ref)).data() as CampaignRun | undefined
    if (!run || run.status === "ended" || run.token !== token) return null
    const next = { token: randomUUID(), beatAt: Date.now() }
    transaction.update(ref, next)
    return { ...run, ...next }
  })
}

type Settled = {
  /** What the chat gets for the step. */
  line?: { content: string; trail: { kind: "did" | "failed"; text: string }[]; runStep?: { number: number; title: string; ok: boolean; projectId?: string; more?: boolean }; choices?: { options: string[] } }
  next?: FlowStep
  /** Its pictures are made next. */
  pictures?: boolean
  retry?: boolean
  end?: boolean
}

/** Saves how a step went, in the run and in its chat together. Returns the token for the next one, or "" when the run is over. */
async function settle(db: Firestore, id: string, token: string, result: Settled) {
  const ref = db.collection(RUNS).doc(id)
  return db.runTransaction(async (transaction) => {
    const run = (await transaction.get(ref)).data() as CampaignRun | undefined
    if (!run || run.token !== token || run.status === "ended") return { token: "", told: false }
    const chatRef = companyChats(db, run.uid, run.companyId).doc(run.chatId)
    const chat = (await transaction.get(chatRef)).data()
    const stopped = run.status === "stopping"
    // The chat was deleted, so nobody is waiting for this any more.
    const going = Boolean(chat) && !stopped && !result.end && Boolean(result.next || result.retry || result.pictures)
    const nextToken = randomUUID()
    transaction.update(ref, going
      ? { token: nextToken, beatAt: Date.now(), attempt: result.retry ? run.attempt + 1 : 0, pictures: result.retry ? run.pictures === true : result.pictures === true, ...(result.next ? { step: result.next, args: {} } : {}) }
      : { status: "ended", token: nextToken, beatAt: Date.now() })
    if (!chat) return { token: "", told: false }
    const mine = chat.run?.id === run.runId
    const messages = (chat.messages ?? []) as unknown[]
    // They were told it stopped already, so a step that finished after that just shows its card.
    const line = !result.line || (stopped && !result.line.runStep?.ok) ? null
      : { ...result.line, ...(result.line.runStep ? { runStep: { ...result.line.runStep, more: going || stopped } } : {}) }
    transaction.update(chatRef, {
      ...(line ? { messages: [...messages, { id: `${LATER_ID}run-${nextToken}`, role: "assistant", ...line }].slice(-MAX_MESSAGES) } : {}),
      ...(mine ? { run: going ? { campaign: id, id: run.runId, label: result.pictures ? PICTURED[run.step] : result.next ? doingLabel(result.next, {}) : chat.run.label, ...cards(result.next ?? run.step), ...(result.pictures || (result.retry && run.pictures) ? { pictures: true } : {}) } : FieldValue.delete() } : {}),
      ...(!going && line && !stopped ? { unread: true } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    })
    return { token: going ? nextToken : "", told: !going && Boolean(line) && !stopped }
  })
}

const isEmpty = (step: FlowStep, flow: FlowState) => {
  switch (step) {
    case "research": return false
    case "competitors": return !flow.competitors?.competitors.length
    case "social": return !flow.social?.posts.length
    case "articles": return !flow.articles?.ids.length
    default: return !flow[step]?.length
  }
}

/** Does the step this run is on, then starts the next. */
export async function advanceCampaignRun(db: Firestore, origin: string, id: string, run: CampaignRun) {
  const { step, args, companyId, projectId } = run
  const index = FLOW_STEPS.findIndex((item) => item.key === step)
  const about = { number: index + 1, title: FLOW_STEPS[index].title, ...(projectId ? { projectId } : {}) }
  const { skip, ...given } = args
  let status = 500
  let data: { error?: string; flow?: FlowState } = {}
  // Stopped before this step began, so it isn't started.
  if (run.status === "stopping") {
    await settle(db, id, run.token, { end: true })
    return
  }
  try {
    const work = marketingRoute(actAs(new Request("http://visualcns.local/api/marketing", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...given, action: run.pictures ? "pictures" : skip ? "skip" : "run", ...(run.pictures && run.attempt > 1 ? { none: true } : {}), step, companyId, ...(projectId ? { projectId } : {}) }),
    }), run.uid))
    // Given up on before the server cuts this request off, so it is tried again or said in the chat.
    let timer: ReturnType<typeof setTimeout> | undefined
    const response = await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Took too long")), STEP_MS) })]).finally(() => clearTimeout(timer))
    if (response) {
      status = response.status
      data = await response.json()
    }
  } catch (error) {
    console.error(`Campaign step ${step} failed`, error)
  }

  let settled: { token: string; told: boolean }
  let news = { title: "", body: "" }
  if (status >= 200 && status < 300 && data.flow) {
    const flow = data.flow
    const trail = didLabels(step, flow, Boolean(skip)).map((text) => ({ kind: "did" as const, text }))
    if (!skip && isEmpty(step, flow)) {
      const content = "I didn’t find anything for this step. Try again or skip?"
      news = { title: "Gaia needs you", body: content }
      settled = await settle(db, id, run.token, { end: true, line: { content, trail, runStep: { ...about, ok: false }, choices: { options: ["Try again", "Skip"] } } })
    } else {
      const pictures = !skip && !run.pictures && Boolean(PICTURED[step])
      const next = pictures ? undefined : FLOW_STEPS.find((item) => !flow[item.key])?.key
      news = { title: "Your campaign is ready", body: READY }
      // With its pictures made, the step's card is in the chat already.
      if (run.pictures) settled = await settle(db, id, run.token, { next, ...(next ? {} : { line: { content: "Your campaign is ready.", trail: [] } }) })
      else settled = await settle(db, id, run.token, { next, pictures, line: { content: next || pictures ? stepSummary(step, flow, Boolean(skip)) : "Your campaign is ready.", trail, runStep: { ...about, ok: true } } })
    }
  } else if (status >= 500 && run.attempt < (run.pictures ? 2 : 1)) {
    // Often a slow website or a busy service, so once more before asking.
    settled = await settle(db, id, run.token, { retry: true })
  } else {
    const error = data.error || "That step didn’t finish."
    const ask = status === 402 ? "Tell me to continue when you’re ready."
      : step === "research" ? "Send me another address, or tell me in a sentence what you do and who for."
        : "Try again or skip?"
    const content = `${error} ${ask}`
    news = { title: "Gaia needs you", body: content }
    settled = await settle(db, id, run.token, {
      end: true,
      line: { content, trail: [{ kind: "failed", text: `Couldn’t finish: ${about.title.toLowerCase()}` }], runStep: { ...about, ok: false }, ...(status !== 402 && step !== "research" ? { choices: { options: ["Try again", "Skip"] } } : {}) },
    })
  }
  if (settled.told) await tellHome(db, run, { content: news.body === READY ? "Your campaign is ready." : news.body, state: news.body === READY ? "done" : "needs" }).catch((error) => console.error("Couldn't tell the Gaia chat", error))
  if (settled.told) await notify(db, run.uid, { ...news, companyId: run.companyId, chatId: run.chatId, url: run.page }).catch((error) => console.error("Notification not sent", error))
  // If this doesn't get through, the run is picked up again once it has been quiet for a while.
  if (settled.token) await handOn(origin, id, settled.token)
}

/** Stops a chat's run at once. The step being done now is still saved, and its card shows when it is. */
export async function stopCampaignRun(db: Firestore, chatRef: FirebaseFirestore.DocumentReference) {
  await db.runTransaction(async (transaction) => {
    const chat = await transaction.get(chatRef)
    const current = chat.get("run") as { campaign?: string; id: string; label: string } | undefined
    if (!current) return
    const ref = current.campaign ? db.collection(RUNS).doc(current.campaign) : null
    const run = ref ? (await transaction.get(ref)).data() as CampaignRun | undefined : undefined
    if (ref && run?.runId === current.id && run.status !== "ended") transaction.update(ref, { status: working(run) ? "stopping" : "ended" })
    transaction.update(chatRef, {
      run: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp(),
      messages: [...(chat.get("messages") ?? []), { id: `${LATER_ID}stop-${randomUUID()}`, role: "assistant", content: "Stopped. Say continue to carry on." }].slice(-MAX_MESSAGES),
    })
  })
}

/** Picks up runs that were cut off: one person's when they open the app, or everyone's from the daily check. */
export async function reviveCampaignRuns(db: Firestore, origin: string, uid?: string) {
  const all = db.collection(RUNS)
  const found = await (uid ? all.where("uid", "==", uid) : all.where("status", "in", ["running", "stopping"])).get()
  const now = Date.now()
  for (const item of found.docs) {
    const run = item.data() as CampaignRun
    if (run.status === "ended" || working(run, now)) continue
    if (run.status === "stopping") {
      await settle(db, item.id, run.token, { end: true })
      continue
    }
    // Pictures are given up on rather than asked about.
    if (run.attempt > (run.pictures ? 1 : 0)) {
      const index = FLOW_STEPS.findIndex((step) => step.key === run.step)
      const title = FLOW_STEPS[index].title
      const content = "That step was cut off twice. Try again or skip?"
      const { told } = await settle(db, item.id, run.token, { end: true, line: {
        content, trail: [{ kind: "failed", text: `Couldn’t finish: ${title.toLowerCase()}` }],
        runStep: { number: index + 1, title, ok: false, ...(run.projectId ? { projectId: run.projectId } : {}) }, choices: { options: ["Try again", "Skip"] },
      } })
      if (told) await tellHome(db, run, { content, state: "needs" }).catch((error) => console.error("Couldn't tell the Gaia chat", error))
      continue
    }
    const { token } = await settle(db, item.id, run.token, { retry: true })
    if (token) await handOn(origin, item.id, token)
  }
}
