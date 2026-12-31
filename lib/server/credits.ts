import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, type MarketingProject } from "@/lib/marketing-projects"
import type { PlanLimits } from "@/lib/plans"
import { planAccess, usageLimits, type planLimits } from "@/lib/subscription"
import { resetsIn, SESSION_MS, WEEK_MS } from "@/lib/usage-limits"

/**
 * AI limits, leads and project limits. Every company has a 5-hour and a weekly limit
 * (usageLimits), each starting at its first use, kept in creditUsage/{companyId}_limits.
 * Leads are counted by calendar month in creditUsage/{companyId}_{YYYY-MM}. Both server only.
 * Bought credits sit in creditBalance/{companyId}.extra, are used once a limit is
 * reached, and don't expire. Work is charged by its real AI cost (lib/server/ai-meter.ts).
 */

type Billing = Parameters<typeof planLimits>[0]
type Transaction = FirebaseFirestore.Transaction

/** When this month's leads start again. */
export function leadsResetAt(now = Date.now()) {
  const date = new Date(now)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
}

const usageRef = (db: Firestore, companyId: string) => db.collection("creditUsage").doc(`${companyId}_${new Date().toISOString().slice(0, 7)}`)
const limitsRef = (db: Firestore, companyId: string) => db.collection("creditUsage").doc(`${companyId}_limits`)
const balanceRef = (db: Firestore, companyId: string) => db.collection("creditBalance").doc(companyId)

/** Marks balances and orders counted in today's credits. */
export const CREDIT_UNIT = 2
/** Credits sold before then cost 20 times more each ($10 bought 125, now 2,500), so each is worth 20 now. */
const OLD_CREDIT = 20

type Counted = { unit?: number } | undefined
/** Credits in today's unit, whichever one the document was saved in. */
const inToday = (doc: Counted, amount: unknown) => Math.max(0, Number(amount || 0)) * (doc?.unit === CREDIT_UNIT ? 1 : OLD_CREDIT)

async function billingOf(db: Firestore, companyId: string) {
  return (await db.collection("visitorBilling").doc(companyId).get()).data() as Billing
}

/** Leads found this month. */
export async function leadsUsed(db: Firestore, companyId: string) {
  return Number((await usageRef(db, companyId).get()).data()?.leads || 0)
}

/** Starts the AI limits and this month's leads from nothing, for a trial that begins again. */
export function clearUsage(tx: Transaction, db: Firestore, companyId: string) {
  tx.set(limitsRef(db, companyId), { session: FieldValue.delete(), week: FieldValue.delete() }, { merge: true })
  tx.set(usageRef(db, companyId), { leads: 0 }, { merge: true })
}

/** What was used since `startedAt`. Over once its time is up, and the next use starts another. */
type Period = { startedAt: number; used: number }
type Used = { session?: Period; week?: Period } | undefined
const running = (period: Period | undefined, length: number, now: number) => period && now < period.startedAt + length ? period : null

/** Where a company stands against its limits. */
function standing(billing: Billing, used: Used, extra: number, now = Date.now()) {
  const limits = usageLimits(billing, now)
  const session = running(used?.session, SESSION_MS, now)
  const week = running(used?.week, WEEK_MS, now)
  const sessionLeft = limits.session === null ? Infinity : Math.max(0, limits.session - (session?.used ?? 0))
  const weekLeft = Math.max(0, limits.week - (week?.used ?? 0))
  const planLeft = Math.min(sessionLeft, weekLeft)
  return { limits, session, week, sessionLeft, weekLeft, planLeft, extra, left: planLeft + extra }
}
type Standing = ReturnType<typeof standing>

/** Why work that needs this many credits can't start, or "" when it can. */
function limitProblem(at: Standing, needs: number) {
  if (at.left >= needs) return ""
  const more = "Buy extra credits or upgrade your plan to keep going."
  if (needs > Math.min(at.limits.session ?? Infinity, at.limits.week)) return `This needs more AI than your plan includes. ${more}`
  const weekly = at.weekLeft < needs
  const resets = weekly ? at.week && at.week.startedAt + WEEK_MS : at.session && at.session.startedAt + SESSION_MS
  const reached = at.planLeft > 0 ? `There isn't enough of your ${weekly ? "weekly" : "5-hour"} limit left for this.` : `You've reached your ${weekly ? "weekly" : "5-hour"} limit.`
  return `${reached} ${resets ? `It resets ${resetsIn(resets)}. ` : ""}${more}`
}

async function standingOf(db: Firestore, companyId: string, billing: Billing) {
  const [used, extra] = await Promise.all([limitsRef(db, companyId).get(), extraCredits(db, companyId)])
  return standing(billing, used.data() as Used, extra)
}

/** The limits as Settings shows them: a percentage each and when it resets, null until it's next used. */
export async function limitsUsed(db: Firestore, companyId: string, billing: Billing) {
  const at = await standingOf(db, companyId, billing)
  const share = (period: Period | null, limit: number, length: number) => ({
    percent: Math.min(100, Math.ceil(((period?.used ?? 0) / limit) * 100)),
    resetsAt: period ? period.startedAt + length : null,
  })
  return {
    session: at.limits.session === null ? null : share(at.session, at.limits.session, SESSION_MS),
    week: share(at.week, at.limits.week, WEEK_MS),
    extra: at.extra,
  }
}

/** Bought credits not yet used. */
export async function extraCredits(db: Firestore, companyId: string) {
  const balance = (await balanceRef(db, companyId).get()).data()
  return inToday(balance, balance?.extra)
}

/** An order's credits in today's unit. */
export const orderCredits = (order: { credits?: unknown; creditUnit?: number }) => inToday({ unit: order.creditUnit }, order.credits)

/** Adds an order's credits to the balance. Reads first, so call it before the transaction writes anything. */
export async function addBoughtCredits(tx: Transaction, db: Firestore, companyId: string, order: { credits?: unknown; creditUnit?: number }) {
  const ref = balanceRef(db, companyId)
  const balance = (await tx.get(ref)).data()
  const extra = inToday(balance, balance?.extra) + orderCredits(order)
  tx.set(ref, { extra, unit: CREDIT_UNIT, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

/**
 * Takes credits, the plan's own first, then bought ones. Refuses when there aren't enough,
 * unless the work is already done (`partial`): then what's over goes on the weekly limit too.
 */
export async function takeCredits(tx: Transaction, db: Firestore, companyId: string, billing: Billing, credits: number, partial = false): Promise<{ ok: true } | { ok: false; problem: string }> {
  const now = Date.now()
  const used = (await tx.get(limitsRef(db, companyId))).data() as Used
  const balance = (await tx.get(balanceRef(db, companyId))).data()
  const at = standing(billing, used, inToday(balance, balance?.extra), now)
  const problem = partial ? "" : limitProblem(at, credits)
  if (problem) return { ok: false, problem }
  const own = Math.min(credits, at.planLeft)
  const bought = Math.min(credits - own, at.extra)
  const plan = own + Math.min(credits - own - bought, at.weekLeft - own)
  if (plan) {
    const add = (period: Period | null) => ({ startedAt: period?.startedAt ?? now, used: (period?.used ?? 0) + plan })
    tx.set(limitsRef(db, companyId), { companyId, session: add(at.session), week: add(at.week), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  }
  if (bought) tx.set(balanceRef(db, companyId), { extra: at.extra - bought, unit: CREDIT_UNIT, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  return { ok: true }
}

/** Takes the credits for work already done. */
export async function spendCredits(db: Firestore, companyId: string, credits: number) {
  const billing = await billingOf(db, companyId)
  await db.runTransaction((tx) => takeCredits(tx, db, companyId, billing, credits, true))
}

/**
 * Why this person can't use AI for the company right now, or "" when they can. Leave uid out for work nobody asked for in person.
 * `chatUntil` is set when a paid plan has only reached its 5-hour limit: Gaia V1 may keep chatting on the weekly one until then.
 */
export async function creditStatus(db: Firestore, companyId: string, uid = "", needs = 1): Promise<{ problem: string; chatUntil: number | null }> {
  const billing = await billingOf(db, companyId)
  const { state } = planAccess(billing)
  const paid = state === "active" || state === "grace"
  // Free use needs a real email address, so new accounts can't be opened just for more of it.
  if (uid && !paid) {
    const person = await adminServices().auth.getUser(uid)
    if (person.email && !person.emailVerified) return { problem: "Verify your email address to use AI. You can send the link again from Settings, Security.", chatUntil: null }
  }
  const at = await standingOf(db, companyId, billing)
  const problem = limitProblem(at, needs)
  return { problem, chatUntil: problem && paid && at.session && at.sessionLeft < 1 && at.weekLeft >= 1 ? at.session.startedAt + SESSION_MS : null }
}

export async function creditProblem(db: Firestore, companyId: string, uid = "", needs = 1) {
  return (await creditStatus(db, companyId, uid, needs)).problem
}

export type LeadHold = { ok: true; taken: number; giveBack: (count: number) => Promise<void> } | { ok: false; error: string }

/**
 * Sets aside up to `count` of the month's leads before a search, so two at once can't both
 * take the last ones. Give back the ones it didn't find. `free` never refuses or counts, for superadmins.
 */
export async function holdLeads(db: Firestore, companyId: string, count: number, free = false): Promise<LeadHold> {
  if (free) return { ok: true, taken: count, giveBack: async () => undefined }
  const limit = usageLimits(await billingOf(db, companyId)).leads
  const ref = usageRef(db, companyId)
  let taken = await db.runTransaction(async (tx) => {
    const used = Number((await tx.get(ref)).data()?.leads || 0)
    const take = Math.min(count, Math.max(0, limit - used))
    if (take) tx.set(ref, { companyId, leads: used + take, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    return take
  })
  if (!taken) return { ok: false, error: `You've used this month's ${limit.toLocaleString("en")} leads. Upgrade your plan for more.` }
  return {
    ok: true,
    taken,
    giveBack: async (unused) => {
      const back = Math.max(0, Math.min(unused, taken))
      taken -= back
      if (back) await ref.set({ leads: FieldValue.increment(-back) }, { merge: true })
    },
  }
}

/** Projects that count towards the plan: open ones. The company's own first project counts once its run has started. */
export async function openProjects(db: Firestore, companyId: string) {
  const [projects, ownRun] = await Promise.all([
    db.collection(PROJECTS_COLLECTION).where("companyId", "==", companyId).get(),
    db.collection("marketingFlows").doc(companyId).get(),
  ])
  const started = Boolean((ownRun.data()?.flow as FlowState | undefined)?.research)
  return projects.docs
    .map((doc) => doc.data() as MarketingProject)
    .filter((project) => project.status === "active" || project.status === "paused")
    .filter((project) => project.flowId !== companyId || started)
    .length
}

/** Why another project can't be opened, or "" when it can. */
export async function projectLimitProblem(db: Firestore, companyId: string, limits: PlanLimits | null) {
  if (!limits || (await openProjects(db, companyId)) < limits.projects) return ""
  return `Your plan includes ${limits.projects} open ${limits.projects === 1 ? "campaign" : "campaigns"}. Finish or delete one, or upgrade your plan.`
}
