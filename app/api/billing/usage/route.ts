import { resolveCaller } from "@/lib/server/marketing-caller"
import { leadsUsed, limitsUsed, openProjects } from "@/lib/server/credits"
import { planLimits, usageLimits } from "@/lib/subscription"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Count = { used: number; limit: number }
/** `resetsAt` is null until the limit is next used, which starts its time. */
type Limit = { percent: number; resetsAt: number | null }
export type PlanUsage = { session: Limit | null; week: Limit; leads: Count; projects: Count | null; extra: number }

/** The company's 5-hour and weekly AI limits, its leads this month, and its open projects on plans that limit them. */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const { db, companyId } = caller
  const billing = (await db.collection("visitorBilling").doc(companyId).get()).data() as Parameters<typeof planLimits>[0]
  const limits = planLimits(billing)
  const [ai, leads, projects] = await Promise.all([limitsUsed(db, companyId, billing), leadsUsed(db, companyId), limits ? openProjects(db, companyId) : 0])
  const usage: PlanUsage = {
    ...ai,
    leads: { used: leads, limit: usageLimits(billing).leads },
    projects: limits ? { used: projects, limit: limits.projects } : null,
  }
  return Response.json({ usage }, { headers: { "cache-control": "no-store" } })
}
