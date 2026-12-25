import { randomUUID } from "node:crypto"

import { adminServices } from "@/lib/firebase-admin"
import { getPlatformSecret, getCompanySecret } from "@/lib/server/platform-secrets"
import type { EmailAttachment } from "@/lib/email-attachments"
import { cidReferences, inlineCidImages, normalizeCid } from "@/lib/server/inline-email-images"

export const GOOGLE_GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"
export const GOOGLE_GMAIL_MODIFY_SCOPE = "https://www.googleapis.com/auth/gmail.modify"
export const GOOGLE_GMAIL_SETTINGS_SCOPE = "https://www.googleapis.com/auth/gmail.settings.basic"
export const GOOGLE_CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned"
/** Admin's own mailbox: full inbox access. */
export const GOOGLE_GMAIL_SCOPES = [GOOGLE_GMAIL_SEND_SCOPE, GOOGLE_GMAIL_MODIFY_SCOPE, GOOGLE_GMAIL_SETTINGS_SCOPE, GOOGLE_CALENDAR_EVENTS_SCOPE]
/**
 * Company mailboxes: send and calendar only. Reading an inbox is a Google "restricted" scope that
 * needs a paid security audit, so clients aren't asked for it. openid + email give the address.
 */
export const GOOGLE_COMPANY_GMAIL_SCOPES = ["openid", "email", GOOGLE_GMAIL_SEND_SCOPE, GOOGLE_CALENDAR_EVENTS_SCOPE]

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
const GMAIL_API_URL = "https://gmail.googleapis.com/gmail/v1/users/me"
const GMAIL_UPLOAD_URL = "https://gmail.googleapis.com/upload/gmail/v1/users/me"

type GmailToken = {
  access_token: string
  expires_in?: number
  refresh_token?: string
  token_type?: string
}

type GmailHeader = { name?: string; value?: string }
type GmailPart = {
  mimeType?: string
  body?: { data?: string; attachmentId?: string; size?: number }
  headers?: GmailHeader[]
  parts?: GmailPart[]
  filename?: string
}

export type GmailMessage = {
  id?: string
  threadId?: string
  labelIds?: string[]
  internalDate?: string
  snippet?: string
  payload?: GmailPart
}

export type GmailListResponse = {
  messages?: Array<{ id?: string; threadId?: string }>
  nextPageToken?: string
  resultSizeEstimate?: number
}

export type GmailSender = { email: string; name?: string; display: string }

export type GmailLabel = {
  id: string
  name: string
  type: "system" | "user"
  backgroundColor?: string
  textColor?: string
}

type RawGmailLabel = {
  id?: string
  name?: string
  type?: string
  color?: { backgroundColor?: string; textColor?: string }
}

/** Google uses several messages for the same terminal OAuth state. Retrying cannot repair it. */
export function gmailReconnectRequired(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || "")
  return /invalid_grant|expired or revoked|token has been expired|invalid credentials|unauthorized|account has been deleted|account deleted|account disabled|deleted_client/i.test(message)
}

function requiredEnv(name: string) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is not configured.`)
  return value
}

/**
 * The admin's own inbox uses a separate Google project (GOOGLE_ADMIN_GMAIL_CLIENT_ID/SECRET) so its
 * restricted inbox scopes stay off the client-facing project Google verifies.
 * Until that project is set up, the admin falls back to the shared client.
 */
export function adminGmailClientConfigured() {
  return Boolean(process.env.GOOGLE_ADMIN_GMAIL_CLIENT_ID?.trim() && process.env.GOOGLE_ADMIN_GMAIL_CLIENT_SECRET?.trim())
}

export function googleOAuthConfig(client: "shared" | "admin" = "shared") {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.visualcns.com").replace(/\/$/, "")
  const admin = client === "admin" && adminGmailClientConfigured()
  return {
    client: admin ? "admin" as const : "shared" as const,
    clientId: requiredEnv(admin ? "GOOGLE_ADMIN_GMAIL_CLIENT_ID" : "GOOGLE_GMAIL_CLIENT_ID"),
    clientSecret: requiredEnv(admin ? "GOOGLE_ADMIN_GMAIL_CLIENT_SECRET" : "GOOGLE_GMAIL_CLIENT_SECRET"),
    redirectUri: process.env.GOOGLE_GMAIL_REDIRECT_URI?.trim() || `${origin}/api/email/google/callback`,
  }
}

function base64UrlEncode(value: string | Uint8Array) {
  const encoded = typeof value === "string" ? Buffer.from(value, "utf8").toString("base64") : Buffer.from(value).toString("base64")
  return encoded.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "")
}

function base64UrlDecode(value: string) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/")
  return Buffer.from(normalized + "=".repeat((4 - normalized.length % 4) % 4), "base64").toString("utf8")
}

/** A spent per-minute quota. Retrying within seconds only spends more of it. */
export function gmailQuotaExceeded(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || "")
  return /quota exceeded|rate limit exceeded|user-rate limit|too many requests/i.test(message)
}

function isRetryableGmailError(status: number, result: { error?: { message?: string; errors?: Array<{ reason?: string }> } }) {
  if (/quota exceeded/i.test(result.error?.message || "")) return false
  if (status === 429 || status >= 500) return true
  return status === 403 && Boolean(result.error?.errors?.some((item) => /rateLimit/i.test(item.reason || "")))
}

async function gmailFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  // Gmail allows about 50 message reads per second per mailbox, so back off and retry when it pushes back.
  const attempts = !init?.method || init.method.toUpperCase() === "GET" ? 4 : 1
  for (let attempt = 0; attempt < attempts; attempt++) {
    let response: Response
    try {
      response = await fetch(`${GMAIL_API_URL}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...(init?.headers || {}),
        },
        cache: "no-store",
      })
    } catch (error) {
      if (attempt === attempts - 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt + Math.random() * 250))
      continue
    }
    const result = await response.json().catch(() => ({})) as T & { error?: { message?: string; errors?: Array<{ reason?: string }> } }
    if (response.ok) return result
    if (attempt < attempts - 1 && isRetryableGmailError(response.status, result)) {
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt + Math.random() * 250))
      continue
    }
    throw new Error(result.error?.message || `Gmail API request failed (${response.status}).`)
  }
  throw new Error("Gmail API request failed.")
}

async function settleInBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const results: PromiseSettledResult<R>[] = []
  for (let index = 0; index < items.length; index += size) {
    results.push(...await Promise.allSettled(items.slice(index, index + size).map(run)))
  }
  return results
}

export async function googleAccessToken(companyId?: string) {
  const refreshToken = companyId
    ? await getCompanySecret(companyId, "GMAIL_REFRESH_TOKEN", "")
    : await getPlatformSecret("GMAIL_REFRESH_TOKEN", "")
  if (!refreshToken) return null
  // A token only refreshes with the client that issued it; older admin tokens came from the shared one.
  const issuedBy = companyId ? "shared" : await getPlatformSecret("GMAIL_OAUTH_CLIENT", "shared")
  const { clientId, clientSecret } = googleOAuthConfig(issuedBy === "admin" ? "admin" : "shared")
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }),
    cache: "no-store",
  })
  const result = await response.json().catch(() => ({})) as GmailToken & { error?: string; error_description?: string }
  if (!response.ok || !result.access_token) throw new Error(result.error_description || result.error || "Google authorization could not be refreshed.")
  return result.access_token
}

export async function hasGmailConnection(companyId?: string) {
  try {
    return Boolean(await googleAccessToken(companyId))
  } catch {
    return false
  }
}

export async function hasStoredGmailConnection(companyId?: string) {
  return Boolean(companyId
    ? await getCompanySecret(companyId, "GMAIL_REFRESH_TOKEN", "")
    : await getPlatformSecret("GMAIL_REFRESH_TOKEN", ""))
}

export async function gmailProfile(companyId?: string) {
  const token = await googleAccessToken(companyId)
  if (!token) return null
  return gmailFetch<{ emailAddress?: string; messagesTotal?: number; threadsTotal?: number }>(token, "/profile")
}

/** Addresses a business shares, as opposed to one person's own. */
const SHARED_ADDRESSES = new Set(["info", "hello", "contact", "enquiries", "support", "help", "sales", "marketing", "team", "office", "admin", "billing", "accounts", "visitors", "noreply", "no-reply"])

/**
 * The sender as inboxes show it. A shared address like info@ with no name of its own, or named
 * just "info", goes out under the business's name; a person's address is left as Gmail has it.
 */
export function senderDisplay(email: string, name: string | undefined, business: string) {
  const local = email.split("@")[0].toLowerCase()
  const own = name?.trim() ?? ""
  const unnamed = !own || [local, email.toLowerCase()].includes(own.toLowerCase())
  // Characters that would break the From line are dropped.
  const shown = unnamed && SHARED_ADDRESSES.has(local) ? business.replace(/[<>"\\,;:@()[\]\r\n]/g, "").trim() : own
  return shown ? `${shown} <${email}>` : email
}

export async function gmailSenders(companyId?: string): Promise<GmailSender[]> {
  // Company connections can't read Gmail settings; they send as the address they connected.
  if (companyId) {
    const email = (await getCompanySecret(companyId, "GMAIL_CONNECTED_EMAIL", "")).trim()
    if (!email) return []
    const company = await adminServices().db.collection("organizations").doc(companyId).get().catch(() => null)
    return [{ email, display: senderDisplay(email, undefined, String(company?.data()?.name || "")) }]
  }
  const token = await googleAccessToken(companyId)
  if (!token) return []
  const result = await gmailFetch<{
    sendAs?: Array<{
      sendAsEmail?: string
      displayName?: string
      verificationStatus?: string
      isPrimary?: boolean
    }>
  }>(token, "/settings/sendAs")
  return (result.sendAs || [])
    .filter((item) => item.sendAsEmail && (!item.verificationStatus || item.verificationStatus === "accepted"))
    .map((item) => ({ email: item.sendAsEmail as string, name: item.displayName, display: senderDisplay(item.sendAsEmail as string, item.displayName, "VisualCNS") }))
    .sort((a, b) => a.email.localeCompare(b.email))
}

function mimeHeader(name: string, value: string) {
  return `${name}: ${value.replace(/[\r\n]/g, " ")}`
}

function encodedSubject(subject: string) {
  return `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`
}

/** Names with accents or other non-English letters have to be encoded in a From line. */
function encodedSender(from: string) {
  const match = from.match(/^(.*?)\s*(<[^<>]+>)$/)
  return match && /[^\x20-\x7e]/.test(match[1]) ? `${encodedSubject(match[1])} ${match[2]}` : from
}

type GmailMessageInput = { from: string; to: string[]; cc?: string[]; replyTo?: string; inReplyTo?: string; references?: string[]; subject: string; text: string; html?: string; attachments?: EmailAttachment[] }

function buildGmailMimeMessage(input: GmailMessageInput) {
  const hasAttachments = Boolean(input.attachments?.length)
  const headers = [
    mimeHeader("From", encodedSender(input.from)),
    mimeHeader("To", input.to.join(", ")),
    ...(input.cc?.length ? [mimeHeader("Cc", input.cc.join(", "))] : []),
    ...(input.replyTo ? [mimeHeader("Reply-To", input.replyTo)] : []),
    ...(input.inReplyTo ? [mimeHeader("In-Reply-To", input.inReplyTo)] : []),
    ...(input.references?.length ? [mimeHeader("References", input.references.join(" "))] : []),
    mimeHeader("Subject", encodedSubject(input.subject)),
    "MIME-Version: 1.0",
    hasAttachments ? "Content-Type: multipart/mixed; boundary=visualhq_mixed" : "Content-Type: multipart/alternative; boundary=visualhq_boundary",
  ]
  const plain = Buffer.from(input.text, "utf8").toString("base64")
  const html = Buffer.from(input.html || `<p>${input.text.replace(/\n/g, "<br />")}</p>`, "utf8").toString("base64")
  return [
    ...headers,
    "",
    ...(hasAttachments ? ["--visualhq_mixed", "Content-Type: multipart/alternative; boundary=visualhq_boundary", ""] : []),
    "--visualhq_boundary",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    plain,
    "--visualhq_boundary",
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    html,
    "--visualhq_boundary--",
    ...(input.attachments || []).flatMap((attachment) => {
      const filename = attachment.filename.replace(/[\r\n"\\]/g, "_")
      const contentType = attachment.contentType.replace(/[\r\n]/g, "") || "application/octet-stream"
      return ["--visualhq_mixed", `Content-Type: ${contentType}; name="${filename}"`, `Content-Disposition: attachment; filename="${filename}"`, "Content-Transfer-Encoding: base64", "", attachment.content.replace(/.{76}(?=.)/g, "$&\r\n")]
    }),
    ...(hasAttachments ? ["--visualhq_mixed--"] : []),
    "",
  ].join("\r\n")
}

export function buildRawGmailMessage(input: GmailMessageInput) {
  return base64UrlEncode(buildGmailMimeMessage(input))
}

export async function sendGmailMessage(input: Parameters<typeof buildRawGmailMessage>[0] & { threadId?: string }, companyId?: string) {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  // The upload endpoint takes messages up to Gmail's 25 MB cap; the plain JSON endpoint rejects large attachments.
  const boundary = `visualhq_upload_${randomUUID()}`
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(input.threadId ? { threadId: input.threadId } : {}),
    `--${boundary}`,
    "Content-Type: message/rfc822",
    "",
    buildGmailMimeMessage(input),
    `--${boundary}--`,
    "",
  ].join("\r\n")
  const response = await fetch(`${GMAIL_UPLOAD_URL}/messages/send?uploadType=multipart`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
    cache: "no-store",
  })
  const result = await response.json().catch(() => ({})) as { id?: string; threadId?: string; error?: { message?: string } }
  if (!response.ok) throw new Error(result.error?.message || `Gmail API request failed (${response.status}).`)
  return result
}

function headerMap(headers: GmailHeader[] = []) {
  return Object.fromEntries(headers.filter((item) => item.name).map((item) => [String(item.name).toLowerCase(), item.value || ""]))
}

function findBody(part: GmailPart | undefined, mimeType: string): string {
  if (!part) return ""
  if (part.mimeType === mimeType && part.body?.data) return base64UrlDecode(part.body.data)
  for (const child of part.parts || []) {
    const found = findBody(child, mimeType)
    if (found) return found
  }
  return ""
}

function partContentId(part: GmailPart) {
  const value = headerMap(part.headers)["content-id"]
  return value ? normalizeCid(value) : ""
}

function findInlineParts(part: GmailPart | undefined, cids: Set<string>): GmailPart[] {
  if (!part) return []
  const own = cids.has(partContentId(part)) && (part.body?.attachmentId || part.body?.data) ? [part] : []
  return [...own, ...(part.parts || []).flatMap((child) => findInlineParts(child, cids))]
}

function findAttachments(part: GmailPart | undefined, cids = new Set<string>()): Array<{ id: string; filename: string; contentType: string; size: number }> {
  if (!part) return []
  const own = part.filename && part.body?.attachmentId && !cids.has(partContentId(part))
    ? [{ id: part.body.attachmentId, filename: part.filename, contentType: part.mimeType || "application/octet-stream", size: part.body.size || 0 }]
    : []
  return [...own, ...(part.parts || []).flatMap((child) => findAttachments(child, cids))]
}

function gmailMessagePayload(message: GmailMessage) {
  const headers = headerMap(message.payload?.headers)
  const html = findBody(message.payload, "text/html") || null
  return {
    id: message.id ? `gmail:${message.id}` : "",
    unread: Boolean(message.labelIds?.includes("UNREAD")),
    labelIds: message.labelIds || [],
    threadId: message.threadId || null,
    from: headers.from || "",
    to: headers.to ? headers.to.split(",").map((item) => item.trim()).filter(Boolean) : [],
    cc: headers.cc ? headers.cc.split(",").map((item) => item.trim()).filter(Boolean) : [],
    bcc: headers.bcc ? headers.bcc.split(",").map((item) => item.trim()).filter(Boolean) : [],
    subject: headers.subject || "(No subject)",
    createdAt: message.internalDate ? new Date(Number(message.internalDate)).toISOString() : null,
    messageId: headers["message-id"] || null,
    html,
    text: findBody(message.payload, "text/plain") || null,
    headers: headers as Record<string, string>,
    attachments: findAttachments(message.payload, cidReferences(html)),
  }
}

/** What the inbox list shows. Bodies and attachments load when a message is opened. */
type GmailInboxSummary = {
  id: string
  threadId: string | null
  from: string
  to: string[]
  cc: string[]
  subject: string
  createdAt: string | null
  messageId: string | null
  snippet: string | null
  unread?: boolean
  labelIds?: string[]
}
type GmailInboxMessage = GmailInboxSummary & { unread: boolean; html: null; text: null }
type GmailInbox = { data: GmailInboxMessage[]; hasMore: boolean; partial?: boolean; warning?: string }
type InboxCache = { messages: Map<string, GmailInboxSummary>; cooldownUntil: number }

const INBOX_PAGE_SIZE = 50
const QUOTA_COOLDOWN_MS = 90_000
const SUMMARY_HEADERS = ["From", "To", "Cc", "Subject", "Message-ID"]
const inboxRequests = new Map<string, { promise: Promise<GmailInbox>; expiresAt: number }>()
const labelRequests = new Map<string, { promise: Promise<GmailLabel[]>; expiresAt: number }>()

const cacheKey = (companyId?: string) => companyId ? `company:${companyId}` : "platform"

export function invalidateGmailInbox(companyId?: string) {
  const prefix = `${cacheKey(companyId)}:`
  for (const key of inboxRequests.keys()) {
    if (key.startsWith(prefix)) inboxRequests.delete(key)
  }
}

export function invalidateGmailLabels(companyId?: string) {
  labelRequests.delete(cacheKey(companyId))
}

function mapGmailLabel(label: RawGmailLabel): GmailLabel | null {
  if (!label.id || !label.name) return null
  return {
    id: label.id,
    name: label.name,
    type: label.type === "system" ? "system" : "user",
    ...(label.color?.backgroundColor ? { backgroundColor: label.color.backgroundColor } : {}),
    ...(label.color?.textColor ? { textColor: label.color.textColor } : {}),
  }
}

export async function listGmailLabels(companyId?: string): Promise<GmailLabel[]> {
  const key = cacheKey(companyId)
  const cached = labelRequests.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise
  const promise = (async () => {
    const token = await googleAccessToken(companyId)
    if (!token) return []
    const result = await gmailFetch<{ labels?: RawGmailLabel[] }>(token, "/labels")
    return (result.labels || [])
      .map(mapGmailLabel)
      .filter((label): label is GmailLabel => Boolean(label))
      .sort((a, b) => a.name.localeCompare(b.name))
  })()
  labelRequests.set(key, { promise, expiresAt: Date.now() + 15_000 })
  promise.catch(() => {
    if (labelRequests.get(key)?.promise === promise) labelRequests.delete(key)
  })
  return promise
}

export async function createGmailLabel(
  input: { name: string; backgroundColor?: string; textColor?: string },
  companyId?: string,
): Promise<GmailLabel> {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  const name = input.name.trim()
  if (!name) throw new Error("Label name is required.")
  const color = input.backgroundColor && input.textColor
    ? { backgroundColor: input.backgroundColor, textColor: input.textColor }
    : undefined
  const created = await gmailFetch<RawGmailLabel>(token, "/labels", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      labelListVisibility: "labelShow",
      messageListVisibility: "show",
      ...(color ? { color } : {}),
    }),
  })
  invalidateGmailLabels(companyId)
  const mapped = mapGmailLabel(created)
  if (!mapped) throw new Error("Google label could not be created.")
  return mapped
}

export async function updateGmailLabel(
  labelId: string,
  input: { name?: string; backgroundColor?: string | null; textColor?: string | null },
  companyId?: string,
): Promise<GmailLabel> {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  const payload: Record<string, unknown> = {}
  if (input.name !== undefined) {
    const trimmed = input.name.trim()
    if (!trimmed) throw new Error("Label name is required.")
    payload.name = trimmed
  }
  if (input.backgroundColor && input.textColor) {
    payload.color = { backgroundColor: input.backgroundColor, textColor: input.textColor }
  }
  const updated = await gmailFetch<RawGmailLabel>(token, `/labels/${encodeURIComponent(labelId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  invalidateGmailLabels(companyId)
  const mapped = mapGmailLabel(updated)
  if (!mapped) throw new Error("Google label could not be updated.")
  return mapped
}

export async function deleteGmailLabel(labelId: string, companyId?: string): Promise<void> {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  await gmailFetch<Record<string, never>>(token, `/labels/${encodeURIComponent(labelId)}`, { method: "DELETE" })
  invalidateGmailLabels(companyId)
  invalidateGmailInbox(companyId)
  try {
    const cache = await loadInboxCache(companyId)
    let changed = false
    for (const [id, item] of cache.messages) {
      if (item.labelIds?.includes(labelId)) {
        cache.messages.set(id, { ...item, labelIds: item.labelIds.filter((entry) => entry !== labelId) })
        changed = true
      }
    }
    if (changed) await saveInboxCache(cache, companyId)
    await inboxCacheDoc(companyId, labelCacheDocName(labelId)).delete().catch(() => undefined)
  } catch {
    // Cache cleanup is best-effort.
  }
}

export async function modifyGmailMessageLabels(
  messageIds: string[],
  addLabelIds: string[],
  removeLabelIds: string[],
  companyId?: string,
): Promise<void> {
  const ids = Array.from(new Set(messageIds.map((id) => id.trim()).filter(Boolean)))
  if (ids.length === 0 || (addLabelIds.length === 0 && removeLabelIds.length === 0)) return
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  await gmailFetch<Record<string, never>>(token, "/messages/batchModify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ids,
      ...(addLabelIds.length ? { addLabelIds } : {}),
      ...(removeLabelIds.length ? { removeLabelIds } : {}),
    }),
  })
  invalidateGmailInbox(companyId)
  try {
    const cache = await loadInboxCache(companyId)
    let changed = false
    for (const id of ids) {
      const existing = cache.messages.get(id)
      if (!existing) continue
      const next = new Set(existing.labelIds || [])
      for (const labelId of addLabelIds) next.add(labelId)
      for (const labelId of removeLabelIds) next.delete(labelId)
      const nextUnread = next.has("UNREAD")
      cache.messages.set(id, { ...existing, unread: nextUnread, labelIds: [...next] })
      changed = true
    }
    if (changed) await saveInboxCache(cache, companyId)
  } catch {
    // Cache update is best-effort.
  }
}

export async function changeGmailMessage(id: string, action: "read" | "unread" | "archive" | "trash" | "restore", companyId?: string) {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google mailbox is not connected.")
  const path = `/messages/${encodeURIComponent(id)}`
  const init: RequestInit = { method: "POST" }
  if (action === "read" || action === "unread" || action === "archive") {
    init.headers = { "Content-Type": "application/json" }
    init.body = JSON.stringify({
      addLabelIds: action === "unread" ? ["UNREAD"] : [],
      removeLabelIds: action === "read" ? ["UNREAD"] : action === "archive" ? ["INBOX"] : [],
    })
  }
  await gmailFetch<GmailMessage>(token, `${path}/${action === "trash" ? "trash" : action === "restore" ? "untrash" : "modify"}`, init)
  invalidateGmailInbox(companyId)
}

function splitAddresses(value?: string) {
  return value ? value.split(",").map((item) => item.trim()).filter(Boolean) : []
}

function gmailInboxSummary(message: GmailMessage): GmailInboxSummary {
  const headers = headerMap(message.payload?.headers)
  return {
    id: message.id ? `gmail:${message.id}` : "",
    threadId: message.threadId || null,
    from: headers.from || "",
    to: splitAddresses(headers.to),
    cc: splitAddresses(headers.cc),
    subject: headers.subject || "(No subject)",
    createdAt: message.internalDate ? new Date(Number(message.internalDate)).toISOString() : null,
    messageId: headers["message-id"] || null,
    snippet: message.snippet || null,
    labelIds: message.labelIds || [],
  }
}

function labelCacheDocName(labelId: string) {
  return `gmailLabel_${labelId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100)}`
}

// Server instances start cold often, so the list is also kept in Firestore. Without it every
// cold start re-read the whole inbox from Gmail, which is what used up the per-minute quota.
function inboxCacheDoc(companyId?: string, docName = "gmailInbox") {
  return companyId
    ? adminServices().db.collection("organizations").doc(companyId).collection("emailCache").doc(docName)
    : adminServices().db.collection("platform").doc("settings").collection("emailCache").doc(docName)
}

// One Firestore read per load keeps every server instance on the same list and quota pause.
async function loadInboxCache(companyId?: string, docName = "gmailInbox"): Promise<InboxCache> {
  const cache: InboxCache = { messages: new Map(), cooldownUntil: 0 }
  try {
    const data = (await inboxCacheDoc(companyId, docName).get()).data()
    const stored = Array.isArray(data?.messages) ? data.messages as GmailInboxSummary[] : []
    for (const item of stored) if (item?.id) cache.messages.set(item.id.replace(/^gmail:/, ""), item)
    cache.cooldownUntil = typeof data?.cooldownUntil === "number" ? data.cooldownUntil : 0
  } catch (error) {
    console.error("Gmail inbox cache could not be read", error)
  }
  return cache
}

async function saveInboxCache(cache: InboxCache, companyId?: string, docName = "gmailInbox") {
  await inboxCacheDoc(companyId, docName).set({ messages: [...cache.messages.values()], cooldownUntil: cache.cooldownUntil, updatedAt: Date.now() })
    .catch((error) => console.error("Gmail inbox cache could not be saved", error))
}

function cachedInbox(cache: InboxCache, warning: string): GmailInbox {
  const data = [...cache.messages.values()].map((item) => ({ ...item, unread: Boolean(item.unread), html: null, text: null }))
  return { data, hasMore: false, partial: true, warning }
}

const QUOTA_WARNING = "Google is limiting how fast your mailbox can be read. Showing saved emails; new ones will appear in a minute or two."

async function fetchGmailInbox(companyId?: string, labelId?: string): Promise<GmailInbox> {
  const token = await googleAccessToken(companyId)
  if (!token) return { data: [], hasMore: false }
  const targetLabel = labelId?.trim() || "INBOX"
  const isInbox = targetLabel === "INBOX"
  const docName = isInbox ? "gmailInbox" : labelCacheDocName(targetLabel)
  const cache = await loadInboxCache(companyId, docName)
  if (cache.cooldownUntil > Date.now()) {
    if (cache.messages.size) return cachedInbox(cache, QUOTA_WARNING)
    throw new Error(QUOTA_WARNING)
  }
  const seedMessages = isInbox ? new Map<string, GmailInboxSummary>() : (await loadInboxCache(companyId)).messages
  const hadCooldown = cache.cooldownUntil > 0
  cache.cooldownUntil = 0
  try {
    // Two list calls give the newest ids for this label and which of them are unread. Only ids
    // not seen before are read, and only their headers and snippet.
    const encodedLabel = encodeURIComponent(targetLabel)
    const [list, unreadList] = await Promise.all([
      gmailFetch<GmailListResponse>(token, `/messages?labelIds=${encodedLabel}&maxResults=${INBOX_PAGE_SIZE}`),
      gmailFetch<GmailListResponse>(token, `/messages?labelIds=${encodedLabel}&labelIds=UNREAD&maxResults=${INBOX_PAGE_SIZE}`),
    ])
    const ids = (list.messages || []).map((item) => item.id).filter((id): id is string => Boolean(id))
    const unreadIds = new Set((unreadList.messages || []).map((item) => item.id).filter(Boolean))
    const missing = ids.filter((id) => !cache.messages.has(id) && !seedMessages.has(id))
    const headerQuery = SUMMARY_HEADERS.map((name) => `metadataHeaders=${name}`).join("&")
    const results = await settleInBatches(missing, 5, async (id) => {
      const summary = gmailInboxSummary(await gmailFetch<GmailMessage>(token, `/messages/${encodeURIComponent(id)}?format=metadata&${headerQuery}`))
      cache.messages.set(id, summary)
      return summary
    })
    const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected")
    if (failed && gmailQuotaExceeded(failed.reason)) cache.cooldownUntil = Date.now() + QUOTA_COOLDOWN_MS
    // Keep only what still has this label, so the cache stays small.
    const previous = cache.messages
    cache.messages = new Map(ids.filter((id) => previous.has(id) || seedMessages.has(id)).map((id) => {
      const entry = previous.get(id) || seedMessages.get(id)!
      const nextUnread = unreadIds.has(id)
      const labelSet = new Set(entry.labelIds || [])
      labelSet.add(targetLabel)
      if (nextUnread) labelSet.add("UNREAD")
      else labelSet.delete("UNREAD")
      return [id, { ...entry, unread: nextUnread, labelIds: [...labelSet] }]
    }))
    const changed = missing.length > 0 || previous.size !== cache.messages.size || [...cache.messages].some(([id, item]) => previous.get(id)?.unread !== item.unread)
    if (changed || failed || hadCooldown) await saveInboxCache(cache, companyId, docName)
    const data = [...cache.messages.values()].map((item) => ({ ...item, unread: Boolean(item.unread), html: null, text: null }))
    if (failed && data.length === 0) throw failed.reason
    return { data, hasMore: Boolean(list.nextPageToken), partial: Boolean(failed), warning: failed && gmailQuotaExceeded(failed.reason) ? QUOTA_WARNING : undefined }
  } catch (error) {
    if (!gmailQuotaExceeded(error)) throw error
    cache.cooldownUntil = Date.now() + QUOTA_COOLDOWN_MS
    await saveInboxCache(cache, companyId, docName)
    if (cache.messages.size) return cachedInbox(cache, QUOTA_WARNING)
    throw new Error(QUOTA_WARNING)
  }
}

// The inbox page and the unread badge often ask at the same moment; share one Gmail load between them.
export function listGmailInbox(companyId?: string, labelId?: string) {
  const targetLabel = labelId?.trim() || "INBOX"
  const key = `${cacheKey(companyId)}:${targetLabel}`
  const cached = inboxRequests.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise
  const promise = fetchGmailInbox(companyId, targetLabel)
  inboxRequests.set(key, { promise, expiresAt: Date.now() + 30_000 })
  promise.then(
    (result) => { if (result.partial && !result.warning && inboxRequests.get(key)?.promise === promise) inboxRequests.delete(key) },
    () => { if (inboxRequests.get(key)?.promise === promise) inboxRequests.delete(key) },
  )
  return promise
}

export async function getGmailMessage(id: string, companyId?: string) {
  const token = await googleAccessToken(companyId)
  if (!token) return null
  const message = await gmailFetch<GmailMessage>(token, `/messages/${encodeURIComponent(id)}?format=full`)
  const payload = gmailMessagePayload(message)
  const cids = cidReferences(payload.html)
  if (!payload.html || !cids.size) return payload
  const images = new Map<string, { contentType: string; data: Buffer }>()
  await Promise.all(findInlineParts(message.payload, cids).map(async (part) => {
    const encoded = part.body?.data || (await gmailFetch<{ data?: string }>(token, `/messages/${encodeURIComponent(id)}/attachments/${encodeURIComponent(part.body?.attachmentId || "")}`).catch(() => null))?.data
    if (encoded) images.set(partContentId(part), { contentType: part.mimeType || "image/png", data: Buffer.from(encoded, "base64url") })
  }))
  return { ...payload, html: inlineCidImages(payload.html, images) }
}

export async function getGmailAttachment(messageId: string, attachmentId: string, companyId?: string) {
  const token = await googleAccessToken(companyId)
  if (!token) return null
  const result = await gmailFetch<{ data?: string }>(token, `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`)
  return result.data ? Buffer.from(result.data, "base64url") : null
}
