import { after } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { advanceCampaignRun, claimCampaignRun } from "@/lib/server/campaign-runs"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

/** One step of a campaign run. Called by our own server, with the token only it holds. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { id?: unknown; token?: unknown } | null
  if (typeof body?.id !== "string" || !/^[a-f0-9]{64}$/.test(body.id) || typeof body.token !== "string" || !body.token) return Response.json({}, { status: 400 })
  const { id, token } = body as { id: string; token: string }
  const { db } = adminServices()
  const run = await claimCampaignRun(db, id, token)
  if (!run) return Response.json({}, { status: 409 })
  const origin = new URL(request.url).origin
  after(() => advanceCampaignRun(db, origin, id, run))
  return Response.json({}, { status: 202 })
}
