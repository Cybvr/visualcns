import { createHash } from "crypto"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { hostOf, type FlowState } from "@/lib/marketing-flow"
import { getSiteAgencyId } from "@/lib/require-agency-id"
import { getAgencySecret } from "@/lib/server/agency-secrets"
import { GUEST_COLLECTION, GUEST_FRESH_FOR_MS, guestDocId, type GuestRun } from "@/lib/server/marketing-guest"
import { runFlowStep } from "@/lib/server/marketing-flow"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

/*
 * Marketing for visitors who aren't signed in: the first two steps only
 * (research and competitors), which read the site and run a few searches.
 * Results are kept per website, so the same site pasted again costs nothing,
 * and each visitor gets a few fresh runs a day. Signing up carries the
 * results into the new company (see "import" in /api/marketing).
 */

const LIMIT_COLLECTION = "marketingGuestLimits"
const RUNS_PER_DAY = 3

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })
}

function visitorKey(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown"
  const day = new Date().toISOString().slice(0, 10)
  return `${createHash("sha256").update(ip).digest("hex").slice(0, 32)}_${day}`
}

export async function POST(request: Request) {
  let body: { step?: string; website?: string } = {}
  try {
    body = await request.json()
  } catch {
    body = {}
  }
  const step = body.step === "competitors" ? "competitors" : body.step === "research" ? "research" : ""
  if (!step) return json({ error: "Create a free account to continue." }, 403)
  const website = String(body.website || "").trim().slice(0, 300)
  if (!website || !hostOf(website) || !/^[^\s]+\.[^\s]+$/.test(website.replace(/^https?:\/\//, ""))) return json({ error: "Enter your website address." }, 400)

  const { db } = adminServices()
  const ref = db.collection(GUEST_COLLECTION).doc(guestDocId(website))
  const cached = ((await ref.get()).data() as GuestRun | undefined) ?? {}
  const fresh = typeof cached.savedAt === "number" && Date.now() - cached.savedAt < GUEST_FRESH_FOR_MS
  const flow: FlowState = { website: cached.website || website, research: fresh ? cached.research ?? undefined : undefined, competitors: fresh ? cached.competitors ?? undefined : undefined }

  // Already worked out for this site: hand it back.
  if (step === "research" && flow.research) return json({ flow: { website: flow.website, research: flow.research } })
  if (step === "competitors" && flow.competitors) return json({ flow })
  if (step === "competitors" && !flow.research) return json({ error: "Run the step before this one first." }, 400)

  // A fresh run of the first step counts against the visitor's daily runs.
  if (step === "research") {
    const limitRef = db.collection(LIMIT_COLLECTION).doc(visitorKey(request))
    const used = Number((await limitRef.get()).data()?.count || 0)
    if (used >= RUNS_PER_DAY) return json({ error: "You've used today's free runs. Create a free account to keep going." }, 429)
    await limitRef.set({ count: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    flow.website = website
  }

  const agencyId = getSiteAgencyId()
  const [firecrawl, openai] = await Promise.all([
    getAgencySecret(agencyId, "FIRECRAWL_API_KEY", process.env.FIRECRAWL_API_KEY || ""),
    getAgencySecret(agencyId, "OPENAI_API_KEY", process.env.OPENAI_API_KEY || ""),
  ])
  if (!firecrawl || !openai) return json({ error: "Marketing isn't available right now. Try again later." }, 503)

  try {
    const result = await runFlowStep({ firecrawl, openai }, step, flow)
    const next: FlowState = JSON.parse(JSON.stringify({ ...flow, [step]: result, ...(step === "research" ? { competitors: undefined } : {}) }))
    await ref.set({ website: next.website, research: next.research ?? null, competitors: next.competitors ?? null, savedAt: Date.now() })
    return json({ flow: next })
  } catch (error) {
    console.error(`Guest marketing step ${step} failed`, error)
    const text = error instanceof Error ? error.message : ""
    const message = /website|first\.|found\.$/.test(text) ? text
      : /fetch failed|network|timeout|timed out|ECONN|ENOTFOUND|socket/i.test(text) ? "Network error."
      : "That step didn't finish."
    return json({ error: message }, 502)
  }
}
