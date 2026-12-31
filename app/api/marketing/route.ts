import { FieldValue } from "firebase-admin/firestore"
import { after } from "next/server"

import { EMPTY_STEP, FLOW_STEPS, hostOf, isFlowStep, stepsAfter, type Ad, type Email, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { platformAiKeys } from "@/lib/server/platform-ai"
import { getPlatformSecret, recordPlatformUsage } from "@/lib/server/platform-secrets"
import { findEmails } from "@/lib/server/email-finder"
import { addArticles, ARTICLES, listArticles } from "@/lib/server/marketing-articles"
import { resolveCaller } from "@/lib/server/marketing-caller"
import { FIRST_GOAL, firstProjectId, loadProject } from "@/lib/server/marketing-projects"
import type { MarketingProject } from "@/lib/marketing-projects"
import { runDecisionMakers, runFlowStep, writeArticles, type RunState } from "@/lib/server/marketing-flow"
import { generateMarketingImage } from "@/lib/server/marketing-image"
import { AD_VIDEO_JOBS, adVideoJob, processAdVideo, retryAdVideo } from "@/lib/server/marketing-video"
import { GUEST_COLLECTION, GUEST_FRESH_FOR_MS, guestDocId, type GuestRun } from "@/lib/server/marketing-guest"
import { ensureSubscription } from "@/lib/server/paystack"
import { IMAGE_CREDITS, VIDEO_CREDITS } from "@/lib/plans"
import { AiMeter } from "@/lib/server/ai-meter"
import { creditProblem, holdLeads, takeCredits, type LeadHold } from "@/lib/server/credits"
import { createShare, removeShare, SHARES_COLLECTION } from "@/lib/server/marketing-shares"
import { currentPlan, PLANS, planLimits } from "@/lib/subscription"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
// One step searches the web and runs one or two model calls.
export const maxDuration = 300

const COLLECTION = "marketingFlows"

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })
}

/** Firestore refuses undefined fields. */
const withoutUndefined = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

const thisMonth = () => new Date().toISOString().slice(0, 7)

/** The most companies one search adds. */
const LEADS_PER_SEARCH = 24

type Billing = Parameters<typeof planLimits>[0]

type Stored = { flow?: FlowState; runMonth?: string; runsThisMonth?: number; socialCopied?: string[] }

/**
 * Where the run lives: the company's own run, or one project's. A project's run counts
 * towards the company's monthly runs, which stay on the company's own doc.
 */
async function runRef(db: FirebaseFirestore.Firestore, companyId: string, projectId: string) {
  const own = db.collection(COLLECTION).doc(companyId)
  if (!projectId) return { ref: own, counter: own, project: null as MarketingProject | null }
  const project = await loadProject(db, companyId, projectId)
  if (!project) return { error: json({ error: "Campaign not found." }, 404) }
  return { ref: db.collection(COLLECTION).doc(project.flowId), counter: own, project }
}

/** Marketing's social posts go into the company's Posts as drafts, once each. */
async function copySocialPosts(db: FirebaseFirestore.Firestore, ref: FirebaseFirestore.DocumentReference, companyId: string, flow: FlowState, copied: string[], projectId = "") {
  const fresh = (flow.social?.posts ?? []).filter((post) => !copied.includes(post.id))
  if (!fresh.length) return
  const batch = db.batch()
  for (const post of fresh) {
    batch.set(db.collection("campaignCreatives").doc(), {
      companyId, projectId: "", title: post.title || "Post", url: "", type: "text", kind: "content",
      body: post.text, postedBy: "Founder", status: "Draft", marketingPostId: post.id,
      ...(projectId ? { marketingProjectId: projectId } : {}),
      ...(post.image ? { mediaUrl: post.image, mediaType: "image" } : {}),
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    })
  }
  batch.set(ref, { socialCopied: [...copied, ...fresh.map((post) => post.id)] }, { merge: true })
  await batch.commit()
}

const postSubject = (post: { title?: string; text?: string }) => `social media post titled "${post.title ?? ""}". ${post.text ?? ""}`
const adSubject = (flow: FlowState, ad: { headline?: string; text?: string; audienceId?: string }) => {
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  return `advertisement. Headline: "${ad.headline ?? ""}". ${ad.text ?? ""}${audience ? ` Aimed at ${audience}.` : ""}`
}
function picturePrompt(flow: FlowState, subject: string) {
  const business = flow.research?.name || hostOf(flow.website) || "the business"
  const summary = flow.research?.summary || ""
  return `A clean, modern, professional marketing image for ${business}${summary ? ` (${summary})` : ""}. It accompanies a ${subject} Tasteful composition and lighting, brand-neutral. Avoid long text, watermarks, logos or gibberish lettering.`.slice(0, 1800)
}
/** What a campaign keeps for the steps still to come when it makes pictures, so they don't use up the limit first. */
const KEEP_CREDITS = 30

export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const target = await runRef(caller.db, caller.companyId, new URL(request.url).searchParams.get("projectId") || "")
  if ("error" in target) return target.error
  const { ref } = target
  const stored = (await ref.get()).data() as Stored | undefined
  if (stored?.flow?.social) await copySocialPosts(caller.db, ref, caller.companyId, stored.flow, stored.socialCopied ?? [], target.project?.id).catch((error) => console.error("Copying social posts failed", error))
  return json({ flow: stored?.flow ?? { website: target.project ? target.project.website ?? "" : caller.website } })
}

type Body = { /** For pictures: go on without making any. */ none?: boolean; personId?: string; title?: string; image?: string; previewText?: string; listId?: string; link?: string; toProjectId?: string; anyone?: boolean; previewOnly?: boolean; companyId?: string; projectId?: string; action?: string; step?: string; website?: string; id?: string; ids?: unknown[]; url?: string; subject?: string; body?: string; to?: string; keywords?: unknown[]; name?: string; audienceId?: string; headline?: string; text?: string; cta?: string; sent?: boolean; done?: boolean; scheduledAt?: string; description?: string; country?: string; industry?: string; contactName?: string; contactTitle?: string; contactEmail?: string; contactLinkedin?: string }

const REMOVABLE = ["customers", "people", "emails", "competitors", "ads"] as const
const adFields = (body: Body, flow: FlowState) => ({
  headline: clip(body.headline, 80),
  text: String(body.text ?? "").trim().slice(0, 300),
  cta: clip(body.cta, 20) || "Learn more",
  audienceId: flow.audiences?.some((item) => item.id === body.audienceId) ? String(body.audienceId) : "",
  ...(body.link !== undefined ? { link: siteUrl(body.link) || undefined } : {}),
  ...imageField(body.image),
})
/** What the email editor saves beside the words. Fields that weren't sent are left as they are. */
const emailExtras = (body: Body) => ({
  ...(body.previewText !== undefined ? { previewText: clip(body.previewText, 200) || undefined } : {}),
  ...(body.listId !== undefined ? { listId: clip(body.listId, 100) || undefined } : {}),
  ...imageField(body.image),
})
const UPLOADED = /^https:\/\/firebasestorage\.googleapis\.com\//
/** An uploaded picture, or an empty one to clear it. */
const imageField = (value: unknown) => {
  if (value === undefined) return {}
  const url = String(value || "").trim().slice(0, 2000)
  return { image: UPLOADED.test(url) ? url : undefined }
}
const newId = () => Math.random().toString(36).slice(2, 10)
const clip = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max)
const siteUrl = (value: unknown) => {
  const url = clip(value, 300)
  return !url ? "" : /^https?:\/\//i.test(url) ? url : `https://${url}`
}

/**
 * run: run one step and clear the steps after it.
 * remove: drop one row the company doesn't want (a customer, person, email or competitor).
 * email: save an edited email.
 * review: tick off (or untick) one ad as launched, or the audiences as checked.
 * keywords: save the keywords the company added itself.
 * rename: change only an email's subject or an ad's headline.
 * duplicate: copy an email or ad. move: take one to another project. share: switch its public link on or off.
 * add: add the company's own competitor, audience, lead or email.
 */
export async function POST(request: Request) {
  let body: Body = {}
  try {
    body = (await request.json()) as Body
  } catch {
    body = {}
  }
  const caller = await resolveCaller(request, String(body.companyId || ""))
  if ("error" in caller) return caller.error
  const { db, companyId, isAdmin } = caller
  const target = await runRef(db, companyId, String(body.projectId || ""))
  if ("error" in target) return target.error
  const { ref, counter, project } = target
  const separate = counter.path !== ref.path
  const stored = ((await ref.get()).data() as Stored | undefined) ?? {}
  const flow: FlowState = stored.flow ?? { website: project ? project.website ?? "" : caller.website }
  // The monthly count is the company's, wherever this run lives.
  const counted = separate ? (((await counter.get()).data() as Stored | undefined) ?? {}) : stored

  /** Why this company can't use AI now, or "" when it can. The first use starts its trial. VisualCNS staff are never stopped, but what they use still counts. */
  const aiProblem = async (needs = 1) => {
    if (isAdmin) return ""
    await ensureSubscription(db, companyId)
    return creditProblem(db, companyId, caller.uid, needs)
  }

  if (body.action === "generate-video") {
    const problem = await aiProblem(VIDEO_CREDITS)
    if (problem) return json({ error: problem }, 402)
    const billing = (await db.collection("visitorBilling").doc(companyId).get()).data() as Billing
    if (!await getPlatformSecret("META_MODEL_API_KEY", process.env.META_MODEL_API_KEY || "")) {
      return json({ error: "Video generation isn't configured yet." }, 503)
    }
    const jobs = db.collection(AD_VIDEO_JOBS)
    const videoRef = jobs.doc()
    // Reserve credits and attach one job atomically, even when two tabs request the same ad.
    const result = await db.runTransaction(async tx => {
      const current = (await tx.get(ref)).data()?.flow as FlowState | undefined
      const ad = current?.ads?.find(item => item.id === body.id)
      if (!current || !ad) return { error: "That ad no longer exists.", status: 404 }
      if (ad.videoId) {
        const job = (await tx.get(jobs.doc(ad.videoId))).data()
        if (job?.flowPath === ref.path && job.adId === ad.id) return { flow: current, created: false }
      }
      const spent = await takeCredits(tx, db, companyId, billing, VIDEO_CREDITS, isAdmin)
      if (!spent.ok) return { error: spent.problem, status: 402 }
      ad.videoId = videoRef.id
      current.updatedAt = new Date().toISOString()
      tx.create(videoRef, adVideoJob(ad, current, ref.path, caller.uid))
      tx.update(ref, { "flow.ads": current.ads, "flow.updatedAt": current.updatedAt })
      return { flow: current, created: true }
    })
    if ("error" in result) return json({ error: result.error }, result.status)
    if (result.created) after(async () => {
      await processAdVideo(videoRef).catch(error => console.error("Starting Marketing video failed", error))
    })
    return json({ flow: result.flow })
  }

  if (body.action === "ad-video-status" || body.action === "ad-video-retry") {
    const ad = flow.ads?.find((item) => item.id === body.id)
    if (!ad?.videoId) return json({ error: "Video draft not found." }, 404)
    const videoRef = db.collection(AD_VIDEO_JOBS).doc(ad.videoId)
    const job = (await videoRef.get()).data()
    if (job?.flowPath !== ref.path || job.adId !== ad.id) return json({ error: "Video draft not found." }, 404)
    if (body.action === "ad-video-retry") {
      await retryAdVideo(videoRef, caller.uid)
    }
    const video = await processAdVideo(videoRef)
    return video ? json({ video }) : json({ error: "Video draft not found." }, 404)
  }

  // The run a visitor started before signing up: its first steps move into the company,
  // and the company's page carries on from there. A company that already ran keeps its own.
  if (body.action === "import") {
    const website = String(body.website || "").trim().slice(0, 300)
    if (flow.research || !website) return json({ flow })
    const guest = ((await db.collection(GUEST_COLLECTION).doc(guestDocId(website)).get()).data() as GuestRun | undefined) ?? {}
    const fresh = typeof guest.savedAt === "number" && Date.now() - guest.savedAt < GUEST_FRESH_FOR_MS
    if (!fresh || !guest.research) return json({ flow })
    const next: FlowState = withoutUndefined({
      ...flow,
      website: guest.website || website,
      research: guest.research,
      ...(guest.competitors ? { competitors: guest.competitors } : {}),
      updatedAt: new Date().toISOString(),
    })
    const runs = (counted.runMonth === thisMonth() ? counted.runsThisMonth ?? 0 : 0) + 1
    await ref.set({ companyId, ...(project ? { projectId: project.id } : {}), flow: next, runMonth: thisMonth(), runsThisMonth: runs, updatedAt: FieldValue.serverTimestamp() })
    if (separate) await counter.set({ runMonth: thisMonth(), runsThisMonth: runs }, { merge: true })
    if (!caller.website) await db.collection("organizations").doc(companyId).set({ website: next.website }, { merge: true })
    return json({ flow: next })
  }

  if (body.action === "remove") {
    const step = String(body.step || "")
    const rowId = String(body.id || "")
    if (step === "competitors") {
      if (!flow.competitors) return json({ flow })
      flow.competitors = { ...flow.competitors, competitors: flow.competitors.competitors.filter((item) => item.url !== rowId) }
    } else if (step === "audiences") {
      // An audience takes its companies, their people, their emails and its ad with it.
      flow.audiences = flow.audiences?.filter((item) => item.id !== rowId)
      const gone = new Set((flow.customers ?? []).filter((item) => item.audienceId === rowId).map((item) => item.id))
      flow.customers = flow.customers?.filter((item) => !gone.has(item.id))
      flow.people = flow.people?.filter((item) => !gone.has(item.customerId))
      flow.emails = flow.emails?.filter((item) => item.audienceId !== rowId && (!item.personId || flow.people?.some((person) => person.id === item.personId)))
      flow.ads = flow.ads?.filter((item) => item.audienceId !== rowId)
    } else if ((REMOVABLE as readonly string[]).includes(step)) {
      const key = step as "customers" | "people" | "emails" | "ads"
      const rows = (flow[key] ?? []) as { id: string }[]
      ;(flow as Record<string, unknown>)[key] = rows.filter((item) => item.id !== rowId)
      // A removed company takes its person and email with it, and a removed person their email.
      if (key === "customers") flow.people = flow.people?.filter((item) => item.customerId !== rowId)
      if (key === "customers" || key === "people") flow.emails = flow.emails?.filter((item) => !item.personId || flow.people?.some((person) => person.id === item.personId))
    } else {
      return json({ error: "That can't be removed." }, 400)
    }
    await ref.set({ flow: { ...flow, updatedAt: new Date().toISOString() } }, { merge: true })
    return json({ flow })
  }

  if (body.action === "keywords") {
    const seen = new Set<string>()
    flow.myKeywords = (Array.isArray(body.keywords) ? body.keywords : [])
      .map((item) => String(item ?? "").trim().replace(/\s+/g, " ").slice(0, 60))
      .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()))
      .slice(0, 100)
    await ref.set({ flow: { ...flow, updatedAt: new Date().toISOString() } }, { merge: true })
    return json({ flow })
  }

  if (body.action === "audience") {
    const name = clip(body.name, 80)
    if (!name) return json({ error: "Give the audience a name." }, 400)
    const audience = flow.audiences?.find((item) => item.id === body.id)
    if (!audience) return json({ error: "Audience not found." }, 404)
    audience.name = name
    await ref.set({ flow: { ...flow, updatedAt: new Date().toISOString() } }, { merge: true })
    return json({ flow })
  }

  // One email or ad, whichever the page has open.
  if (body.action === "rename" || body.action === "duplicate" || body.action === "move" || body.action === "share") {
    const step = body.step === "emails" || body.step === "ads" ? body.step : null
    const rows = (step ? flow[step] ?? [] : []) as (Email | Ad)[]
    const row = rows.find((item) => item.id === body.id)
    if (!step || !row) return json({ error: "That doesn't exist any more." }, 404)

    if (body.action === "rename") {
      const name = clip(body.name, step === "emails" ? 120 : 80)
      if (!name) return json({ error: "Enter a name." }, 400)
      if (step === "emails") (row as Email).subject = name
      else (row as Ad).headline = name
      await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
      return json({ flow })
    }

    if (body.action === "duplicate") {
      const copy = { ...row, id: newId() } as Partial<Email & Ad>
      for (const key of ["sent", "launched", "videoId", "shareId"] as const) delete copy[key]
      ;(flow as Record<string, unknown>)[step] = [...rows, copy]
      await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
      return json({ flow })
    }

    if (body.action === "share") {
      const kind = step === "emails" ? "email" as const : "ad" as const
      if (body.anyone === true) row.shareId ??= await createShare(db, { companyId, kind, path: ref.path, itemId: row.id })
      else if (row.shareId) {
        await removeShare(db, row.shareId)
        delete row.shareId
      }
      await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
      return json({ flow })
    }

    const destination = await runRef(db, companyId, String(body.toProjectId || ""))
    if ("error" in destination) return destination.error
    if (!destination.project) return json({ error: "Pick a campaign." }, 400)
    if (destination.ref.path === ref.path) return json({ flow })
    const to = destination.project
    const moved = await db.runTransaction(async (tx) => {
      const [fromDoc, toDoc] = await Promise.all([tx.get(ref), tx.get(destination.ref)])
      const from = fromDoc.data()?.flow as FlowState | undefined
      const current = (from?.[step] ?? []).find((item) => item.id === row.id) as Partial<Email & Ad> | undefined
      if (!from || !current) return null
      const next = { ...current }
      // The person and the audience belong to the project it leaves; the address goes with it.
      if (step === "emails") {
        next.to = next.to || from.people?.find((item) => item.id === next.personId)?.email
        next.personId = ""
        delete next.audienceId
      } else next.audienceId = ""
      const target = (toDoc.data()?.flow as FlowState | undefined) ?? { website: to.website ?? "" }
      const now = new Date().toISOString()
      const video = next.videoId ? db.collection(AD_VIDEO_JOBS).doc(next.videoId) : null
      const videoExists = video ? (await tx.get(video)).exists : false
      const left = { ...from, [step]: (from[step] ?? []).filter((item) => item.id !== row.id), updatedAt: now }
      tx.set(ref, { flow: withoutUndefined(left) }, { merge: true })
      tx.set(destination.ref, { companyId, projectId: to.id, flow: withoutUndefined({ ...target, [step]: [...(target[step] ?? []), next], updatedAt: now }) }, { merge: true })
      if (video && videoExists) tx.update(video, { flowPath: destination.ref.path })
      if (next.shareId) tx.set(db.collection(SHARES_COLLECTION).doc(next.shareId), { path: destination.ref.path }, { merge: true })
      return left
    })
    return moved ? json({ flow: moved }) : json({ error: "That doesn't exist any more." }, 404)
  }

  if (body.action === "add") {
    const name = clip(body.name, 80)
    if (body.step === "competitors") {
      const url = siteUrl(body.url)
      if (!url) return json({ error: "Enter their website." }, 400)
      const current = flow.competitors ?? EMPTY_STEP.competitors
      if (current.competitors.some((item) => item.url === url)) return json({ flow })
      flow.competitors = { ...current, competitors: [...current.competitors, { name: name || url.replace(/^https?:\/\/(www\.)?/, ""), url }] }
    } else if (body.step === "audiences") {
      if (!name) return json({ error: "Describe the audience." }, 400)
      flow.audiences = [...(flow.audiences ?? []), { id: newId(), name, offer: "", pain: "", criteria: [], examples: [] }]
    } else if (body.step === "customers") {
      if (!name) return json({ error: "Enter the company name." }, 400)
      const audienceId = flow.audiences?.some((item) => item.id === body.audienceId) ? String(body.audienceId) : ""
      const industry = clip(body.industry, 60)
      const customerId = newId()
      flow.customers = [...(flow.customers ?? []), {
        id: customerId,
        audienceId,
        name,
        url: siteUrl(body.url),
        description: String(body.description ?? "").trim().slice(0, 500),
        country: clip(body.country, 60),
        ...(industry ? { industry } : {}),
      }]
      const contactName = clip(body.contactName, 80)
      const contactTitle = clip(body.contactTitle, 120)
      const contactEmail = clip(body.contactEmail, 200)
      const contactLinkedin = siteUrl(body.contactLinkedin)
      if (contactName || contactTitle || contactEmail || contactLinkedin) {
        flow.people = [...(flow.people ?? []), {
          id: newId(),
          customerId,
          name: contactName || contactEmail || "Contact",
          title: contactTitle,
          company: name,
          linkedin: contactLinkedin,
          ...(contactEmail ? { email: contactEmail } : {}),
        }]
      }
    } else if (body.step === "emails") {
      const subject = clip(body.subject, 120)
      const text = String(body.body ?? "").trim().slice(0, 4000)
      if (!subject && !text && !body.image) return json({ error: "Write the email first." }, 400)
      flow.emails = [...(flow.emails ?? []), { id: newId(), personId: "", to: clip(body.to, 200) || undefined, subject, body: text, ...emailExtras(body) }]
    } else if (body.step === "ads") {
      const ad = adFields(body, flow)
      if (!ad.headline && !ad.text && !ad.image) return json({ error: "Write the ad first." }, 400)
      flow.ads = [...(flow.ads ?? []), { id: newId(), jobTitles: [], ...ad }]
    } else {
      return json({ error: "That can't be added." }, 400)
    }
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  // customer: save an edited marketing lead and its contact.
  if (body.action === "customer") {
    const customer = flow.customers?.find((item) => item.id === body.id)
    if (!customer) return json({ error: "That lead doesn't exist." }, 404)
    const name = clip(body.name, 80)
    if (name) customer.name = name
    if (body.url !== undefined) customer.url = siteUrl(body.url)
    if (body.description !== undefined) customer.description = String(body.description ?? "").trim().slice(0, 500)
    if (body.country !== undefined) customer.country = clip(body.country, 60)
    if (body.industry !== undefined) {
      const industry = clip(body.industry, 60)
      if (industry) customer.industry = industry
      else delete customer.industry
    }
    if (body.audienceId !== undefined) {
      customer.audienceId = flow.audiences?.some((item) => item.id === body.audienceId) ? String(body.audienceId) : ""
    }
    const hasContactPatch = [body.contactName, body.contactTitle, body.contactEmail, body.contactLinkedin].some((v) => v !== undefined)
    if (hasContactPatch) {
      const existing = flow.people?.find((item) => item.customerId === customer.id)
      const contactName = clip(body.contactName, 80)
      const contactTitle = clip(body.contactTitle, 120)
      const contactEmail = clip(body.contactEmail, 200)
      const contactLinkedin = siteUrl(body.contactLinkedin)
      if (existing) {
        if (body.contactName !== undefined && contactName) existing.name = contactName
        if (body.contactTitle !== undefined) existing.title = contactTitle
        existing.company = customer.name
        if (body.contactLinkedin !== undefined) existing.linkedin = contactLinkedin
        if (body.contactEmail !== undefined) {
          if (contactEmail) existing.email = contactEmail
          else delete existing.email
        }
      } else if (contactName || contactTitle || contactEmail || contactLinkedin) {
        flow.people = [...(flow.people ?? []), {
          id: newId(),
          customerId: customer.id,
          name: contactName || contactEmail || "Contact",
          title: contactTitle,
          company: customer.name,
          linkedin: contactLinkedin,
          ...(contactEmail ? { email: contactEmail } : {}),
        }]
      }
    }
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  // ad: save an edited ad.
  if (body.action === "ad") {
    const ad = flow.ads?.find((item) => item.id === body.id)
    if (!ad) return json({ error: "That ad doesn't exist." }, 404)
    Object.assign(ad, adFields(body, flow))
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  // social: save an edited social post's words, and when it is meant to go out.
  if (body.action === "social") {
    const post = flow.social?.posts.find((item) => item.id === body.id)
    if (!post) return json({ error: "That post doesn't exist." }, 404)
    post.text = String(body.text ?? post.text).trim().slice(0, 3000)
    if (body.title !== undefined) post.title = clip(body.title, 200)
    Object.assign(post, imageField(body.image))
    if (body.scheduledAt !== undefined) {
      const scheduledAt = String(body.scheduledAt).trim().slice(0, 40)
      // Moving a post back to drafts clears its slot.
      if (scheduledAt) post.scheduledAt = scheduledAt
      else delete post.scheduledAt
    }
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  if (body.action === "review") {
    const done = body.done !== false
    if (body.step === "ads") {
      const ad = flow.ads?.find((item) => item.id === body.id)
      if (!ad) return json({ error: "That ad doesn't exist." }, 404)
      ad.launched = done
    } else if (body.step === "audiences") {
      flow.reviewed = done ? ["audiences"] : []
    } else {
      return json({ error: "That can't be ticked off." }, 400)
    }
    await ref.set({ flow: { ...flow, updatedAt: new Date().toISOString() } }, { merge: true })
    return json({ flow })
  }

  if (body.action === "email") {
    const email = flow.emails?.find((item) => item.id === body.id)
    if (!email) return json({ error: "That email doesn't exist." }, 404)
    email.subject = String(body.subject ?? email.subject).trim().slice(0, 120)
    email.body = String(body.body ?? email.body).trim().slice(0, 4000)
    if (body.to !== undefined) email.to = String(body.to).trim().slice(0, 200) || undefined
    if (typeof body.sent === "boolean") email.sent = body.sent
    if (body.personId === "") email.personId = ""
    Object.assign(email, emailExtras(body))
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  // image: set (or clear, with an empty url) the uploaded image on a post or an ad.
  if (body.action === "image") {
    const url = String(body.url || "").trim()
    if (url && !UPLOADED.test(url)) return json({ error: "Upload the file first." }, 400)
    const rows: { id: string; image?: string }[] | undefined = body.step === "social" ? flow.social?.posts : body.step === "ads" ? flow.ads : undefined
    const row = rows?.find((item) => item.id === body.id)
    if (!row) return json({ error: "That post or ad doesn't exist." }, 404)
    if (url) row.image = url.slice(0, 2000)
    else delete row.image
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    return json({ flow })
  }

  // pictures: make one for each post, ad or article in this campaign that has none. What can't be made is left without.
  if (body.action === "pictures") {
    const step = body.step
    if (step !== "social" && step !== "ads" && step !== "articles") return json({ error: "Unknown action." }, 400)
    if (body.none === true) return json({ flow })
    const ids = flow.articles?.ids ?? []
    const wanted: { id: string; subject: string }[] = step === "social"
      ? (flow.social?.posts ?? []).filter((post) => !post.image).map((post) => ({ id: post.id, subject: postSubject(post) }))
      : step === "ads"
        ? (flow.ads ?? []).filter((ad) => !ad.image).map((ad) => ({ id: ad.id, subject: adSubject(flow, ad) }))
        : ids.length ? (await listArticles(db, companyId)).filter((item) => ids.includes(item.id) && !item.image).map((item) => ({ id: item.id, subject: `blog article titled "${item.title}".` })) : []
    const { openai: openaiKey } = await platformAiKeys()
    let count = openaiKey ? Math.min(wanted.length, 8) : 0
    // As many as there is room for.
    while (count && await aiProblem(count * IMAGE_CREDITS + (step === "articles" ? 0 : KEEP_CREDITS))) count -= 1
    if (!count) return json({ flow })
    const meter = new AiMeter()
    // Saved one by one, so each shows in the chat as soon as it is made.
    const save = async (id: string, image: string) => {
      if (step === "articles") {
        await db.collection(ARTICLES).doc(id).update({ image })
        return
      }
      // Read again, as someone may have edited the campaign meanwhile.
      await db.runTransaction(async (transaction) => {
        const latest = ((await transaction.get(ref)).data() as Stored | undefined)?.flow
        const rows: { id: string; image?: string }[] = (step === "social" ? latest?.social?.posts : latest?.ads) ?? []
        const row = rows.find((item) => item.id === id)
        if (!latest || !row || row.image) return
        row.image = image
        latest.updatedAt = new Date().toISOString()
        transaction.set(ref, { flow: withoutUndefined(latest) }, { merge: true })
      }, { maxAttempts: 10 })
      if (step !== "social") return
      // The copy in Posts gets it too.
      const copies = await db.collection("campaignCreatives").where("marketingPostId", "==", id).get()
      await Promise.all(copies.docs.filter((item) => item.get("companyId") === companyId && !item.get("mediaUrl")).map((item) => item.ref.update({ mediaUrl: image, mediaType: "image" })))
    }
    await Promise.all(wanted.slice(0, count).map(async ({ id, subject }) => {
      try {
        await save(id, await generateMarketingImage(openaiKey, picturePrompt(flow, subject), `marketing/${companyId}/${step}`, meter))
        void recordPlatformUsage("marketingImages").catch(() => undefined)
      } catch (error) {
        console.error("Campaign picture failed", error)
      }
    }))
    await meter.charge(db, companyId).catch((error) => console.error("Charging for pictures failed", error))
    return json({ flow: ((await ref.get()).data() as Stored | undefined)?.flow ?? flow })
  }

  // generate-image: make an image for a post or ad with OpenAI's image model. Running it again retries.
  if (body.action === "generate-image") {
    const forAds = body.step === "ads"
    const rows: { id: string; image?: string; title?: string; text?: string; headline?: string; audienceId?: string }[] | undefined =
      body.step === "social" ? flow.social?.posts : forAds ? flow.ads : undefined
    const row = rows?.find((item) => item.id === body.id)
    if (!row) return json({ error: "That post or ad doesn't exist." }, 404)
    const { openai: openaiKey } = await platformAiKeys()
    if (!openaiKey) return json({ error: "The AI isn't set up yet. Please contact support." }, 503)
    const problem = await aiProblem(IMAGE_CREDITS)
    if (problem) return json({ error: problem }, 402)
    const meter = new AiMeter()
    const subject = forAds ? adSubject(flow, row) : postSubject(row)
    const prompt = picturePrompt(flow, subject)
    try {
      const image = await generateMarketingImage(openaiKey, prompt, `marketing/${companyId}/${forAds ? "ads" : "social"}`, meter)
      await meter?.charge(db, companyId)
      void recordPlatformUsage("marketingImages").catch(() => undefined)
      if (forAds && body.previewOnly === true) return json({ image })
      row.image = image
      await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
      return json({ flow })
    } catch (error) {
      console.error("Marketing image generation failed", error)
      const text = error instanceof Error ? error.message : ""
      const message = /^Image generation isn.t set up/.test(text) ? text
        : /quota|credit|billing|exceeded|RESOURCE_EXHAUSTED|429/i.test(text) ? "Out of image credits."
        : "Couldn't generate the image."
      return json({ error: message }, 502)
    }
  }

  // find-emails: look up addresses for decision makers that don't have one. ids limits it to some people.
  if (body.action === "find-emails") {
    if (!flow.people?.length) return json({ error: "Find decision makers first." }, 400)
    if (!isAdmin) await ensureSubscription(db, companyId)
    const [hunter, { firecrawl }] = await Promise.all([
      getPlatformSecret("HUNTER_API_KEY", process.env.HUNTER_API_KEY || ""),
      platformAiKeys(),
    ])
    if (!hunter && !firecrawl) return json({ error: "Email finding isn't set up yet. Add a Hunter or Firecrawl API key." }, 503)
    const only = Array.isArray(body.ids) ? new Set(body.ids.map(String)) : null
    // Asking again for one person looks again, even if the last look found nothing.
    const wanted = flow.people.filter((person) => (only ? only.has(person.id) : !person.email && person.emailSource !== "none"))
    if (!wanted.length) return json({ flow })
    // Each address found counts as one of the month's leads; finding nothing doesn't.
    const hold = await holdLeads(db, companyId, wanted.length, isAdmin)
    if (!hold.ok) return json({ error: hold.error }, 402)
    const targets = wanted.slice(0, hold.taken)
    const fresh = targets.map(({ email: _email, emailSource: _source, emailScore: _score, ...person }) => person)
    let found: Awaited<ReturnType<typeof findEmails>>
    try {
      found = await findEmails({ hunter, firecrawl }, fresh, flow.customers ?? [])
    } catch (error) {
      await hold.giveBack(hold.taken)
      throw error
    }
    await hold.giveBack(hold.taken - found.filter((person) => person.email).length)
    // An address found before is kept when a second look finds nothing.
    flow.people = flow.people.map((person) => {
      const update = found.find((item) => item.id === person.id)
      return update && (update.email || !person.email) ? update : person
    })
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    void recordPlatformUsage("marketingEmailLookups", targets.length).catch(() => undefined)
    return json({ flow })
  }

  const loadLeadTools = async () => {
    const [{ firecrawl, openai }, apollo, hunter] = await Promise.all([
      platformAiKeys(),
      getPlatformSecret("APOLLO_API_KEY", process.env.APOLLO_API_KEY || ""),
      getPlatformSecret("HUNTER_API_KEY", process.env.HUNTER_API_KEY || ""),
    ])
    if (!firecrawl) return { error: json({ error: "Web research isn't set up yet. Please contact support." }, 503) }
    if (!openai) return { error: json({ error: "The AI isn't set up yet. Please contact support." }, 503) }
    const problem = await aiProblem()
    if (problem) return { error: json({ error: problem }, 402) }
    return { firecrawl, openai, apollo, hunter, meter: new AiMeter() }
  }

  // find-contacts: look up decision makers (and their emails) for companies without one yet. ids limits it to specific companies.
  if (body.action === "find-contacts") {
    if (!flow.customers?.length) return json({ error: "Find leads first." }, 400)
    const tools = await loadLeadTools()
    if ("error" in tools) return tools.error
    const only = Array.isArray(body.ids) ? new Set(body.ids.map(String)) : null
    const wanted = flow.customers.filter((customer) => (!only || only.has(customer.id)) && !flow.people?.some((person) => person.customerId === customer.id))
    if (!wanted.length) return json({ flow })
    const hold = await holdLeads(db, companyId, wanted.length, isAdmin)
    if (!hold.ok) return json({ error: hold.error }, 402)
    const targets = wanted.slice(0, hold.taken)
    let withEmail: NonNullable<FlowState["people"]>
    try {
      const found = await runDecisionMakers(tools, { ...flow, customers: targets })
      withEmail = await findEmails({ hunter: tools.hunter, firecrawl: tools.firecrawl }, found, targets)
    } catch (error) {
      await hold.giveBack(hold.taken)
      throw error
    }
    await hold.giveBack(hold.taken - withEmail.length)
    await tools.meter?.charge(db, companyId)
    if (!withEmail.length) return json({ flow })
    flow.people = [...(flow.people ?? []), ...withEmail]
    await ref.set({ flow: withoutUndefined({ ...flow, updatedAt: new Date().toISOString() }) }, { merge: true })
    void recordPlatformUsage("marketingFlowSteps").catch(() => undefined)
    return json({ flow })
  }

  // find-more: search for more leads and add the new companies (and their contacts)
  // to the list, leaving what's already there and the later steps untouched.
  if (body.action === "find-more") {
    if (!flow.customers) return json({ error: "Find leads first." }, 400)
    const tools = await loadLeadTools()
    if ("error" in tools) return tools.error
    const { firecrawl, hunter } = tools
    const hold = await holdLeads(db, companyId, LEADS_PER_SEARCH, isAdmin)
    if (!hold.ok) return json({ error: hold.error }, 402)
    const key = (customer: { url: string; name: string }) => hostOf(customer.url) || customer.name.toLowerCase()
    const known = new Set((flow.customers ?? []).map(key))
    // A fresh search of the same audiences; "No companies found" just means nothing new.
    let fresh: NonNullable<FlowState["customers"]> = []
    try {
      fresh = await runFlowStep(tools, "customers", flow)
    } catch (error) {
      if (!/found\.$/.test(error instanceof Error ? error.message : "")) {
        console.error("Marketing find-more failed", error)
        await hold.giveBack(hold.taken)
        return json({ error: "Couldn't find more leads." }, 502)
      }
    }
    const added = fresh.filter((customer) => !known.has(key(customer))).slice(0, hold.taken)
    await hold.giveBack(hold.taken - added.length)
    if (!added.length) {
      await tools.meter?.charge(db, companyId)
      return json({ flow })
    }
    let withEmail: NonNullable<FlowState["people"]>
    try {
      const found = await runDecisionMakers(tools, { ...flow, customers: added })
      withEmail = await findEmails({ hunter, firecrawl }, found, added)
    } catch (error) {
      await hold.giveBack(added.length)
      throw error
    }
    const next: FlowState = withoutUndefined({
      ...flow,
      customers: [...(flow.customers ?? []), ...added],
      people: [...(flow.people ?? []), ...withEmail],
      updatedAt: new Date().toISOString(),
    })
    await ref.set({ flow: next }, { merge: true })
    await tools.meter?.charge(db, companyId)
    void recordPlatformUsage("marketingFlowSteps").catch(() => undefined)
    return json({ flow: next })
  }

  // skip: mark a step done with nothing in it, so the run can carry on. Research can't be skipped.
  if (body.action === "skip") {
    if (!isFlowStep(body.step) || body.step === "research") return json({ error: "That step can't be skipped." }, 400)
    const skippedStep: FlowStep = body.step
    const next: FlowState = { ...flow, [skippedStep]: EMPTY_STEP[skippedStep], skipped: Array.from(new Set([...(flow.skipped ?? []), skippedStep])), updatedAt: new Date().toISOString() }
    for (const later of stepsAfter(skippedStep)) delete next[later]
    // People ride with customers, not as their own step, so a skipped customers step clears them too.
    if (skippedStep === "customers") next.people = []
    next.skipped = next.skipped?.filter((key) => !stepsAfter(skippedStep).includes(key))
    next.reviewed = next.reviewed?.filter((key) => key !== skippedStep && !stepsAfter(skippedStep).includes(key))
    // update, not a merge, so the cleared later steps are really gone.
    await ref.update({ flow: withoutUndefined(next) })
    return json({ flow: next })
  }

  if (body.action !== "run" || !isFlowStep(body.step)) return json({ error: "Unknown action." }, 400)
  const step: FlowStep = body.step

  // Each step needs the one before it. Articles only need the research, so the Library can write them any time.
  const index = FLOW_STEPS.findIndex((item) => item.key === step)
  const needs = step === "articles" ? "research" : FLOW_STEPS[index - 1]?.key
  if (needs && !flow[needs]) return json({ error: "Run the step before this one first." }, 400)

  const billing = isAdmin ? null : await ensureSubscription(db, companyId)

  // A run starts at research. That's what the plan's monthly runs count.
  let runs = counted.runMonth === thisMonth() ? counted.runsThisMonth ?? 0 : 0
  // A company without a website is described in the chat instead, and that becomes its profile.
  // A project started from a description runs research from that description when nothing else is given.
  if (step === "research" && !body.website && !String(body.description || "").trim() && project?.description && !project.website) {
    body.name = body.name || project.title
    body.description = project.description
  }
  const described = step === "research" && !body.website && Boolean(String(body.name || "").trim() && String(body.description || "").trim())
  if (step === "research") {
    const website = String(body.website || (described ? "" : flow.website) || "").trim().slice(0, 300)
    if (!described && (!website || !/^[^\s]+\.[^\s]+$/.test(website.replace(/^https?:\/\//, "")))) return json({ error: "Enter your website address." }, 400)
    // Older plans were sold with a number of runs a month as well.
    if (billing && !planLimits(billing as Billing)) {
      const plan = PLANS[currentPlan(billing as Parameters<typeof currentPlan>[0])]
      if (runs >= plan.pulseScans) {
        return json({ error: `Your ${plan.name} plan includes ${plan.pulseScans} ${plan.pulseScans === 1 ? "run" : "runs"} a month. Upgrade your plan for more.` }, 402)
      }
    }
    flow.website = website || flow.website || ""
    runs += 1
  }
  const profile = described
    ? {
        name: String(body.name).trim().slice(0, 120),
        website: flow.website || "",
        summary: String(body.description).trim().slice(0, 600),
        keywords: (Array.isArray(body.keywords) ? body.keywords : []).filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim().slice(0, 40)).slice(0, 8),
      }
    : null

  const { firecrawl, openai } = await platformAiKeys()
  if (!firecrawl && !profile) return json({ error: "Web research isn't set up yet. Please contact support." }, 503)
  if (!openai) return json({ error: "The AI isn't set up yet. Please contact support." }, 503)

  // Find leads finds the companies and a contact at each, so the contact databases
  // (Apollo, then Hunter) are loaded for it. Whichever has the person wins.
  const [apollo, hunter] = step === "customers"
    ? await Promise.all([
        getPlatformSecret("APOLLO_API_KEY", process.env.APOLLO_API_KEY || ""),
        getPlatformSecret("HUNTER_API_KEY", process.env.HUNTER_API_KEY || ""),
      ])
    : ["", ""]
  const problem = profile ? "" : await aiProblem()
  if (problem) return json({ error: problem }, 402)
  const meter = new AiMeter()
  // Finding leads also counts towards the month's leads.
  const hold: LeadHold = step === "customers"
    ? await holdLeads(db, companyId, LEADS_PER_SEARCH, isAdmin)
    : { ok: true, taken: 0, giveBack: async () => undefined }
  if (!hold.ok) return json({ error: hold.error }, 402)
  let kept = hold.taken
  let saved = false
  // Every step works towards the campaign's goal. The first campaign's built-in one says nothing useful.
  // The company's own run is that first campaign's, also when no campaign is named.
  const goal = (project ?? await loadProject(db, companyId, firstProjectId(companyId)))?.goal
  const run: RunState = { ...flow, ...(goal && goal !== FIRST_GOAL ? { goal } : {}) }
  try {
    let result = profile ?? (step === "articles"
      ? { ids: await addArticles(db, companyId, await writeArticles({ firecrawl, openai, meter }, run, (await listArticles(db, companyId)).map((item) => item.title))) }
      : await runFlowStep({ firecrawl, openai, hunter, apollo, meter }, step, run))
    // Find leads also finds the contact at each company, with their email where one
    // can be found. No contact found is fine: the company is still a lead.
    let people: NonNullable<FlowState["people"]> | undefined
    if (step === "customers") {
      const customers = (result as NonNullable<FlowState["customers"]>).slice(0, hold.taken)
      result = customers
      kept = customers.length
      const found = await runDecisionMakers({ firecrawl, openai, hunter, apollo, meter }, { ...run, customers })
      people = await findEmails({ hunter, firecrawl }, found, customers)
    }
    const next: FlowState = withoutUndefined({
      ...flow,
      [step]: result,
      ...(step === "customers" ? { people } : {}),
      skipped: (flow.skipped ?? []).filter((key) => key !== step && !stepsAfter(step).includes(key)),
      reviewed: (flow.reviewed ?? []).filter((key) => key !== step && !stepsAfter(step).includes(key)),
      updatedAt: new Date().toISOString(),
    })
    for (const later of stepsAfter(step)) delete next[later]
    // People live with customers: clear them whenever the customers they belong to go.
    if (!next.customers) delete next.people
    const batch = db.batch()
    // set without merge, so cleared steps are really gone.
    batch.set(ref, { companyId, ...(project ? { projectId: project.id } : {}), flow: next, runMonth: thisMonth(), runsThisMonth: runs, updatedAt: FieldValue.serverTimestamp() })
    if (separate) batch.set(counter, { runMonth: thisMonth(), runsThisMonth: runs }, { merge: true })
    await batch.commit()
    await hold.giveBack(hold.taken - kept).catch((error) => console.error("Returning unused leads failed", error))
    saved = true
    await meter?.charge(db, companyId)
    if (step === "research" && !caller.website && flow.website) {
      await db.collection("organizations").doc(companyId).set({ website: flow.website }, { merge: true })
    }
    if (step === "social") await copySocialPosts(db, ref, companyId, next, [], project?.id).catch((error) => console.error("Copying social posts failed", error))
    void recordPlatformUsage("marketingFlowSteps").catch(() => undefined)
    return json({ flow: next })
  } catch (error) {
    console.error(`Marketing step ${step} failed`, error)
    // Nothing was saved, so nothing is charged.
    if (!saved) await hold.giveBack(hold.taken).catch(() => undefined)
    const text = error instanceof Error ? error.message : String(error ?? "")
    const message = (/website|first\.|found\.$/.test(text) ? text
      : /quota|credit|billing|insufficient/i.test(text) ? "Out of AI credits."
      : /fetch failed|network|timeout|timed out|ECONN|ENOTFOUND|socket/i.test(text) ? "Network error."
      : "That step didn't finish.")
    // Outside production, pass the raw error back so it shows in the browser Network tab and the UI.
    const detail = process.env.NODE_ENV === "production"
      ? undefined
      : [text, (error as { status?: number }).status, (error as { code?: string }).code].filter(Boolean).join(" · ").slice(0, 600)
    return json(detail ? { error: message, detail } : { error: message }, 502)
  }
}
