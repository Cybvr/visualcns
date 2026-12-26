import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { authorizeSocial, canPublish, companyAccountIds, listOf, socialApi, SocialApiError, socialApiKey, socialFailure, text } from "@/lib/server/social-api"
import { createShare, removeShare } from "@/lib/server/marketing-shares"
import { loadProject } from "@/lib/server/marketing-projects"
import { publishStateFrom, type PostPublish } from "@/lib/social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Sends posts to the company's social accounts.
 * - POST { companyId, creativeId, accountIds, scheduledAt? }   an approved campaign post, now or at scheduledAt (ISO)
 * - POST { companyId, post: { body, mediaUrl?, mediaType? }, accountIds, scheduledAt? }
 *                                                              a new post; sent for approval when the writer can't post
 * - GET ?companyId=&creativeId=                               refresh its status from SocialAPI
 * - DELETE { companyId, creativeId }                           cancel a scheduled post
 * - DELETE { companyId, creativeId, remove: true }             delete a post that isn't scheduled
 * - PATCH { companyId, creativeId?, ... }                      save a post from its page; without an id, start one
 */

function failure(error: unknown) {
  const { body, status } = socialFailure(error)
  return NextResponse.json(body, { status })
}

async function loadCreative(db: FirebaseFirestore.Firestore, companyId: string, creativeId: string) {
  const ref = db.collection("campaignCreatives").doc(creativeId)
  const creative = creativeId ? (await ref.get()).data() : undefined
  if (!creative || creative.companyId !== companyId) throw new SocialApiError("We couldn't find that post.", 404)
  return { ref, creative }
}

/** SocialAPI's post, in the shape we keep on the campaign post. */
function publishFrom(post: Record<string, unknown>, previous: Partial<PostPublish>): Partial<PostPublish> {
  const targets = listOf(post.targets).map((target) => ({
    accountId: text(target.account_id),
    platform: text(target.platform),
    status: text(target.status),
    ...(text(target.permalink) ? { permalink: text(target.permalink) } : {}),
    ...(target.error ? { error: typeof target.error === "string" ? target.error : text((target.error as Record<string, unknown>).message) } : {}),
  }))
  const status = text(post.status)
  const state = publishStateFrom(status)
  return {
    ...(status ? { state } : {}),
    postId: text(post.id) || previous.postId || "",
    ...(targets.length ? { targets } : {}),
    ...(status && (state === "published" || state === "partial") ? { publishedAt: previous.publishedAt || new Date().toISOString() } : {}),
  }
}

/** Sends a post's words and picture to SocialAPI and returns what we keep on the campaign post. */
async function send(uid: string, content: { body: string; mediaUrl: string }, accountIds: string[], scheduledAt: string): Promise<PostPublish> {
  const post = await socialApi("/posts", {
    method: "POST",
    body: {
      text: content.body,
      targets: accountIds.map((account_id) => ({ account_id })),
      ...(content.mediaUrl ? { media: [{ source_type: "url", source: content.mediaUrl }] } : {}),
      ...(scheduledAt ? { scheduled_at: scheduledAt } : { publish_now: true }),
    },
  })
  return {
    state: scheduledAt ? "scheduled" : "publishing",
    postId: "",
    accountIds,
    ...(scheduledAt ? { scheduledAt } : {}),
    by: uid,
    ...publishFrom(post, {}),
  }
}

function readSchedule(value: unknown): string | NextResponse {
  if (typeof value !== "string" || !value) return ""
  const at = new Date(value)
  if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) return NextResponse.json({ error: "Pick a time at least a minute from now." }, { status: 400 })
  return at.toISOString()
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; creativeId?: unknown; post?: { body?: unknown; mediaUrl?: unknown; mediaType?: unknown }; accountIds?: unknown; scheduledAt?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const creativeId = typeof body.creativeId === "string" ? body.creativeId.trim() : ""
    const { db, org, role, uid } = await authorizeSocial(request, companyId)
    const allowed = canPublish(role, org) && Boolean(await socialApiKey())

    const linked = new Set((await companyAccountIds(db, companyId)).map((account) => account.id))
    const accountIds = Array.isArray(body.accountIds) ? body.accountIds.filter((id): id is string => typeof id === "string" && linked.has(id)) : []
    const scheduledAt = readSchedule(body.scheduledAt)
    if (scheduledAt instanceof NextResponse) return scheduledAt

    // A new post written on the Social page. It goes straight out when the
    // writer may post; otherwise it waits for a company admin with the chosen accounts and time.
    if (!creativeId) {
      const words = typeof body.post?.body === "string" ? body.post.body.trim() : ""
      const mediaUrl = typeof body.post?.mediaUrl === "string" && /^https:\/\//.test(body.post.mediaUrl) ? body.post.mediaUrl : ""
      const mediaType = body.post?.mediaType === "video" ? "video" : "image"
      if (!words && !mediaUrl) return NextResponse.json({ error: "Write something or add a picture." }, { status: 400 })
      if (allowed && !accountIds.length) return NextResponse.json({ error: "Pick at least one connected account." }, { status: 400 })
      const ref = db.collection("campaignCreatives").doc()
      const firstLine = words.split("\n")[0].slice(0, 60)
      await ref.set({
        companyId,
        projectId: "",
        title: firstLine || "Post",
        url: "",
        type: "text",
        kind: "content",
        body: words,
        ...(mediaUrl ? { mediaUrl, mediaType } : {}),
        postedBy: "Founder",
        status: allowed ? "Approved" : "Draft",
        // What the client asked for, so the company admin can approve and send it as asked.
        ...(!allowed ? { request: { accountIds, ...(scheduledAt ? { scheduledAt } : {}), by: uid } } : {}),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
      if (!allowed) return NextResponse.json({ creativeId: ref.id, queued: true })
      const publish = await send(uid, { body: words, mediaUrl }, accountIds, scheduledAt)
      await ref.update({ publish, updatedAt: FieldValue.serverTimestamp() })
      return NextResponse.json({ creativeId: ref.id, publish })
    }

    if (!canPublish(role, org)) return NextResponse.json({ error: "Your company admin posts for you. Ask them to switch on posting for your account." }, { status: 403 })
    const { ref, creative } = await loadCreative(db, companyId, creativeId)
    if (creative.status !== "Approved") return NextResponse.json({ error: "Only approved posts can go out." }, { status: 400 })
    const current = creative.publish as PostPublish | undefined
    if (current && ["scheduled", "publishing", "published", "partial"].includes(current.state)) {
      return NextResponse.json({ error: "This post is already scheduled or posted." }, { status: 409 })
    }
    if (!accountIds.length) return NextResponse.json({ error: "Pick at least one connected account." }, { status: 400 })

    const publish = await send(uid, { body: text(creative.body), mediaUrl: text(creative.mediaUrl) }, accountIds, scheduledAt)
    await ref.update({ publish, request: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ publish })
  } catch (error) {
    return failure(error)
  }
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const creativeId = request.nextUrl.searchParams.get("creativeId")?.trim() || ""
    const { db } = await authorizeSocial(request, companyId)
    const { ref, creative } = await loadCreative(db, companyId, creativeId)
    const current = creative.publish as PostPublish | undefined
    if (!current?.postId) return NextResponse.json({ publish: current ?? null })
    const post = await socialApi(`/posts/${encodeURIComponent(current.postId)}`)
    const publish = { ...current, ...publishFrom(post, current) }
    await ref.update({ publish })
    return NextResponse.json({ publish })
  } catch (error) {
    return failure(error)
  }
}

/** Saves what a post's own page edits. Only the fields sent change. */
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const companyId = text(body.companyId).trim()
    const { db, uid } = await authorizeSocial(request, companyId)
    const existing = text(body.creativeId) ? await loadCreative(db, companyId, text(body.creativeId)) : null
    const ref = existing?.ref ?? db.collection("campaignCreatives").doc()
    const patch: Record<string, unknown> = {}

    if (["title", "body", "mediaUrl"].some((key) => key in body)) {
      const state = (existing?.creative.publish as PostPublish | undefined)?.state
      if (state && ["scheduled", "publishing", "published", "partial"].includes(state)) {
        return NextResponse.json({ error: state === "scheduled" ? "This post is scheduled. Cancel it first to change it." : "This post has already gone out." }, { status: 409 })
      }
    }
    if ("title" in body) patch.title = text(body.title).trim().slice(0, 200)
    if ("body" in body) patch.body = text(body.body).trim().slice(0, 10_000)
    if ("mediaUrl" in body) {
      const url = text(body.mediaUrl)
      if (url && !/^https:\/\//.test(url)) return NextResponse.json({ error: "Upload the file first." }, { status: 400 })
      patch.mediaUrl = url || FieldValue.delete()
      patch.mediaType = !url ? FieldValue.delete() : body.mediaType === "video" ? "video" : "image"
    }
    if ("plannedPublishAt" in body) patch.plannedPublishAt = text(body.plannedPublishAt).slice(0, 40)
    if ("plannedAccountIds" in body) {
      const linked = new Set((await companyAccountIds(db, companyId)).map((account) => account.id))
      patch.plannedAccountIds = Array.isArray(body.plannedAccountIds) ? body.plannedAccountIds.filter((id) => typeof id === "string" && linked.has(id)) : []
    }
    if (body.marketingProjectId) {
      const project = await loadProject(db, companyId, text(body.marketingProjectId))
      if (!project) return NextResponse.json({ error: "Campaign not found." }, { status: 404 })
      patch.marketingProjectId = project.id
    }
    // For someone who can't post themselves: hand it to the company admin with the accounts and time picked.
    if (body.askApproval === true && existing) {
      const at = new Date(text(body.scheduledAt))
      patch.request = {
        accountIds: Array.isArray(existing.creative.plannedAccountIds) ? existing.creative.plannedAccountIds : [],
        ...(Number.isNaN(at.getTime()) ? {} : { scheduledAt: at.toISOString() }),
        by: uid,
      }
    }
    if (typeof body.anyone === "boolean" && existing) {
      const shareId = text(existing.creative.shareId)
      if (body.anyone && !shareId) patch.shareId = await createShare(db, { companyId, kind: "post", path: ref.path, itemId: ref.id })
      if (!body.anyone && shareId) {
        await removeShare(db, shareId)
        patch.shareId = FieldValue.delete()
      }
    }

    if (existing) {
      await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() })
    } else {
      if (!patch.title && !patch.body && !text(body.mediaUrl)) return NextResponse.json({ error: "Write something or add a picture." }, { status: 400 })
      const fields = Object.fromEntries(Object.entries(patch).filter(([, value]) => !(value instanceof FieldValue)))
      await ref.set({
        projectId: "", url: "", type: "text", kind: "content", postedBy: "Founder", status: "Draft",
        ...fields, companyId,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      })
    }
    return NextResponse.json({ creativeId: ref.id })
  } catch (error) {
    return failure(error)
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; creativeId?: unknown; remove?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const creativeId = typeof body.creativeId === "string" ? body.creativeId.trim() : ""
    const { db, org, role } = await authorizeSocial(request, companyId)
    if (body.remove === true) {
      if (role !== "manager") return NextResponse.json({ error: "Only a company admin can delete posts." }, { status: 403 })
      const { ref, creative } = await loadCreative(db, companyId, creativeId)
      if ((creative.publish as PostPublish | undefined)?.state === "scheduled") return NextResponse.json({ error: "This post is scheduled. Cancel it first." }, { status: 409 })
      if (creative.shareId) await removeShare(db, text(creative.shareId))
      await ref.delete()
      return NextResponse.json({ ok: true })
    }
    if (!canPublish(role, org)) return NextResponse.json({ error: "Ask your company admin to cancel this post." }, { status: 403 })
    const { ref, creative } = await loadCreative(db, companyId, creativeId)
    const current = creative.publish as PostPublish | undefined
    if (!current || current.state !== "scheduled") return NextResponse.json({ error: "Only scheduled posts can be cancelled." }, { status: 400 })
    if (current.postId) {
      await socialApi(`/posts/${encodeURIComponent(current.postId)}`, { method: "DELETE" }).catch((error) => {
        if (!(error instanceof SocialApiError && error.status === 404)) throw error
      })
    }
    // Cleared rather than marked cancelled, so the post can be scheduled again.
    await ref.update({ publish: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return failure(error)
  }
}
