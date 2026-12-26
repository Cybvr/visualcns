import { FieldValue, type Firestore } from "firebase-admin/firestore"

import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, type MarketingProject } from "@/lib/marketing-projects"
import type { PlanLimits } from "@/lib/plans"
import { CREDIT_WINDOW_MS, creditLimit, planLimits } from "@/lib/subscription"

/**
 * AI credits and project limits. Every company gets credits for each 5 hour
 * window (creditLimit), counted in creditUsage/{companyId}_{window start},
 * server only. Bought credits sit in creditBalance/{companyId}.extra, are used
 * once the window's own run out, and don't expire. Project limits apply only to
 * the plans sold now.
 */

type Billing = Parameters<typeof planLimits>[0]

/** When the current window of credits ends. */
export const creditsResetAt = (now = Date.now()) => (Math.floor(now / CREDIT_WINDOW_MS) + 1) * CREDIT_WINDOW_MS

const usageRef = (db: Firestore, companyId: string) => db.collection("creditUsage").doc(`${companyId}_${creditsResetAt() - CREDIT_WINDOW_MS}`)

export async function creditsUsed(db: Firestore, companyId: string) {
  return Number((await usageRef(db, companyId).get()).data()?.count || 0)
}

const balanceRef = (db: Firestore, companyId: string) => db.collection("creditBalance").doc(companyId)

/** Bought credits not yet used. */
export async function extraCredits(db: Firestore, companyId: string) {
  return Number((await balanceRef(db, companyId).get()).data()?.extra || 0)
}

async function takeCredits(tx: FirebaseFirestore.Transaction, ref: FirebaseFirestore.DocumentReference, balance: FirebaseFirestore.DocumentReference, companyId: string, limit: number, count: number, atLeast: number) {
  const used = Number((await tx.get(ref)).data()?.count || 0)
  const extra = Math.max(0, Number((await tx.get(balance)).data()?.extra || 0))
  const monthLeft = Math.max(0, limit - used)
  const left = monthLeft + extra
  if (left < atLeast) return { ok: false as const, left }
  const take = Math.min(count, left)
  const month = Math.min(take, monthLeft)
  tx.set(ref, { companyId, count: used + month, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  if (take > month) tx.set(balance, { extra: extra - (take - month), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  return { ok: true as const, month, extra: take - month }
}

export type CreditHold = { ok: true; taken: number; giveBack: (count: number) => Promise<void> } | { ok: false; error: string }

/**
 * Takes credits before the work starts, so two runs at once can't both spend the
 * last ones. With `atLeast`, takes as many as are left between that and `count`.
 * Give back what the work didn't use, or all of it if it failed.
 */
export async function holdCredits(db: Firestore, companyId: string, billing: Billing, count: number, atLeast = count, transaction?: FirebaseFirestore.Transaction): Promise<CreditHold> {
  const limit = creditLimit(billing)
  // Work that started in one window gives back to that window.
  const ref = usageRef(db, companyId)
  const balance = balanceRef(db, companyId)
  const reserve = (transaction: FirebaseFirestore.Transaction) => takeCredits(transaction, ref, balance, companyId, limit, count, atLeast)
  const taken = transaction ? await reserve(transaction) : await db.runTransaction(reserve)
  if (!taken.ok) {
    return { ok: false, error: `This needs ${atLeast} AI ${atLeast === 1 ? "credit" : "credits"} and you have ${taken.left} left. Buy more or upgrade your plan.` }
  }
  let { month, extra } = taken
  return {
    ok: true,
    taken: month + extra,
    // Bought credits go back first.
    giveBack: async (unused) => {
      const toExtra = Math.max(0, Math.min(unused, extra))
      const toMonth = Math.max(0, Math.min(unused - toExtra, month))
      extra -= toExtra
      month -= toMonth
      if (toExtra) await balance.set({ extra: FieldValue.increment(toExtra), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      if (toMonth) await ref.set({ count: FieldValue.increment(-toMonth), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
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
