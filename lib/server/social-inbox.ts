import { companyAccountIds, listOf, socialApi, text } from "@/lib/server/social-api"
import type { InboxItem, InboxKind } from "@/lib/social"

/**
 * SocialAPI's DMs, comments, reviews and mentions in one shape. Field names
 * vary a little between endpoints and webhooks, so each value is looked for
 * under the names SocialAPI uses.
 */

type Raw = Record<string, unknown>

function record(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {}
}

function first(...values: unknown[]) {
  for (const value of values) {
    const found = text(value)
    if (found) return found
  }
  return ""
}

function millis(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "number" && value > 0) return value < 1e12 ? value * 1000 : value
    if (typeof value === "string" && value) {
      const parsed = Date.parse(value)
      if (!Number.isNaN(parsed)) return parsed
    }
  }
  return 0
}

const KINDS: Record<string, InboxKind> = {
  dm: "message", message: "message", direct_message: "message", conversation: "message",
  comment: "comment", reply: "comment",
  review: "review",
  mention: "mention",
}

export function kindFrom(value: string, fallback: InboxKind): InboxKind {
  return KINDS[value.toLowerCase().replace(/\.received$|\.updated$/, "")] ?? fallback
}

export function toInboxItem(source: Raw, fallbackKind: InboxKind, extra: Partial<InboxItem> = {}): InboxItem | null {
  // Review webhooks put the review itself one level down.
  const raw: Raw = { ...source, ...record(source.review) }
  const author = record(raw.author ?? raw.from ?? raw.reviewer ?? raw.participant ?? raw.sender)
  const content = record(raw.content)
  const lastMessage = record(raw.last_message ?? raw.latest_message)
  const id = first(raw.id, raw.interaction_id, raw.review_id, raw.comment_id, raw.conversation_id)
  if (!id) return null
  const kind = kindFrom(first(raw.type, raw.kind), fallbackKind)
  const rating = Number(raw.rating ?? raw.star_rating ?? raw.stars)
  const reply = raw.reply ?? raw.review_reply ?? raw.replied_at
  return {
    id,
    kind,
    platform: first(raw.platform, extra.platform).replace(/_(fb|page)$/, ""),
    accountId: first(raw.account_id, extra.accountId),
    authorName: first(author.name, author.display_name, author.username, raw.author_name, raw.author_username, raw.participant_name) || "Someone",
    ...(first(author.avatar_url, author.avatar, author.profile_picture_url, author.picture) ? { authorAvatar: first(author.avatar_url, author.avatar, author.profile_picture_url, author.picture) } : {}),
    text: first(content.text, raw.text, raw.message, raw.comment, lastMessage.text, record(lastMessage.content).text),
    at: millis(raw.last_message_at, raw.created_at, raw.received_at, raw.timestamp, raw.created_time, raw.updated_at, lastMessage.created_at) || Date.now(),
    ...(first(raw.permalink, raw.url) ? { permalink: first(raw.permalink, raw.url) } : {}),
    ...(Number.isFinite(rating) && rating > 0 ? { rating } : {}),
    ...(kind === "message" ? { conversationId: first(raw.conversation_id, extra.conversationId, fallbackKind === "message" && !raw.conversation_id ? id : "") } : {}),
    ...(kind === "comment" ? { postId: first(raw.post_id, raw.platform_post_id, extra.postId), commentId: first(raw.comment_id, id) } : {}),
    ...(reply ? { replied: true } : {}),
    ...Object.fromEntries(Object.entries(extra).filter(([key]) => !["platform", "accountId", "conversationId", "postId"].includes(key))),
  }
}

export function inboxItemsFrom(value: unknown, kind: InboxKind, extra: Partial<InboxItem> = {}) {
  return listOf(value).map((raw) => toInboxItem(raw, kind, extra)).filter((item): item is InboxItem => Boolean(item))
}

const COMMENT_POSTS = 10
const CONVERSATIONS = 30
const REVIEW_PLATFORMS = ["google", "app_store_connect"]

type Account = { id: string; platform?: string }

/** What the customer last wrote in each conversation. Ones where only we have written are left out. */
async function readConversations(account: Account) {
  const conversations = listOf(await socialApi("/inbox/conversations", { query: { account_id: account.id, limit: String(CONVERSATIONS) } }))
  const items = await Promise.all(conversations.map(async (conversation) => {
    const id = text(conversation.id)
    const customer = text(conversation.participant_id)
    if (!id || !customer) return []
    const messages = listOf(await socialApi(`/inbox/conversations/${encodeURIComponent(id)}/messages`))
      .sort((a, b) => millis(b.created_at) - millis(a.created_at))
    const theirs = messages.find((message) => text(message.sender_id) === customer && text(message.text))
    if (!theirs) return []
    return [{
      ...toInboxItem(conversation, "message", { platform: account.platform, accountId: account.id }),
      id, kind: "message", conversationId: id, text: text(theirs.text), at: millis(theirs.created_at),
      ...(text(messages[0].sender_id) !== customer ? { replied: true } : {}),
    } as InboxItem]
  }))
  return items.flat()
}

async function readReviews(account: Account) {
  return inboxItemsFrom(await socialApi(`/inbox/reviews/${encodeURIComponent(account.id)}`, { query: { limit: "50" } }), "review", { platform: account.platform, accountId: account.id })
}

/** Comments on the latest posts. The company's own aren't returned, but mark what they answer as replied; `own` collects their ids. */
async function readComments(account: Account, own: Set<string>) {
  const posts = listOf(await socialApi("/inbox/comments", { query: { account_id: account.id, min_comments: "1", limit: String(COMMENT_POSTS) } }))
  const lists = await Promise.all(posts.map(async (post) => {
    const postId = text(post.platform_id) || text(post.id)
    if (!postId) return []
    const comments = listOf(await socialApi(`/inbox/comments/${encodeURIComponent(postId)}`, { query: { account_id: account.id, limit: "100" } }))
    const ours = comments.filter((comment) => comment.is_owner === true)
    for (const comment of ours) own.add(text(comment.id))
    const answered = new Set(ours.map((comment) => text(comment.parent_id)).filter(Boolean))
    return comments.filter((comment) => comment.is_owner !== true).flatMap((comment) => {
      const item = toInboxItem(comment, "comment", { platform: account.platform, accountId: account.id, postId, ...(text(post.permalink) ? { permalink: text(post.permalink) } : {}) })
      if (!item) return []
      return [answered.has(text(comment.id)) || answered.has(text(comment.platform_id)) ? { ...item, replied: true } : item]
    })
  }))
  return lists.flat()
}

/** A company's inbox, newest first: what webhooks saved plus a fresh read from SocialAPI. `missed` names the reads that failed. */
export async function readInbox(db: FirebaseFirestore.Firestore, companyId: string, limit = 200) {
  const missed: string[] = []
  const accounts = await companyAccountIds(db, companyId)
  const accountIds = new Set(accounts.map((account) => account.id))
  if (!accounts.length) return { items: [] as InboxItem[], missed, accountIds }

  const saved = await db.collection("socialInbox").where("companyId", "==", companyId).orderBy("at", "desc").limit(limit).get()
  const items = new Map<string, InboxItem>()
  for (const doc of saved.docs) {
    const { companyId: _companyId, ...item } = doc.data()
    items.set(doc.id, item as InboxItem)
  }

  // Reads are free on SocialAPI; any that fail just leave what webhooks saved.
  const own = new Set<string>()
  const read = async (label: string, run: () => Promise<InboxItem[]>) => {
    try {
      for (const item of await run()) {
        const replied = item.replied || items.get(item.id)?.replied
        items.set(item.id, { ...items.get(item.id), ...item, ...(replied ? { replied } : {}) })
      }
    } catch (error) {
      console.error(`Social inbox: ${label} failed`, error)
      missed.push(label)
    }
  }
  await Promise.all(accounts.flatMap((account) => REVIEW_PLATFORMS.includes(account.platform || "")
    ? [read("reviews", () => readReviews(account))]
    : [read("messages", () => readConversations(account)), read("comments", () => readComments(account, own))]))
  for (const id of own) items.delete(id)

  return { items: [...items.values()].sort((a, b) => b.at - a.at).slice(0, limit), missed, accountIds }
}
