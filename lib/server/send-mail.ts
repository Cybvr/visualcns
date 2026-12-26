import { mailCollection, PLATFORM_MAIL } from "@/lib/mailbox"
import { resolveEmailCaller } from "@/lib/server/email-caller"
import { companyEmailLayout } from "@/lib/company-email-layout"
import { createHash } from "crypto"
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { normalizeSubscriptionEmail, subscriptionDocumentId, unsubscribeUrl } from "@/lib/email-unsubscribe"
import { markdownToHtml } from "@/lib/markdown"
import { getPlatformSecret, getCompanySecret, recordPlatformUsage } from "@/lib/server/platform-secrets"
import { parseEmailList } from "@/lib/email-composer"
import { CLIENT_REPORT } from "@/lib/report-extras"
import { styleEmailButtons } from "@/lib/email-buttons"
import { fillFirstName } from "@/lib/email-first-name"
import { emailFooterAddress } from "@/lib/email-footer"
import { fitEmailImages } from "@/lib/email-images"
import { MAX_EMAIL_ATTACHMENTS, MAX_EMAIL_ATTACHMENT_BYTES, MAX_EMAIL_ATTACHMENT_MEGABYTES, type EmailAttachment, type EmailAttachmentInfo, type StoredEmailAttachment } from "@/lib/email-attachments"
import { PREVIEW_TEXT_MAX } from "@/lib/email-preview-text"
import { SITE_ORIGIN, X_URL, LINKEDIN_URL, INSTAGRAM_URL, absoluteWebUrl, brandedEmail, escapeHtml, extractEmailAddress, normalizeEmailAddress, previewTextHtml, safeBrandValue } from "@/lib/server/email-branding"
import { getGmailMessage, gmailSenders, hasGmailConnection, hasStoredGmailConnection, sendGmailMessage, senderDisplay } from "@/lib/server/google-gmail"
import { releaseEmails, reserveEmails } from "@/lib/server/email-limits"
import { worksAt } from "@/lib/company-membership"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_CC = 20

/** The most people in one email they all share. */
const MAX_GROUP_RECIPIENTS = 50
/** The most people one send emails separately. Free Gmail accounts allow about this many a day. */
const MAX_SEPARATE_RECIPIENTS = 500
/** Stop starting new emails here, so the reply gets back before the server's own limit. */
const SEND_TIME_BUDGET_MS = 250_000
/** With no progress for this long, an earlier send of the same email has stopped. */
const SEND_STALLED_MS = 60_000
/** Sending the same email to the same people again within this time is taken as a repeat tap. */
const SEND_REPEAT_MS = 10 * 60_000

const VISUALCNS_SENDER_LOCALS = ["jide", "hello", "info", "visitors"]

/** Turns web addresses in already-escaped plain text into links, so a pasted URL is clickable. */
function linkify(escaped: string) {
  return escaped.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (url) => `<a href="${url}">${url}</a>`)
}

/** The same for HTML from the editor: only text outside tags and existing links is touched. */
function linkifyHtml(html: string) {
  let insideLink = 0
  return html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith("<")) {
      if (/^<a[\s>]/i.test(part)) insideLink += 1
      else if (/^<\/a>/i.test(part)) insideLink = Math.max(0, insideLink - 1)
      return part
    }
    return insideLink ? part : linkify(part)
  }).join("")
}

function senderOptions(from: string) {
  const configured = (process.env.EMAIL_FROM_ADDRESSES || "")
    .split(",")
    .map((value) => normalizeEmailAddress(value))
    .filter(Boolean)
  const baseEmail = extractEmailAddress(from)
  const domain = baseEmail.split("@")[1]?.toLowerCase()
  const defaults = domain === "mail.visualcns.com"
    ? VISUALCNS_SENDER_LOCALS.map((local) => `VisualCNS <${local}@${domain}>`)
    : []
  return [...new Map([from, ...configured, ...defaults].map((value) => [extractEmailAddress(value).toLowerCase(), value])).values()]
}

type FirebaseLookupResponse = {
  users?: Array<{ localId?: string }>
}

type ResendResponse = {
  id?: string
  threadId?: string
  message?: string
  error?: { message?: string }
  to?: string[]
  from?: string
  reply_to?: string[] | string
  subject?: string
  created_at?: string
  scheduled_at?: string | null
  last_event?: string | null
  html?: string | null
  text?: string | null
}

type EmailMessageKind = "transactional" | "marketing"
type EmailContext = {
  companyId?: string
  projectId?: string
  documentType?: string
  documentId?: string
  intent?: "reminder"
}

type EmailHistoryInput = {
  companyId?: unknown
  to?: unknown
  createdAt?: unknown
  recipients?: unknown
  companyName?: unknown
  projectName?: unknown
  documentTitle?: unknown
  threadId?: unknown
  inReplyTo?: unknown
  references?: unknown
}

type EmailThreading = {
  threadId?: string
  inReplyTo?: string
  references?: string[]
}

type WelcomeClaim = {
  uid: string
  db: ReturnType<typeof adminServices>["db"]
}

async function hasValidFirebaseSession(idToken: string) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  if (!apiKey) return false

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      },
    )

    if (!response.ok) return false
    const data = (await response.json()) as FirebaseLookupResponse
    return Boolean(data.users?.[0]?.localId)
  } catch {
    return false
  }
}

async function getAdminCaller(idToken: string) {
  try {
    const { auth, db, storage } = adminServices()
    const decoded = await auth.verifyIdToken(idToken)
    const snapshot = await db.collection("users").doc(decoded.uid).get()
    return snapshot.exists ? { uid: decoded.uid, data: snapshot.data() || {}, db, storage } : null
  } catch {
    return null
  }
}

async function getCompanyLeadEmails(db: ReturnType<typeof adminServices>["db"], companyId: string) {
  const [flowSnapshot, listSnapshot] = await Promise.all([
    db.collection("marketingFlows").doc(companyId).get(),
    db.collection(mailCollection(companyId, "emailLists")).where("companyId", "==", companyId).get(),
  ])
  const flow = (flowSnapshot.data()?.flow || {}) as { people?: Array<{ email?: string }>; emails?: Array<{ to?: string }> }
  const emails = new Set<string>()
  for (const person of flow.people ?? []) {
    const email = String(person.email || "").trim().toLowerCase()
    if (email) emails.add(email)
  }
  for (const draft of flow.emails ?? []) {
    const email = String(draft.to || "").trim().toLowerCase()
    if (email) emails.add(email)
  }
  for (const doc of listSnapshot.docs) {
    const list = doc.data()?.contactEmails
    if (Array.isArray(list)) {
      for (const item of list) {
        const email = String(item || "").trim().toLowerCase()
        if (email) emails.add(email)
      }
    }
  }
  return emails
}

async function getMarketingRecipients(recipients: string[], scopedCompanyId = "") {
  const { db } = adminServices()
  const clientSnapshot = scopedCompanyId ? null : await db.collection("users").where("role", "==", "client").get()
  const subscribedByDefault = new Set(
    (clientSnapshot?.docs ?? [])
      .map((item) => normalizeSubscriptionEmail(String(item.data().email || "")))
      .filter(Boolean),
  )
  if (scopedCompanyId) {
    const leadEmails = await getCompanyLeadEmails(db, scopedCompanyId)
    for (const email of leadEmails) subscribedByDefault.add(normalizeSubscriptionEmail(email))
  }
  const normalizedRecipients = Array.from(new Set(recipients.map(normalizeSubscriptionEmail)))
  const unknownRecipients = normalizedRecipients.filter((email) => !subscribedByDefault.has(email))
  const suppressionSnapshots = await Promise.all(
    normalizedRecipients.map((email) => db.collection("emailUnsubscriptions").doc(subscriptionDocumentId(email)).get()),
  )
  const suppressedRecipients = normalizedRecipients.filter((_, index) => suppressionSnapshots[index].exists)
  const allowedRecipients = normalizedRecipients.filter((email) => subscribedByDefault.has(email) && !suppressedRecipients.includes(email))

  return { db, allowedRecipients, suppressedRecipients, unknownRecipients }
}

/** Where each kind of document an email is about is kept. */
const COLLECTION_BY_TYPE: Record<string, string> = {
  invoice: "invoices",
  estimate: "estimates",
  contract: "contracts",
  document: "companyDocuments",
  companyDocument: "companyDocuments",
  project: "projects",
}

async function markContextAsSent(db: ReturnType<typeof adminServices>["db"], context: EmailContext) {
  if (!context.documentId || !context.documentType) return
  const collectionName = COLLECTION_BY_TYPE[context.documentType]
  if (!collectionName) return
  const ref = db.collection(collectionName).doc(context.documentId)
  const snapshot = await ref.get()
  if (!snapshot.exists) return
  const current = snapshot.data()
  const now = new Date().toISOString()
  let patch: Record<string, unknown>
  if (context.intent === "reminder" && context.documentType === "invoice") {
    // A reminder is a nudge about an invoice already sent: count it, keep the status.
    patch = { lastReminderAt: now, lastEmailSentAt: now, reminderCount: FieldValue.increment(1) }
  } else if (["invoice", "estimate", "contract", "document", "companyDocument"].includes(context.documentType)) {
    // Only a draft moves to "sent"; never undo paid, overdue, signed or accepted.
    patch = !current?.status || current.status === "draft" ? { status: "sent", lastEmailSentAt: now } : { lastEmailSentAt: now }
  } else {
    patch = context.documentType === "task" ? { lastNotifiedAt: now } : { lastCommunicationAt: now }
  }
  await ref.set(patch, { merge: true })
}

async function saveEmailHistory(
  caller: { uid: string; data: Record<string, unknown>; db: ReturnType<typeof adminServices>["db"] },
  id: string,
  input: EmailHistoryInput,
  details: { owner: string; to: string[]; cc: string[]; subject: string; from: string; replyTo: string; html: string; text: string; scheduledAt: string; messageKind: EmailMessageKind; context: EmailContext; attachments: EmailAttachmentInfo[]; threading?: EmailThreading },
) {
  const recipients = Array.isArray(input.recipients)
    ? input.recipients.filter((value): value is Record<string, unknown> => Boolean(value) && typeof value === "object").map((recipient) => ({
        email: typeof recipient.email === "string" ? recipient.email : "",
        ...(typeof recipient.name === "string" ? { name: recipient.name } : {}),
        ...(typeof recipient.companyId === "string" ? { companyId: recipient.companyId } : {}),
      })).filter((recipient) => recipient.email)
    : []
  const record = Object.fromEntries(Object.entries({
    id,
    providerId: id,
    companyId: details.owner,
    relatedCompanyId: details.context.companyId,
    createdBy: caller.uid,
    to: typeof input.to === "string" && input.to ? input.to : details.to.join(", "),
    cc: details.cc.length ? details.cc : undefined,
    subject: details.subject,
    createdAt: typeof input.createdAt === "string" ? input.createdAt : new Date().toISOString(),
    from: details.from,
    replyTo: details.replyTo || undefined,
    bodyHtml: details.html,
    bodyText: details.text,
    recipients: recipients.length ? recipients : undefined,
    projectId: details.context.projectId,
    projectName: typeof input.projectName === "string" ? input.projectName : undefined,
    documentType: details.context.documentType,
    documentId: details.context.documentId,
    documentTitle: typeof input.documentTitle === "string" ? input.documentTitle : undefined,
    companyName: typeof input.companyName === "string" ? input.companyName : undefined,
    messageKind: details.messageKind,
    status: details.scheduledAt ? "scheduled" : "sent",
    scheduledAt: details.scheduledAt || undefined,
    attachments: details.attachments.length ? details.attachments : undefined,
    threadId: details.threading?.threadId,
    inReplyTo: details.threading?.inReplyTo,
    references: details.threading?.references?.length ? details.threading.references : undefined,
  }).filter(([, value]) => value !== undefined))
  await caller.db.collection(mailCollection(details.owner, "emailMessages")).doc(id).set(record, { merge: true })
}

async function claimWelcomeEmail(caller: { uid: string; data: Record<string, unknown>; db: ReturnType<typeof adminServices>["db"] }, email: string): Promise<WelcomeClaim | null> {
  if (caller.data.role !== "client" || String(caller.data.email || "").trim().toLowerCase() !== email.toLowerCase()) return null
  const ref = caller.db.collection("users").doc(caller.uid)
  let claimed = false
  await caller.db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists) return
    const data = snapshot.data() || {}
    if (data.welcomeEmailSentAt) return
    const claimedAt = Date.parse(String(data.welcomeEmailClaimedAt || ""))
    if (claimedAt && Date.now() - claimedAt < 15 * 60 * 1000) return
    transaction.set(ref, { welcomeEmailClaimedAt: new Date().toISOString() }, { merge: true })
    claimed = true
  })
  return claimed ? { uid: caller.uid, db: caller.db } : null
}

async function completeWelcomeEmail(claim: WelcomeClaim) {
  await claim.db.collection("users").doc(claim.uid).set({
    welcomeEmailPending: false,
    welcomeEmailSentAt: new Date().toISOString(),
    welcomeEmailClaimedAt: FieldValue.delete(),
  }, { merge: true })
}

async function releaseWelcomeEmail(claim: WelcomeClaim) {
  await claim.db.collection("users").doc(claim.uid).set({ welcomeEmailClaimedAt: FieldValue.delete() }, { merge: true })
}

/** The connected Gmail and the addresses it can send from. A failed connection is tried once more, since Google sometimes drops a request. */
async function loadGmailMailbox(companyId?: string) {
  const connected = await hasGmailConnection(companyId) || (await hasStoredGmailConnection(companyId) && await hasGmailConnection(companyId))
  if (!connected) {
    return { connected, email: "", senders: [] as Awaited<ReturnType<typeof gmailSenders>>, listFailed: false, unreachable: await hasStoredGmailConnection(companyId) }
  }
  const email = normalizeEmailAddress(companyId ? await getCompanySecret(companyId, "GMAIL_CONNECTED_EMAIL", "") : await getPlatformSecret("GMAIL_CONNECTED_EMAIL", ""))
  const senders = await gmailSenders(companyId).catch(() => null)
  return { connected, email, senders: senders ?? [], listFailed: !senders, unreachable: false }
}

export async function readSent(request: Request, companyRoute: boolean) {
  const from = normalizeEmailAddress(process.env.EMAIL_FROM || "")
  const replyTo = normalizeEmailAddress(process.env.EMAIL_REPLY_TO || "") || from
  const params = new URL(request.url).searchParams
  const emailId = params.get("id")?.trim()
  const companyIdParam = params.get("companyId")?.trim() || ""

  if (companyRoute !== Boolean(companyIdParam) || companyIdParam === PLATFORM_MAIL) {
    return NextResponse.json({ error: "Invalid mailbox." }, { status: 400 })
  }
  const caller = await resolveEmailCaller(request, companyIdParam)
  if ("error" in caller) return caller.error
  if (companyRoute) {
    if (!emailId || emailId.includes("/")) return NextResponse.json({ error: "Invalid message." }, { status: 400 })
    // Company OAuth is send-only. Only return the server's saved copy.
    const record = (await caller.db.collection(mailCollection(companyIdParam, "emailMessages")).doc(emailId).get()).data()
    if (!record || record.companyId !== companyIdParam) return NextResponse.json({ error: "Message not found." }, { status: 404 })
    return NextResponse.json({ id: emailId, html: record.bodyHtml, text: record.bodyText, from: record.from, subject: record.subject, createdAt: record.createdAt, lastEvent: record.status })
  }
  if (emailId) {
    if (emailId.startsWith("gmail:")) {
      try {
        const email = await getGmailMessage(emailId.slice(6))
        if (!email) return NextResponse.json({ error: "The sent email could not be loaded." }, { status: 404 })
        return NextResponse.json({ ...email, id: emailId, replyTo: email.headers?.["reply-to"] || null, scheduledAt: null, lastEvent: "delivered" })
      } catch {
        return NextResponse.json({ error: "The sent Google message could not be loaded." }, { status: 502 })
      }
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "Email history is not configured." }, { status: 503 })
    }

    const resendResponse = await fetch(`https://api.resend.com/emails/${encodeURIComponent(emailId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "User-Agent": "VisualCNS Dashboard/1.0",
      },
      cache: "no-store",
    })
    const result = (await resendResponse.json().catch(() => ({}))) as ResendResponse

    if (!resendResponse.ok || !result.id) {
      return NextResponse.json(
        { error: result.error?.message || result.message || "The sent email could not be loaded." },
        { status: resendResponse.status >= 400 ? resendResponse.status : 502 },
      )
    }

    return NextResponse.json({
      id: result.id,
      to: result.to || [],
      from: result.from || null,
      replyTo: Array.isArray(result.reply_to) ? result.reply_to.join(", ") : result.reply_to || replyTo || null,
      subject: result.subject || "",
      createdAt: result.created_at || null,
      scheduledAt: result.scheduled_at || null,
      lastEvent: result.last_event || null,
      html: result.html || null,
      text: result.text || null,
    })
  }

  return NextResponse.json({
    configured: Boolean(process.env.RESEND_API_KEY && from),
    from: from || null,
    replyTo: replyTo || null,
    senders: from ? senderOptions(from) : [],
  })
}

export async function sendMail(request: Request, companyRoute: boolean) {
  const authorization = request.headers.get("authorization")
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""

  if (!idToken || !(await hasValidFirebaseSession(idToken))) {
    return NextResponse.json({ error: "Your session has expired. Sign in again and retry." }, { status: 401 })
  }

  let apiKey = companyRoute ? "" : process.env.RESEND_API_KEY || ""
  let from = normalizeEmailAddress(process.env.EMAIL_FROM || "")
  let replyTo = normalizeEmailAddress(process.env.EMAIL_REPLY_TO || "") || from

  let payload: { to?: unknown; cc?: unknown; from?: unknown; intent?: unknown; subject?: unknown; previewText?: unknown; text?: unknown; html?: unknown; imageUrl?: unknown; brand?: unknown; cta?: unknown; branded?: unknown; type?: unknown; welcome?: unknown; templateId?: unknown; companyId?: unknown; projectId?: unknown; documentType?: unknown; documentId?: unknown; scheduledAt?: unknown; separately?: unknown; history?: EmailHistoryInput; attachments?: unknown; threading?: unknown }
  try {
    payload = (await request.json()) as typeof payload
  } catch {
    return NextResponse.json({ error: "The email request could not be read." }, { status: 400 })
  }

  if (payload.welcome === true) {
    if (companyRoute) return NextResponse.json({ error: "Invalid mailbox." }, { status: 400 })
    // This special self-service action must never accept arbitrary platform mail content.
    payload = { welcome: true, to: payload.to, templateId: "welcome-client-portal" }
  }
  const rawAttachments = payload.attachments === undefined ? [] : payload.attachments
  if (!Array.isArray(rawAttachments) || rawAttachments.length > MAX_EMAIL_ATTACHMENTS) {
    return NextResponse.json({ error: `Attach up to ${MAX_EMAIL_ATTACHMENTS} files.` }, { status: 400 })
  }
  const attachments: EmailAttachment[] = []
  const attachmentInfo: EmailAttachmentInfo[] = []
  const storedAttachments: StoredEmailAttachment[] = []
  let attachmentBytes = 0
  for (const item of rawAttachments) {
    if (!item || typeof item !== "object") return NextResponse.json({ error: "An attachment could not be read." }, { status: 400 })
    const file = item as Record<string, unknown>
    if (typeof file.storagePath === "string") {
      if (
        typeof file.filename !== "string"
        || !file.filename.trim()
        || file.filename.length > 255
        || typeof file.contentType !== "string"
        || !/^[\w.+-]+\/[\w.+-]+$/.test(file.contentType)
        || typeof file.size !== "number"
        || !Number.isSafeInteger(file.size)
        || file.size <= 0
        || file.size > MAX_EMAIL_ATTACHMENT_BYTES
        || !/^email-attachments\/[A-Za-z0-9_-]+\/[0-9a-f-]+\/[0-9a-f-]+$/i.test(file.storagePath)
      ) {
        return NextResponse.json({ error: "An attachment could not be read." }, { status: 400 })
      }
      storedAttachments.push({ filename: file.filename, contentType: file.contentType, size: file.size, storagePath: file.storagePath })
      continue
    }
    if (typeof file.filename !== "string" || !file.filename.trim() || file.filename.length > 255 || typeof file.content !== "string" || file.content.length > Math.ceil(MAX_EMAIL_ATTACHMENT_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.content) || file.content.length % 4 !== 0) {
      return NextResponse.json({ error: "An attachment could not be read." }, { status: 400 })
    }
    const contentType = typeof file.contentType === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(file.contentType) ? file.contentType : "application/octet-stream"
    const size = Buffer.from(file.content, "base64").length
    attachmentBytes += size
    if (!size || attachmentBytes > MAX_EMAIL_ATTACHMENT_BYTES) return NextResponse.json({ error: `Attachments can total up to ${MAX_EMAIL_ATTACHMENT_MEGABYTES} MB.` }, { status: 400 })
    attachments.push({ filename: file.filename.replace(/[\r\n]/g, "_"), contentType, content: file.content })
    attachmentInfo.push({ filename: file.filename.replace(/[\r\n]/g, "_"), size })
  }

  let recipients = (Array.isArray(payload.to) ? payload.to : [payload.to])
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean)
  const ccInput = parseEmailList(Array.isArray(payload.cc) ? payload.cc.filter((value): value is string => typeof value === "string") : typeof payload.cc === "string" ? payload.cc : undefined)
  let subject = typeof payload.subject === "string" ? payload.subject.trim() : ""
  let text = typeof payload.text === "string" ? payload.text.trim() : ""
  const previewText = typeof payload.previewText === "string" ? payload.previewText.trim().slice(0, PREVIEW_TEXT_MAX) : ""
  let requestedHtml = typeof payload.html === "string" ? payload.html.trim() : ""
  const imagePath = typeof payload.imageUrl === "string" && payload.imageUrl.startsWith("/") ? payload.imageUrl : ""
  const messageKind: EmailMessageKind = payload.type === "marketing" ? "marketing" : "transactional"
  const isWelcome = payload.welcome === true
  const templateId = typeof payload.templateId === "string" && payload.templateId.trim()
    ? payload.templateId.trim()
    : "welcome-client-portal"
  const context: EmailContext = {
    companyId: typeof payload.companyId === "string" ? payload.companyId.trim() : undefined,
    projectId: typeof payload.projectId === "string" ? payload.projectId.trim() : undefined,
    documentType: typeof payload.documentType === "string" ? payload.documentType.trim() : undefined,
    documentId: typeof payload.documentId === "string" ? payload.documentId.trim() : undefined,
    intent: payload.intent === "reminder" ? "reminder" : undefined,
  }
  const threadingInput = payload.threading && typeof payload.threading === "object" ? payload.threading as Record<string, unknown> : {}
  const cleanHeader = (value: unknown, max = 998) => typeof value === "string" ? value.replace(/[\r\n]/g, " ").trim().slice(0, max) : ""
  const threading: EmailThreading = {
    threadId: cleanHeader(threadingInput.threadId, 256) || undefined,
    inReplyTo: cleanHeader(threadingInput.inReplyTo) || undefined,
    references: Array.isArray(threadingInput.references)
      ? Array.from(new Set(threadingInput.references.map((value) => cleanHeader(value)).filter(Boolean))).slice(-20)
      : undefined,
  }

  let scheduledAtIso = ""
  if (typeof payload.scheduledAt === "string" && payload.scheduledAt.trim()) {
    const when = new Date(payload.scheduledAt.trim())
    if (Number.isNaN(when.getTime())) {
      return NextResponse.json({ error: "The scheduled time could not be read." }, { status: 400 })
    }
    if (when.getTime() < Date.now() + 60_000) {
      return NextResponse.json({ error: "Pick a scheduled time at least a minute from now." }, { status: 400 })
    }
    if (when.getTime() > Date.now() + 30 * 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: "Emails can be scheduled up to 30 days ahead." }, { status: 400 })
    }
    scheduledAtIso = when.toISOString()
  }

  if (recipients.length === 0 || recipients.some((recipient) => !EMAIL_PATTERN.test(recipient))) {
    return NextResponse.json({ error: "Enter a valid recipient email address or choose a contact list." }, { status: 400 })
  }
  const maxRecipients = messageKind === "marketing" || payload.separately === true ? MAX_SEPARATE_RECIPIENTS : MAX_GROUP_RECIPIENTS
  if (recipients.length > maxRecipients) {
    return NextResponse.json({ error: `You can email up to ${maxRecipients} people at a time.` }, { status: 400 })
  }
  if (ccInput.invalid.length) {
    return NextResponse.json({ error: `Check the Cc addresses: ${ccInput.invalid.join(", ")}` }, { status: 400 })
  }
  const cc = ccInput.valid.filter((email) => !recipients.some((recipient) => recipient.toLowerCase() === email))
  if (cc.length > MAX_CC) {
    return NextResponse.json({ error: `You can copy up to ${MAX_CC} people.` }, { status: 400 })
  }
  if (cc.length && (messageKind === "marketing" || isWelcome)) {
    return NextResponse.json({ error: "Cc only works on regular emails, not marketing or welcome emails." }, { status: 400 })
  }
  if (isWelcome && (messageKind !== "transactional" || recipients.length !== 1)) {
    return NextResponse.json({ error: "A welcome email must be a single transactional message." }, { status: 400 })
  }

  let suppressedRecipients: string[] = []
  const caller = await getAdminCaller(idToken)
  if (!caller) return NextResponse.json({ error: "Your account setup is incomplete." }, { status: 403 })
  if (!caller.data.role) return NextResponse.json({ error: "Your account setup is incomplete." }, { status: 403 })
  const platformAdmin = caller.data.role === "superadmin"
  if (isWelcome) {
    const { auth } = adminServices()
    const user = await auth.getUser(caller.uid)
    if (!user.email || user.email.toLowerCase() !== recipients[0].toLowerCase() || !caller.data.welcomeEmailPending) {
      return NextResponse.json({ error: "Welcome email unavailable." }, { status: 403 })
    }
  }
  const callerIsAdmin = platformAdmin && !companyRoute
  const scopedCompanyId = companyRoute ? context.companyId || "" : ""
  if (companyRoute && (!scopedCompanyId || scopedCompanyId.includes("/") || scopedCompanyId === PLATFORM_MAIL || (!platformAdmin && !worksAt(caller.data, scopedCompanyId)))) {
    return NextResponse.json({ error: "Invalid company mailbox." }, { status: 403 })
  }
  if (!companyRoute && !platformAdmin && !(isWelcome && caller.data.welcomeEmailPending && caller.data.email === recipients[0])) {
    return NextResponse.json({ error: "Platform email requires administrator access." }, { status: 403 })
  }
  if (companyRoute && (context.documentType === CLIENT_REPORT || context.intent === "reminder" || scheduledAtIso)) {
    return NextResponse.json({ error: "Company Gmail supports immediate sends only. Reports and reminders use platform email." }, { status: 400 })
  }
  const scopedOrg = scopedCompanyId ? (await caller.db.collection("organizations").doc(scopedCompanyId).get()).data() : undefined
  if (scopedCompanyId && !scopedOrg) {
    return NextResponse.json({ error: "Company not found." }, { status: 404 })
  }
  if (storedAttachments.length) {
    const ownedPrefix = `email-attachments/${caller.uid}/`
    if (storedAttachments.some((attachment) => !attachment.storagePath.startsWith(ownedPrefix))) {
      return NextResponse.json({ error: "An attachment is not available to this account." }, { status: 403 })
    }
    try {
      for (const attachment of storedAttachments) {
        // Read only: the files are removed once the email has gone, and the composer removes them if it fails.
        const storedFile = caller.storage.bucket().file(attachment.storagePath)
        const [metadata] = await storedFile.getMetadata()
        const storedSize = Number(metadata.size || 0)
        if (!Number.isSafeInteger(storedSize) || storedSize <= 0 || storedSize !== attachment.size || attachmentBytes + storedSize > MAX_EMAIL_ATTACHMENT_BYTES) {
          return NextResponse.json({ error: `Attachments can total up to ${MAX_EMAIL_ATTACHMENT_MEGABYTES} MB.` }, { status: 400 })
        }
        const [content] = await storedFile.download()
        attachmentBytes += content.length
        attachments.push({
          filename: attachment.filename.replace(/[\r\n]/g, "_"),
          contentType: typeof metadata.contentType === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(metadata.contentType) ? metadata.contentType : attachment.contentType,
          content: content.toString("base64"),
        })
        attachmentInfo.push({ filename: attachment.filename.replace(/[\r\n]/g, "_"), size: content.length })
      }
    } catch {
      return NextResponse.json({ error: "An attachment could not be retrieved. Reattach it and try again." }, { status: 503 })
    }
  }
  if (companyRoute || !payload.brand) {
    if (scopedOrg) {
      payload.brand = {
        name: typeof scopedOrg.name === "string" ? scopedOrg.name : undefined,
        logoUrl: typeof scopedOrg.logoUrl === "string" ? scopedOrg.logoUrl : undefined,
        website: typeof scopedOrg.website === "string" ? scopedOrg.website : undefined,
        address: typeof scopedOrg.address === "string" ? scopedOrg.address : undefined,
        phone: typeof scopedOrg.phone === "string" ? scopedOrg.phone : undefined,
      }
    } else {
      const settings = (await caller.db.collection("platform").doc("settings").get()).data() || {}
      payload.brand = {
        name: typeof settings.name === "string" ? settings.name : undefined,
        logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : undefined,
        email: typeof settings.senderEmail === "string" ? settings.senderEmail : undefined,
      }
    }
  }
  apiKey = companyRoute ? "" : await getPlatformSecret("RESEND_API_KEY", apiKey)
  const resendFrom = companyRoute ? "" : normalizeEmailAddress(await getPlatformSecret("EMAIL_FROM", from))
  const history = payload.history && typeof payload.history === "object" ? payload.history : {}
  const gmailScopeCompanyId = scopedCompanyId || undefined
  const mailbox = await loadGmailMailbox(gmailScopeCompanyId)
  if (companyRoute && (!mailbox.connected || !mailbox.senders.length)) {
    return NextResponse.json({ error: "Connect this company's Gmail before sending." }, { status: 409 })
  }
  from = resendFrom || mailbox.senders[0]?.display || mailbox.email
  const configuredReplyTo = companyRoute ? mailbox.email : normalizeEmailAddress(await getPlatformSecret("EMAIL_REPLY_TO", process.env.EMAIL_REPLY_TO || ""))
  replyTo = configuredReplyTo || from
  const resendAvailableSenders = companyRoute ? [] : senderOptions(resendFrom || from)
  const requestedSender = typeof payload.from === "string" ? normalizeEmailAddress(payload.from) : ""
  const requestedAddress = extractEmailAddress(requestedSender).toLowerCase()
  const findRequestedSender = () => [...mailbox.senders.map((item) => item.display), ...resendAvailableSenders]
    .findLast((candidate) => extractEmailAddress(candidate).toLowerCase() === requestedAddress)
  const sendsFromGmail = (address: string) => mailbox.connected && !scheduledAtIso && mailbox.senders.some((item) => extractEmailAddress(item.display).toLowerCase() === extractEmailAddress(address).toLowerCase())
  let useGmail = mailbox.connected && !scheduledAtIso && (!from || sendsFromGmail(from))
  if (requestedSender) {
    let selectedSender = findRequestedSender()
    // Gmail is connected but its address list didn't load. Gmail only sends as addresses the mailbox owns, so staff can go ahead.
    if (!selectedSender && callerIsAdmin && !gmailScopeCompanyId && mailbox.listFailed && EMAIL_PATTERN.test(requestedAddress)) {
      selectedSender = requestedSender.includes("<") ? requestedSender : senderDisplay(requestedAddress, undefined, "VisualCNS")
      mailbox.senders = [{ email: requestedAddress, display: selectedSender }]
    }
    if (!selectedSender && mailbox.unreachable) {
      return NextResponse.json({ error: "Gmail didn't respond, so this wasn't sent. Try again in a minute. If it keeps happening, reconnect Gmail." }, { status: 503 })
    }
    if (!selectedSender) return NextResponse.json({ error: `This email can't be sent from ${requestedAddress}. Pick another address next to From.` }, { status: 400 })
    from = selectedSender
    useGmail = sendsFromGmail(selectedSender)
    replyTo = configuredReplyTo || from
  }
  if (companyRoute && !useGmail) return NextResponse.json({ error: "Select a connected company sender." }, { status: 403 })
  // Gmail can't hold a message for later, so a scheduled send goes through Resend, which only
  // accepts addresses on its verified domains. Swap a Gmail sender for the Resend sender with the
  // same name (jide@visualcns.com -> jide@mail.visualcns.com) and keep replies going to Gmail.
  const fromIsResendSender = resendAvailableSenders.some((candidate) => extractEmailAddress(candidate).toLowerCase() === extractEmailAddress(from).toLowerCase())
  if (scheduledAtIso && from && !fromIsResendSender) {
    const gmailAddress = extractEmailAddress(from)
    const localPart = gmailAddress.split("@")[0]?.toLowerCase()
    const resendSender = resendAvailableSenders.find((candidate) => extractEmailAddress(candidate).split("@")[0]?.toLowerCase() === localPart) || resendAvailableSenders[0]
    if (!resendSender || !apiKey) {
      return NextResponse.json({ error: `${gmailAddress} can only send now, not on a schedule. Click Send now instead.` }, { status: 400 })
    }
    const displayName = from.includes("<") ? from.slice(0, from.indexOf("<")).trim().replace(/^"|"$/g, "") : ""
    from = displayName ? `${displayName} <${extractEmailAddress(resendSender)}>` : resendSender
    replyTo = configuredReplyTo || gmailAddress
    useGmail = false
  }
  if ((!apiKey && !useGmail) || !from) {
    return NextResponse.json({ error: "Email sending is not configured for this platform." }, { status: 503 })
  }
  if (isWelcome) {
    if (!caller) return NextResponse.json({ error: "Your session has expired. Sign in again and retry." }, { status: 401 })
    const templateSnapshot = await caller.db.collection(mailCollection(PLATFORM_MAIL, "emailTemplates")).doc(`${PLATFORM_MAIL}__${templateId}`).get()
    if (!templateSnapshot.exists) {
      return NextResponse.json({ error: "The welcome email template is not available." }, { status: 503 })
    }
    const template = templateSnapshot.data() || {}
    const customerName = String(caller.data.displayName || recipients[0].split("@")[0]).trim()
    subject = String(template.subject || "").replaceAll("[Customer Name]", customerName).trim()
    text = String(template.body || "").replaceAll("[Customer Name]", customerName).trim()
    const templateImageUrl = typeof template.imageUrl === "string" ? template.imageUrl.trim() : ""
    requestedHtml = markdownToHtml(text)
    if (templateImageUrl) {
      requestedHtml += `<p><img src="${escapeHtml(templateImageUrl)}" alt="${escapeHtml(String(template.imageAlt || "Message image"))}" style="display:block;width:100%;max-width:720px;height:auto;border-radius:12px;margin-top:24px;" /></p>`
    }
  }
  if (!subject || subject.length > 200) {
    return NextResponse.json({ error: "Add a subject no longer than 200 characters." }, { status: 400 })
  }
  if (EMAIL_PATTERN.test(subject) || recipients.some((recipient) => recipient.toLowerCase() === subject.toLowerCase())) {
    return NextResponse.json(
      { error: "Add a message subject—the recipient email cannot be used as the subject." },
      { status: 400 },
    )
  }
  if (!text || text.length > 20_000) {
    return NextResponse.json({ error: "Add a message no longer than 20,000 characters." }, { status: 400 })
  }
  // A document goes out from the company it belongs to: its own team sends it, or VisualCNS.
  if (context.documentId && !callerIsAdmin) {
    const collectionName = COLLECTION_BY_TYPE[context.documentType ?? ""]
    const sentDocument = collectionName ? await caller.db.collection(collectionName).doc(context.documentId).get() : null
    const documentCompanyId = sentDocument?.exists ? String(sentDocument.get("companyId") || "") : ""
    if (!documentCompanyId || documentCompanyId !== scopedCompanyId) {
      return NextResponse.json({ error: "You can only send your own company's documents." }, { status: 403 })
    }
  }
  if (messageKind === "marketing") {
    if (!caller || (!callerIsAdmin && !scopedCompanyId)) {
      return NextResponse.json({ error: "Only the superadmin or a company member can send marketing emails." }, { status: 403 })
    }

    try {
      const marketing = await getMarketingRecipients(recipients, scopedCompanyId)
      if (!useGmail && marketing.unknownRecipients.length > 0) {
        return NextResponse.json(
          { error: `Marketing emails can only be sent to subscribed contacts or your company leads. Not found: ${marketing.unknownRecipients.join(", ")}` },
          { status: 400 },
        )
      }
      recipients = useGmail ? recipients.filter((email) => !marketing.suppressedRecipients.includes(normalizeSubscriptionEmail(email))) : marketing.allowedRecipients
      suppressedRecipients = marketing.suppressedRecipients
      if (recipients.length === 0) {
        return NextResponse.json({ error: "All selected contacts have unsubscribed from marketing emails." }, { status: 400 })
      }
    } catch {
      return NextResponse.json({ error: "Marketing subscription status could not be checked. Try again." }, { status: 503 })
    }
  }

  // Claimed only after everything above has passed, so a rejected request doesn't lock the welcome email.
  let welcomeClaim: WelcomeClaim | null = null
  if (isWelcome) {
    welcomeClaim = await claimWelcomeEmail(caller, recipients[0])
    if (!welcomeClaim) return NextResponse.json({ error: "This welcome email has already been sent or is already being delivered." }, { status: 409 })
  }
  const removeStoredAttachments = () => Promise.all(storedAttachments.map((attachment) =>
    caller.storage.bucket().file(attachment.storagePath).delete({ ignoreNotFound: true }).catch(() => undefined)))

  const richHtml = fitEmailImages(styleEmailButtons(linkifyHtml(requestedHtml.replace(/(src=["'])\/([^"']*)/gi, `$1${SITE_ORIGIN}/$2`))))
  const messageContent = [
    richHtml || text.split(/\n\s*\n/).map((paragraph) => `<p>${linkify(escapeHtml(paragraph)).replace(/\n/g, "<br />")}</p>`).join(""),
    imagePath && !requestedHtml
      ? `<p><img src="${escapeHtml(`${SITE_ORIGIN}${imagePath}`)}" alt="Gaia AI assistant" style="display:block;width:100%;max-width:720px;height:auto;border-radius:12px;margin-top:24px;" /></p>`
      : "",
  ].join("")
  const brandSource = payload.brand && typeof payload.brand === "object" ? payload.brand as Record<string, unknown> : {}
  const ctaSource = payload.cta && typeof payload.cta === "object" ? payload.cta as Record<string, unknown> : {}
  const ctaText = safeBrandValue(ctaSource.text, "Open your company page") || "Open your company page"
  const ctaUrl = typeof ctaSource.url === "string" && ctaSource.url.trim()
    ? absoluteWebUrl(safeBrandValue(ctaSource.url), `${SITE_ORIGIN}/`)
    : ""
  const companyBrand = {
    name: safeBrandValue(brandSource.name),
    address: safeBrandValue(brandSource.address),
    website: safeBrandValue(brandSource.website),
    logoUrl: typeof brandSource.logoUrl === "string" ? brandSource.logoUrl : "",
  }
  const footerText = [
    safeBrandValue(brandSource.name, "VisualCNS") || "VisualCNS",
    emailFooterAddress(safeBrandValue(brandSource.address, "Lagos, Nigeria"), safeBrandValue(brandSource.website, "visualcns.com")),
    extractEmailAddress(from),
    safeBrandValue(brandSource.phone),
    safeBrandValue(brandSource.website, "visualcns.com"),
  ].filter(Boolean).join(" · ")
  const useBrandedLayout = payload.branded !== false

  const recipientNames = new Map((Array.isArray(history.recipients) ? history.recipients : []).flatMap((item) => {
    const person = item && typeof item === "object" ? item as Record<string, unknown> : {}
    return typeof person.email === "string" && typeof person.name === "string" ? [[person.email.trim().toLowerCase(), person.name] as const] : []
  }))

  async function sendOne(to: string[], unsubscribeEmail?: string, copy: string[] = []) {
    // "{first name}" becomes the person's own name, or "there" when it isn't known or several people share one email.
    const savedName = to.length === 1 ? recipientNames.get(to[0].toLowerCase()) : undefined
    // A contact with no saved name is listed under the start of their address, which isn't a name to greet them by.
    const personName = savedName?.trim().toLowerCase() === to[0].split("@")[0].toLowerCase() ? undefined : savedName
    const personalSubject = fillFirstName(subject, personName)
    const personalContent = fillFirstName(messageContent, personName ? escapeHtml(personName) : undefined)
    const personalText = fillFirstName(text, personName)
    const personalPreview = fillFirstName(previewText, personName)
    const unsubscribeLink = unsubscribeEmail ? unsubscribeUrl(unsubscribeEmail) : ""
    const brandName = companyRoute ? companyBrand.name || extractEmailAddress(from) : safeBrandValue(brandSource.name, "VisualCNS")
    const sentToText = unsubscribeEmail ? `This email was sent to ${unsubscribeEmail} because you agreed to receive news, offers and updates from ${brandName}. If you don't want these emails, unsubscribe here:` : ""
    const plainHtml = `${personalPreview ? previewTextHtml(personalPreview) : ""}${personalContent}${unsubscribeLink ? `<p style="font-size:12px;color:#6d7280">This email was sent to ${escapeHtml(unsubscribeEmail || "")} because you agreed to receive news, offers and updates from ${escapeHtml(brandName)}. If you don't want these emails, <a href="${escapeHtml(unsubscribeLink)}">unsubscribe here</a>.</p>` : ""}`
    const html = companyRoute && useBrandedLayout
      ? companyEmailLayout(plainHtml, companyBrand, { url: ctaUrl, text: ctaText })
      : useBrandedLayout ? brandedEmail(personalContent, personalSubject, payload.brand, from, payload.cta, unsubscribeLink, unsubscribeEmail, personalPreview) : plainHtml
    const brandedText = companyRoute && useBrandedLayout
      ? [personalText, ctaUrl, companyBrand.name, companyBrand.address, companyBrand.website, sentToText, unsubscribeLink].filter(Boolean).join("\n\n")
      : useBrandedLayout
      ? `${personalText}${ctaUrl ? `\n\n${ctaText}: ${ctaUrl}` : ""}\n\n---\n${footerText}\nX: ${X_URL}\nLinkedIn: ${LINKEDIN_URL}\nInstagram: ${INSTAGRAM_URL}\nHelp center: ${SITE_ORIGIN}/help\nTerms of use: ${SITE_ORIGIN}/terms${unsubscribeLink ? `\n\n${sentToText} ${unsubscribeLink}` : ""}`
      : `${personalText}${unsubscribeLink ? `\n\n${sentToText} ${unsubscribeLink}` : ""}`
    if (useGmail) {
      const result = await sendGmailMessage({ from, to, cc: copy, replyTo, subject: personalSubject, text: brandedText, html, attachments, ...threading }, gmailScopeCompanyId)
      return { response: { ok: Boolean(result.id), status: result.id ? 200 : 502 }, result: { id: result.id ? `gmail:${result.id}` : undefined, threadId: result.threadId } as ResendResponse, html, brandedText }
    }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
        "User-Agent": "VisualCNS Dashboard/1.0",
      },
      body: JSON.stringify({
        from,
        to,
        ...(copy.length ? { cc: copy } : {}),
        subject: personalSubject,
        text: brandedText,
        html,
        ...(attachments.length ? { attachments: attachments.map(({ filename, content }) => ({ filename, content })) } : {}),
        reply_to: replyTo,
        ...(scheduledAtIso ? { scheduled_at: scheduledAtIso } : {}),
        ...((unsubscribeLink || threading.inReplyTo || threading.references?.length)
          ? { headers: {
            ...(unsubscribeLink ? { "List-Unsubscribe": `<${unsubscribeLink}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}),
            ...(threading.inReplyTo ? { "In-Reply-To": threading.inReplyTo } : {}),
            ...(threading.references?.length ? { References: threading.references.join(" ") } : {}),
          } }
          : {}),
      }),
      cache: "no-store",
    })
    const result = (await response.json().catch(() => ({}))) as ResendResponse
    return { response, result, html, brandedText }
  }

  // Marketing, and anything sent to a contact list, goes to each person on their own, so nobody sees the others' addresses.
  if (messageKind === "marketing" || (payload.separately === true && recipients.length > 1)) {
    const marketing = messageKind === "marketing"
    // Who this message has reached so far, so retrying after a failure skips them. Cleared once everyone has it.
    const progressRef = caller.db.collection(mailCollection(scopedCompanyId || PLATFORM_MAIL, "emailSendProgress")).doc(
      createHash("sha256").update(JSON.stringify([caller.uid, subject, text, scheduledAtIso, [...recipients].sort()])).digest("hex"),
    )
    // Claimed in a transaction, so a second tap can't email people the first is still working through.
    const claim = await caller.db.runTransaction(async (transaction) => {
      const progress = (await transaction.get(progressRef)).data()
      const age = Date.now() - Date.parse(String(progress?.updatedAt || ""))
      if (progress?.done && age < SEND_REPEAT_MS) return "done" as const
      if (progress?.running && age < SEND_STALLED_MS) return "running" as const
      const already: Array<{ email: string; id: string }> = progress && !progress.done && age < 24 * 60 * 60 * 1000 && Array.isArray(progress.sent) ? progress.sent : []
      transaction.set(progressRef, { sent: already, running: true, done: false, updatedAt: new Date().toISOString() })
      return already
    }).catch(() => null)
    if (!claim) return NextResponse.json({ error: "This email could not be started. Try again." }, { status: 503 })
    if (claim === "done") return NextResponse.json({ error: "This email has already been sent to everyone on the list." }, { status: 409 })
    if (claim === "running") return NextResponse.json({ error: "This email is still being sent. Wait a few minutes before trying again." }, { status: 409 })
    const sent = claim
    const saveProgress = (state: { running: boolean; done?: boolean }) =>
      progressRef.set({ sent, done: false, ...state, updatedAt: new Date().toISOString() }).catch(() => undefined)
    const alreadySent = new Set(sent.map((item) => item.email))
    let content: { html: string; text: string } | null = null
    // Anyone copied gets one copy, with the first email.
    const copyFirst: string[] = marketing || sent.length ? [] : cc
    // Counted against the company's monthly allowance, as a single email would be.
    const countedCompany = !marketing && !callerIsAdmin ? scopedCompanyId : ""
    let unsentCount = recipients.filter((recipient) => !alreadySent.has(recipient)).length + copyFirst.length
    if (countedCompany && unsentCount) {
      const allowance = await reserveEmails(caller.db, countedCompany, unsentCount).catch(() => null)
      if (!allowance?.ok) await saveProgress({ running: false })
      if (!allowance) return NextResponse.json({ error: "Your email allowance could not be checked. Try again." }, { status: 503 })
      if (!allowance.ok) return NextResponse.json({ error: `You've used ${allowance.used.toLocaleString("en-US")} of your ${allowance.limit.toLocaleString("en-US")} emails this month and this send needs ${unsentCount}. Upgrade your plan on the Pricing page to send more.` }, { status: 429 })
    }
    // A few at a time, no faster than about two a second, which Gmail and Resend both accept.
    const waiting = recipients.filter((recipient) => !alreadySent.has(recipient))
    const batchSize = useGmail ? 3 : 1
    const startedAt = Date.now()
    for (let index = 0; index < waiting.length; index += batchSize) {
      const batchStartedAt = Date.now()
      const outOfTime = batchStartedAt - startedAt > SEND_TIME_BUDGET_MS
      const batch = outOfTime ? [] : waiting.slice(index, index + batchSize)
      const attempts = await Promise.all(batch.map(async (recipient, position) => {
        const copy = index === 0 && position === 0 ? copyFirst : []
        const attempt = await sendOne([recipient], marketing ? recipient : undefined, copy).catch(() => null)
        return { recipient, copy, attempt }
      }))
      for (const { recipient, copy, attempt } of attempts) {
        if (!attempt?.response.ok || !attempt.result.id) continue
        sent.push({ email: recipient, id: attempt.result.id })
        content = { html: attempt.html, text: attempt.brandedText }
        unsentCount -= 1 + copy.length
      }
      const failed = attempts.find(({ attempt }) => !attempt?.response.ok || !attempt.result.id)
      if (failed || outOfTime) {
        await saveProgress({ running: false })
        if (countedCompany) await releaseEmails(caller.db, countedCompany, unsentCount).catch(() => undefined)
        const providerMessage = failed?.attempt?.result.error?.message || failed?.attempt?.result.message
        const reason = failed ? `The email could not be sent to ${failed.recipient}${providerMessage ? `: ${providerMessage}` : ""}.` : "This list takes more than one go."
        return NextResponse.json(
          { error: `${reason} ${sent.length} of ${recipients.length} sent. Tap Send again to send the rest.`, sentCount: sent.length },
          { status: failed?.attempt && failed.attempt.response.status >= 400 ? failed.attempt.response.status : 502 },
        )
      }
      await saveProgress({ running: true })
      const rest = batchSize * 500 - (Date.now() - batchStartedAt)
      if (rest > 0 && index + batchSize < waiting.length) await new Promise((resolve) => setTimeout(resolve, rest))
    }
    await saveProgress({ running: false, done: true })
    if (!content) return NextResponse.json({ error: "This email has already been sent to everyone on the list." }, { status: 409 })
    await removeStoredAttachments()
    if (caller && context.documentId && !scheduledAtIso) {
      try { await markContextAsSent(caller.db, context) } catch { /* Sending remains successful if object sync is temporarily unavailable. */ }
    }
    let historySaved = true
    try {
      await saveEmailHistory(caller, sent[0].id, history, {
        owner: scopedCompanyId || PLATFORM_MAIL,
        to: recipients,
        cc: marketing ? [] : cc,
        subject,
        from,
        replyTo,
        html: content.html,
        text: content.text,
        scheduledAt: scheduledAtIso,
        messageKind,
        context,
        attachments: attachmentInfo,
        threading,
      })
    } catch {
      historySaved = false
    }
    if (!companyRoute) void recordPlatformUsage("emailsSent", sent.length).catch(() => undefined)
    return NextResponse.json({
      id: sent[0].id,
      ids: sent.map((item) => item.id),
      html: content.html,
      text: content.text,
      replyTo: replyTo || null,
      threadId: threading.threadId || null,
      suppressedCount: suppressedRecipients.length,
      cc: marketing ? undefined : cc,
      scheduledAt: scheduledAtIso || null,
      historySaved,
    })
  }

  // Client companies send within their plan's monthly allowance; VisualCNS's own staff aren't limited.
  const limitedCompany = caller && !callerIsAdmin ? scopedCompanyId : ""
  const emailCount = recipients.length + cc.length
  if (limitedCompany) {
    const allowance = await reserveEmails(caller.db, limitedCompany, emailCount).catch(() => null)
    if (!allowance) {
      if (welcomeClaim) await releaseWelcomeEmail(welcomeClaim).catch(() => undefined)
      return NextResponse.json({ error: "Your email allowance could not be checked. Try again." }, { status: 503 })
    }
    if (!allowance.ok) {
      if (welcomeClaim) await releaseWelcomeEmail(welcomeClaim).catch(() => undefined)
      const left = Math.max(0, allowance.limit - allowance.used)
      return NextResponse.json({ error: `You've used ${allowance.used.toLocaleString("en-US")} of your ${allowance.limit.toLocaleString("en-US")} emails this month${left ? ` and this send needs ${emailCount}` : ""}. Upgrade your plan on the Pricing page to send more.` }, { status: 429 })
    }
  }
  const giveBack = () => (limitedCompany ? releaseEmails(caller.db, limitedCompany, emailCount).catch(() => undefined) : undefined)

  let attempt: Awaited<ReturnType<typeof sendOne>>
  try {
    attempt = await sendOne(recipients, undefined, cc)
  } catch {
    await giveBack()
    if (welcomeClaim) await releaseWelcomeEmail(welcomeClaim).catch(() => undefined)
    return NextResponse.json({ error: "The email provider could not be reached. Try again." }, { status: 502 })
  }
  if (!attempt.response.ok || !attempt.result.id) {
    const providerMessage = attempt.result.error?.message || attempt.result.message
    await giveBack()
    if (welcomeClaim) await releaseWelcomeEmail(welcomeClaim).catch(() => undefined)
    return NextResponse.json(
      { error: providerMessage || "The email provider could not accept this message. Try again." },
      { status: attempt.response.status >= 400 ? attempt.response.status : 502 },
    )
  }
  await removeStoredAttachments()

  if (caller && context.documentId && !scheduledAtIso) {
    try { await markContextAsSent(caller.db, context) } catch { /* Sending remains successful if object sync is temporarily unavailable. */ }
  }
  let historySaved = true
  try {
    await saveEmailHistory(caller, attempt.result.id, history, {
      owner: scopedCompanyId || PLATFORM_MAIL,
      to: recipients,
      cc,
      subject,
      from,
      replyTo,
      html: attempt.html,
      text: attempt.brandedText,
      scheduledAt: scheduledAtIso,
      messageKind,
      context,
      attachments: attachmentInfo,
      threading: { ...threading, threadId: attempt.result.threadId || threading.threadId },
    })
  } catch {
    historySaved = false
  }
  if (welcomeClaim) {
    try { await completeWelcomeEmail(welcomeClaim) } catch { /* The claim expires and can be retried if persistence is temporarily unavailable. */ }
  }
  if (!companyRoute) void recordPlatformUsage("emailsSent", recipients.length + cc.length).catch(() => undefined)
  return NextResponse.json({ id: attempt.result.id, html: attempt.html, text: attempt.brandedText, replyTo: replyTo || null, threadId: attempt.result.threadId || threading.threadId || null, scheduledAt: scheduledAtIso || null, cc, context, historySaved })
}
