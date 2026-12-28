import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, type MarketingProject } from "@/lib/marketing-projects"
import type { PlanLimits } from "@/lib/plans"
import { monthlyLimits, planAccess, type planLimits } from "@/lib/subscription"

/**
 * AI credits, leads and project limits. Every company gets credits for each calendar
 * month (monthlyLimits), counted in creditUsage/{companyId}_{YYYY-MM}, server only.
 * Bought credits sit in creditBalance/{companyId}.extra, are used once the month's own
 * run out, and don't expire. Work is charged by its real AI cost (lib/server/ai-meter.ts).
 */

type Billing = Parameters<typeof planLimits>[0]
type Transaction = FirebaseFirestore.Transaction

/** When this month's credits end. */
export function creditsResetAt(now = Date.now()) {
  const date = new Date(now)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
}

const usageRef = (db: Firestore, companyId: string) => db.collection("creditUsage").doc(`${companyId}_${new Date().toISOString().slice(0, 7)}`)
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

export async function creditsUsed(db: Firestore, companyId: string) {
  return Number((await usageRef(db, companyId).get()).data()?.count || 0)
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
 * Takes credits, the month's own first. Refuses when there aren't enough, unless the work
 * is already done (`partial`), when it takes what there is.
 */
export async function takeCredits(tx: Transaction, db: Firestore, companyId: string, billing: Billing, credits: number, partial = false): Promise<{ ok: boolean; left: number }> {
  const usage = usageRef(db, companyId)
  const used = Number((await tx.get(usage)).data()?.count || 0)
  const balance = (await tx.get(balanceRef(db, companyId))).data()
  const extra = inToday(balance, balance?.extra)
  const monthLeft = Math.max(0, monthlyLimits(billing).credits - used)
  const left = monthLeft + extra
  if (left < credits && !partial) return { ok: false, left }
  const month = Math.min(credits, monthLeft)
  const bought = Math.min(credits - month, extra)
  if (month) tx.set(usage, { companyId, count: used + month, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  if (bought) tx.set(balanceRef(db, companyId), { extra: extra - bought, unit: CREDIT_UNIT, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  return { ok: true, left: left - month - bought }
}

/** Takes the credits for work already done. */
export async function spendCredits(db: Firestore, companyId: string, credits: number) {
  const billing = await billingOf(db, companyId)
  await db.runTransaction((tx) => takeCredits(tx, db, companyId, billing, credits, true))
}

export const notEnoughCredits = (left: number, needs: number) => left > 0 && needs > 1
  ? `This needs about ${needs.toLocaleString("en")} AI credits and you have ${left.toLocaleString("en")} left. Buy more or upgrade your plan.`
  : "You've used all your AI credits. Buy more or upgrade your plan."

/** Why this person can't use AI for the company right now, or "" when they can. Leave uid out for work nobody asked for in person. */
export async function creditProblem(db: Firestore, companyId: string, uid = "", needs = 1) {
  const billing = await billingOf(db, companyId)
  const { state } = planAccess(billing)
  // Free credits need a real email address, so new accounts can't be opened just for more of them.
  if (uid && state !== "active" && state !== "grace") {
    const person = await adminServices().auth.getUser(uid)
    if (person.email && !person.emailVerified) return "Verify your email address to use AI. You can send the link again from Settings, Security."
  }
  const [used, extra] = await Promise.all([creditsUsed(db, companyId), extraCredits(db, companyId)])
  const left = Math.max(0, monthlyLimits(billing).credits - used) + extra
  return left < needs ? notEnoughCredits(left, needs) : ""
}

export type LeadHold = { ok: true; taken: number; giveBack: (count: number) => Promise<void> } | { ok: false; error: string }

/**
 * Sets aside up to `count` of the month's leads before a search, so two at once can't both
 * take the last ones. Give back the ones it didn't find. `always` never refuses, for VisualCNS staff.
 */
export async function holdLeads(db: Firestore, companyId: string, count: number, always = false): Promise<LeadHold> {
  const limit = monthlyLimits(await billingOf(db, companyId)).leads
  const ref = usageRef(db, companyId)
  let taken = await db.runTransaction(async (tx) => {
    const used = Number((await tx.get(ref)).data()?.leads || 0)
    const take = always ? count : Math.min(count, Math.max(0, limit - used))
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
