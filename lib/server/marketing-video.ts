import { createHash, randomUUID } from "node:crypto"

import { adminServices } from "@/lib/firebase-admin"
import { hostOf, type Ad, type AdVideo, type FlowState } from "@/lib/marketing-flow"
import { getPlatformSecret } from "@/lib/server/platform-secrets"

const VIDEOS = "https://api.meta.ai/v1/videos"
const CHECK_INTERVAL = 15_000
const LEASE_DURATION = 120_000
const DOWNLOAD_WINDOW = 30 * 24 * 60 * 60 * 1000

type VideoJob = {
  adId: string
  flowPath: string
  prompt: string
  safetyId: string
  video: AdVideo
  providerId?: string
  createdAt: number
  nextCheckAt: number
  lease?: string
}

type MuseJob = {
  id: string
  status: "queued" | "in_progress" | "failed" | "completed"
  error?: { code?: string; retryable?: boolean }
}

export const AD_VIDEO_JOBS = "marketingAdVideos"
export const videoSafetyId = (uid: string) => createHash("sha256").update(uid).digest("hex")

export function adVideoJob(ad: Ad, flow: FlowState, flowPath: string, uid: string): VideoJob {
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  const business = flow.research?.name || hostOf(flow.website) || "the business"
  const now = Date.now()
  return {
    adId: ad.id,
    flowPath,
    safetyId: videoSafetyId(uid),
    prompt: [
      "Create a polished vertical video ad with sound. Open with a relatable customer moment, show the offer in use and close with a spoken call to action.",
      "Use natural lighting and concise narration. Avoid fabricated claims, testimonials, endorsements and fake logos.",
      `Business: ${business}. ${flow.research?.summary ?? ""}`,
      audience ? `Audience: ${audience}.` : "",
      `Headline: ${ad.headline}. Copy: ${ad.text}.${ad.cta ? ` Call to action: ${ad.cta}.` : ""}`,
    ].filter(Boolean).join("\n").slice(0, 2000),
    video: { status: "queued" },
    createdAt: now,
    nextCheckAt: now,
  }
}

async function museRequest(key: string, suffix: string, body?: object) {
  return fetch(`${VIDEOS}${suffix}`, {
    headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(25_000),
  })
}

async function saveVideo(key: string, job: VideoJob, id: string, providerId: string) {
  const response = await museRequest(key, `/${encodeURIComponent(providerId)}/content`)
  if (!response.ok) throw new Error(`Muse video download returned ${response.status}`)
  const bucket = adminServices().storage.bucket()
  const path = `marketing/${job.flowPath.split("/").at(-1)}/ads/${id}.mp4`
  const token = randomUUID()
  await bucket.file(path).save(Buffer.from(await response.arrayBuffer()), {
    contentType: "video/mp4",
    metadata: {
      contentDisposition: 'attachment; filename="marketing-ad.mp4"',
      metadata: { firebaseStorageDownloadTokens: token },
    },
  })
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`
}

const failed = (message: string, retryable: boolean): AdVideo => ({ status: "failed", message, retryable })

/**
 * Claim one check at a time. The dashboard and the scheduled worker can both
 * advance a job, and a removed or replaced ad invalidates its pending work.
 */
export async function processAdVideo(ref: FirebaseFirestore.DocumentReference): Promise<AdVideo | undefined> {
  const db = ref.firestore
  const lease = randomUUID()
  const claimed = await db.runTransaction(async (tx) => {
    const job = (await tx.get(ref)).data() as VideoJob | undefined
    if (!job) return null
    const now = Date.now()
    if (!job.nextCheckAt || job.nextCheckAt > now) return { job, active: false }
    const state = (await tx.get(db.doc(job.flowPath))).get("flow") as FlowState | undefined
    if (!state?.ads?.some((ad) => ad.id === job.adId && ad.videoId === ref.id)) {
      tx.update(ref, { nextCheckAt: 0 })
      return null
    }
    tx.update(ref, { nextCheckAt: now + LEASE_DURATION, lease })
    return { job, active: true }
  })
  if (!claimed || !claimed.active) return claimed?.job.video

  const { job } = claimed
  let providerId = job.providerId || ""
  let video = job.video
  let checkInterval = CHECK_INTERVAL
  try {
    const key = await getPlatformSecret("META_MODEL_API_KEY", process.env.META_MODEL_API_KEY || "")
    if (!key) {
      video = failed("Video generation is awaiting setup.", true)
    } else if (job.lease && !providerId) {
      video = failed("Couldn't confirm the earlier video request. Try again later.", true)
    } else if (Date.now() - job.createdAt >= DOWNLOAD_WINDOW) {
      video = failed("This video render expired. Request a new one.", true)
    } else {
      const response = providerId
        ? await museRequest(key, `/${encodeURIComponent(providerId)}`)
        : await museRequest(key, "", {
          model: "muse-video-2.0",
          prompt: job.prompt,
          duration: 10,
          ratio: "9:16",
          safety_identifier: job.safetyId,
        })
      if (providerId && response.status === 404) {
        video = failed("This video render is no longer available.", true)
      } else if (response.status === 429 || (providerId && response.status >= 500)) {
        checkInterval = 60_000
      } else if (!response.ok) {
        const rejection = await response.json().catch(() => null) as { error?: MuseJob["error"] } | null
        video = rejection?.error?.code === "content_policy_violation"
          ? failed("The video was declined by the provider’s content policy.", false)
          : failed("Couldn't generate the video. Try again later.", true)
      } else {
        const result = await response.json() as MuseJob
        if (!result.id) throw new Error("Muse returned a job without an ID")
        providerId ||= result.id
        if (result.status === "completed") {
          video = { status: "ready", url: await saveVideo(key, job, ref.id, providerId) }
        } else if (result.status === "failed") {
          const blocked = result.error?.code === "content_policy_violation"
          video = blocked
            ? failed("The video was declined by the provider’s content policy.", false)
            : failed("The video render failed.", result.error?.retryable !== false)
        } else {
          video = { status: result.status === "queued" ? "queued" : "rendering" }
        }
      }
    }
  } catch (error) {
    console.error("Marketing video check failed", error)
    // A network failure during submission is ambiguous. Retry only on request,
    // since automatically resubmitting could create a second billable render.
    if (!providerId) {
      video = failed("Couldn't confirm the video request. Try again later.", true)
    }
  }

  return db.runTransaction(async (tx) => {
    const latest = (await tx.get(ref)).data() as VideoJob | undefined
    if (!latest || latest.lease !== lease) return latest?.video
    const pending = video.status === "queued" || video.status === "rendering"
    tx.update(ref, { video, providerId, nextCheckAt: pending ? Date.now() + checkInterval : 0, lease: "" })
    return video
  })
}

export async function retryAdVideo(ref: FirebaseFirestore.DocumentReference, uid: string) {
  await ref.firestore.runTransaction(async (tx) => {
    const job = (await tx.get(ref)).data() as VideoJob | undefined
    if (job?.video.status !== "failed" || !job.video.retryable) return
    const now = Date.now()
    tx.update(ref, {
      video: { status: "queued" }, providerId: "", safetyId: videoSafetyId(uid),
      createdAt: now, nextCheckAt: now, lease: "",
    })
  })
}
