import { resolveCaller } from "@/lib/server/marketing-caller"
import { creditsResetAt, creditsUsed, extraCredits, leadsUsed, openProjects } from "@/lib/server/credits"
import { monthlyLimits, planLimits } from "@/lib/subscription"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Count = { used: number; limit: number }
export type PlanUsage = { credits: Count; leads: Count; resetsAt: number; projects: Count | null; extra: number }

/** The company's AI credits and leads for this month, and its open projects on plans that limit them. */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const { db, companyId } = caller
  const billing = (await db.collection("visitorBilling").doc(companyId).get()).data() as Parameters<typeof planLimits>[0]
  const limits = planLimits(billing)
  const [credits, leads, projects, extra] = await Promise.all([creditsUsed(db, companyId), leadsUsed(db, companyId), limits ? openProjects(db, companyId) : 0, extraCredits(db, companyId)])
  const month = monthlyLimits(billing)
  const usage: PlanUsage = {
    credits: { used: credits, limit: month.credits },
    leads: { used: leads, limit: month.leads },
    resetsAt: creditsResetAt(),
    projects: limits ? { used: projects, limit: limits.projects } : null,
    extra,
  }
  return Response.json({ usage }, { headers: { "cache-control": "no-store" } })
}
