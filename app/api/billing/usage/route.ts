import { resolveCaller } from "@/lib/server/marketing-caller"
import { creditsUsed, extraCredits, openProjects } from "@/lib/server/credits"
import { planLimits } from "@/lib/subscription"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Count = { used: number; limit: number }
export type PlanUsage = { credits: Count; projects: Count; extra: number }

/** What the company has used of its plan. `usage` is null on an older plan, which isn't counted. */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const { db, companyId } = caller
  const headers = { "cache-control": "no-store" }
  const limits = planLimits((await db.collection("visitorBilling").doc(companyId).get()).data() as Parameters<typeof planLimits>[0])
  if (!limits) return Response.json({ usage: null }, { headers })
  const [credits, projects, extra] = await Promise.all([creditsUsed(db, companyId), openProjects(db, companyId), extraCredits(db, companyId)])
  const usage: PlanUsage = {
    credits: { used: credits, limit: limits.credits },
    projects: { used: projects, limit: limits.projects },
    extra,
  }
  return Response.json({ usage }, { headers })
}
