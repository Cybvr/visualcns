import { FieldValue, type Firestore } from "firebase-admin/firestore"

import type { FlowState } from "@/lib/marketing-flow"
import { PROJECTS_COLLECTION, type MarketingProject } from "@/lib/marketing-projects"
import type { PlanLimits } from "@/lib/plans"
import { planLimits } from "@/lib/subscription"

/**
 * AI credits and project limits for the plans sold now. Credits are counted per
 * company per calendar month in creditUsage/{companyId}_{YYYY-MM} (server only).
 * Older plans have no limits here: `limits` is null and nothing is counted.
 */

type Billing = Parameters<typeof planLimits>[0]

const usageRef = (db: Firestore, companyId: string) => db.collection("creditUsage").doc(`${companyId}_${new Date().toISOString().slice(0, 7)}`)

export async function creditsUsed(db: Firestore, companyId: string) {
  return Number((await usageRef(db, companyId).get()).data()?.count || 0)
}

async function takeCredits(tx: FirebaseFirestore.Transaction, ref: FirebaseFirestore.DocumentReference, companyId: string, limits: PlanLimits, count: number, atLeast: number) {
  const used = Number((await tx.get(ref)).data()?.count || 0)
  const left = Math.max(0, limits.credits - used)
  if (left < atLeast) return -left - 1
  const take = Math.min(count, left)
  tx.set(ref, { companyId, month: ref.id.slice(-7), count: used + take, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  return take
}

export type CreditHold = { ok: true; taken: number; giveBack: (count: number) => Promise<void> } | { ok: false; error: string }

/**
 * Takes credits before the work starts, so two runs at once can't both spend the
 * last ones. With `atLeast`, takes as many as are left between that and `count`.
 * Give back what the work didn't use, or all of it if it failed.
 */
export async function holdCredits(db: Firestore, companyId: string, billing: Billing, count: number, atLeast = count, transaction?: FirebaseFirestore.Transaction): Promise<CreditHold> {
  const limits = planLimits(billing)
  if (!limits) return { ok: true, taken: count, giveBack: async () => undefined }
  // Work that started in one month gives back to that month.
  const ref = usageRef(db, companyId)
  const reserve = (transaction: FirebaseFirestore.Transaction) => takeCredits(transaction, ref, companyId, limits, count, atLeast)
  const taken = transaction ? await reserve(transaction) : await db.runTransaction(reserve)
  if (taken < 0) {
    const left = -taken - 1
    return { ok: false, error: `This needs ${atLeast} AI ${atLeast === 1 ? "credit" : "credits"} and you have ${left} left this month. Upgrade your plan for more.` }
  }
  return {
    ok: true,
    taken,
    giveBack: async (unused) => {
      if (unused > 0) await ref.set({ count: FieldValue.increment(-Math.min(unused, taken)), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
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
