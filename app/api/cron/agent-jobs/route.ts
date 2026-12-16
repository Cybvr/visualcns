import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { processAgentJobs } from "@/lib/server/automation-runs"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: Request) {
  const jobSecret = process.env.AGENT_JOB_SECRET || process.env.CRON_SECRET || ""
  const authorization = request.headers.get("authorization") || ""
  const authorized = Boolean(jobSecret) && (authorization === `Bearer ${process.env.AGENT_JOB_SECRET || ""}` || authorization === `Bearer ${process.env.CRON_SECRET || ""}`)
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }
  const { db } = adminServices()
  const results = await processAgentJobs(db, new URL(request.url).origin, jobSecret)
  return NextResponse.json({ processed: results.length, jobs: results })
}
