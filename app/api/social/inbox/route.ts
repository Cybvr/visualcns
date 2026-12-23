import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { authorizeSocial, companyAccountIds, socialApi, SocialApiError, socialFailure } from "@/lib/server/social-api"
import { markAnswered } from "@/lib/server/sentiment"
import { readInbox } from "@/lib/server/social-inbox"
import type { InboxItem } from "@/lib/social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's DMs, comments, Google reviews and mentions in one list.
 * - GET ?companyId=                         newest first: what webhooks saved plus a fresh read from SocialAPI
 * - POST { companyId, item, text }           reply to one
 */

function failure(error: unknown) {
  const { body, status } = socialFailure(error)
  return NextResponse.json(body, { status })
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db } = await authorizeSocial(request, companyId)
    const { items, missed } = await readInbox(db, companyId)
    return NextResponse.json({ items, missed })
  } catch (error) {
    return failure(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; item?: Partial<InboxItem>; text?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const reply = typeof body.text === "string" ? body.text.trim() : ""
    const item = body.item ?? {}
    const { db } = await authorizeSocial(request, companyId)
    if (!reply) return NextResponse.json({ error: "Write a reply first." }, { status: 400 })
    const ours = new Set((await companyAccountIds(db, companyId)).map((account) => account.id))
    if (!item.accountId || !ours.has(item.accountId)) return NextResponse.json({ error: "That message isn't for this company's accounts." }, { status: 404 })

    if (item.kind === "message" && item.conversationId) {
      await socialApi(`/inbox/conversations/${encodeURIComponent(item.conversationId)}/messages`, { method: "POST", body: { text: reply } })
    } else if (item.kind === "comment" && item.postId) {
      await socialApi(`/inbox/comments/${encodeURIComponent(item.postId)}`, { method: "POST", body: { text: reply, account_id: item.accountId, comment_id: item.commentId || item.id } })
    } else if (item.kind === "review" && item.id) {
      await socialApi(`/inbox/reviews/${encodeURIComponent(item.id)}/reply`, { method: "POST", body: { account_id: item.accountId, text: reply } })
    } else {
      return NextResponse.json({ error: "Replies aren't supported for this one. Open it on the platform instead." }, { status: 400 })
    }

    if (item.id && item.kind) {
      await markAnswered(db, companyId, item as InboxItem)
      // Only items a webhook saved are kept here; others are read fresh each time.
      await db.collection("socialInbox").doc(item.id).update({ replied: true, updatedAt: FieldValue.serverTimestamp() }).catch(() => undefined)
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof SocialApiError && error.status === 501) {
      return NextResponse.json({ error: "This platform doesn't allow replies from outside its app." }, { status: 400 })
    }
    return failure(error)
  }
}
