import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { applyWaitingLimits } from "@/lib/server/managed-ads"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Sets the monthly limit on Google Ads accounts that opened since the last run. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  return NextResponse.json(await applyWaitingLimits(adminServices().db))
}
