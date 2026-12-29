import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { processAgentJobs, waitingJobs } from "@/lib/server/agent-jobs"
import { deliverDue } from "@/lib/server/gaia-tasks"
import { POST as agent } from "@/app/api/agent/route"
import { writeMornings } from "@/lib/server/gaia-home"

// Every hour (.github/workflows/tasks.yml, with a daily fallback in vercel.json): sends the
// messages Gaia said it would send by now, and writes the morning message in each Gaia chat. With the app open, the chat checks every minute itself.
// Sends "Authorization: Bearer $CRON_SECRET".

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 })
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  }
  const { db } = adminServices()
  const started = await deliverDue(db)
  const left = (await waitingJobs(db)).filter((job) => job.get("chat")).map((job) => job.id)
  const jobs = await processAgentJobs(db, new URL(request.url).origin, process.env.AGENT_JOB_SECRET || secret, [...new Set([...started, ...left])])
  await writeMornings(db, agent).catch((error) => console.error("Morning messages stopped", error))
  return NextResponse.json({ jobs })
}
