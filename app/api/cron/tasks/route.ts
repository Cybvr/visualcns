import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { processAgentJobs, waitingJobs } from "@/lib/server/agent-jobs"
import { deliverDue } from "@/lib/server/gaia-tasks"
import { checkUpAll } from "@/lib/server/gaia-home"

// Every hour (.github/workflows/tasks.yml, with a daily fallback in vercel.json): sends the
// messages Gaia said it would send by now, and has the day's look around for each Gaia chat. With the app open, the chat checks every minute itself.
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
  await checkUpAll(db).catch((error) => console.error("Couldn't look around", error))
  const started = await deliverDue(db)
  const left = (await waitingJobs(db)).filter((job) => job.get("chat")).map((job) => job.id)
  const jobs = await processAgentJobs(db, new URL(request.url).origin, process.env.AGENT_JOB_SECRET || secret, [...new Set([...started, ...left])])
  return NextResponse.json({ jobs })
}
