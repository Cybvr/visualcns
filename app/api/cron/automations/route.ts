import { NextResponse } from "next/server"

import { isTurnedOn } from "@/lib/automations"
import { adminServices } from "@/lib/firebase-admin"
import type { Project } from "@/lib/projects"
import { isTask, moveOldTasks, TASKS } from "@/lib/server/tasks"
import { isDue, processAgentJobs, queueAutomationRun } from "@/lib/server/automation-runs"

// Every hour (.github/workflows/automations.yml, with a daily fallback in vercel.json):
// each automation that is on and whose start time has come gets a run, which Gaia carries out.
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
  const now = new Date()
  // Tasks still saved among the campaigns that someone has turned on.
  await moveOldTasks(db, (await db.collection("projects").where("automation.enabled", "==", true).get()).docs)
    .catch((error) => console.error("Couldn't move older tasks", error))
  const due = (await db.collection(TASKS).where("automation.enabled", "==", true).get()).docs
    .filter((doc) => isTask(doc) && isTurnedOn(doc.data() as Project) && doc.get("companyId"))
    .filter((doc) => isDue(doc, now))

  const jobIds: string[] = []
  let waiting = 0
  let failed = 0
  for (const automation of due) {
    try {
      const jobId = await queueAutomationRun(db, automation, "scheduled")
      if (jobId) jobIds.push(jobId)
      else waiting += 1
    } catch (error) {
      failed += 1
      console.error(`Automation ${automation.id} couldn't start`, error)
    }
  }
  const jobSecret = process.env.AGENT_JOB_SECRET || secret
  const jobs = await processAgentJobs(db, new URL(request.url).origin, jobSecret, jobIds)
  return NextResponse.json({ due: due.length, started: jobIds.length, waiting, failed, jobs })
}
