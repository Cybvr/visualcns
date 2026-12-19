import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { AD_VIDEO_JOBS, processAdVideo } from "@/lib/server/marketing-video"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Save completed videos even if the company has closed the dashboard. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }
  const { db } = adminServices()
  const jobs = await db.collection(AD_VIDEO_JOBS)
    .where("nextCheckAt", ">", 0)
    .where("nextCheckAt", "<=", Date.now())
    .limit(20)
    .get()
  const results = await Promise.allSettled(jobs.docs.map((job) => processAdVideo(job.ref)))
  const rejected = results.filter((result) => result.status === "rejected")
  for (const result of rejected) console.error("Marketing video job failed", result.reason)
  return NextResponse.json({ checked: results.length, errors: rejected.length })
}
