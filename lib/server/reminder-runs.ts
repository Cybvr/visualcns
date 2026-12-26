import { FieldValue, type Firestore, type QueryDocumentSnapshot } from "firebase-admin/firestore"

import type { Invoice } from "@/lib/billing"
import { parseEmailList } from "@/lib/email-composer"
import { invoiceIsOpen, reminderBody, reminderStageFor, reminderSubject, todayIso } from "@/lib/invoice-reminders"
import { markdownToHtml } from "@/lib/markdown"
import { getPlatformSecret, recordPlatformUsage } from "@/lib/server/platform-secrets"
import { LINKEDIN_URL, SITE_ORIGIN, X_URL, brandedEmail, extractEmailAddress, normalizeEmailAddress } from "@/lib/server/email-branding"

/*
 * Sends invoice reminders. Used by the daily job.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type InvoiceRow = { doc: QueryDocumentSnapshot; invoice: Invoice }

export function invoiceRow(doc: QueryDocumentSnapshot): InvoiceRow {
  return { doc, invoice: { ...(doc.data() as Omit<Invoice, "id">), id: doc.id } as Invoice }
}

/** Firestore rejects undefined fields, and older invoices can be missing some. */
function withoutUndefined<T extends Record<string, unknown>>(record: T): T {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)) as T
}

export type Sender = { apiKey: string; from: string; replyTo: string; brand: { name?: string; logoUrl?: string; email?: string } } | null

export async function loadSender(db: Firestore): Promise<Sender> {
  const apiKey = await getPlatformSecret("RESEND_API_KEY", process.env.RESEND_API_KEY || "")
  const from = normalizeEmailAddress(await getPlatformSecret("EMAIL_FROM", process.env.EMAIL_FROM || ""))
  const replyTo = normalizeEmailAddress(await getPlatformSecret("EMAIL_REPLY_TO", process.env.EMAIL_REPLY_TO || "")) || from
  const settings = (await db.collection("platform").doc("settings").get()).data() || {}
  if (!apiKey || !from) return null
  return {
    apiKey,
    from,
    replyTo,
    brand: {
      name: typeof settings.name === "string" ? settings.name : undefined,
      logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : undefined,
      email: typeof settings.senderEmail === "string" ? settings.senderEmail : undefined,
    },
  }
}

/** Posts one email to Resend. Returns its id, or "" when it wasn't accepted. */
export async function postEmail(sender: NonNullable<Sender>, key: string, body: Record<string, unknown>): Promise<string> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${sender.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      "User-Agent": "VisualCNS Dashboard/1.0",
    },
    body: JSON.stringify({ from: sender.from, reply_to: sender.replyTo, ...body }),
    cache: "no-store",
  }).catch(() => null)
  const result = (await response?.json().catch(() => ({}))) as { id?: string } | undefined
  return response?.ok && result?.id ? result.id : ""
}

/** The reminder an invoice is due today and hasn't had yet. */
export function dueStage({ invoice }: InvoiceRow, today = todayIso()) {
  if (!invoiceIsOpen(invoice)) return null
  const stage = reminderStageFor(invoice, today)
  return stage && !(invoice.remindersSent ?? []).includes(stage) ? stage : null
}

export type SendResult = "sent" | "failed" | "no-address" | "no-sender" | "not-due"

/** Sends an invoice's reminder for today's stage, once. With `retry`, a refused email is tried a second time. */
export async function sendReminder(db: Firestore, row: InvoiceRow, sender: Sender, { retry = false } = {}): Promise<SendResult> {
  const { doc, invoice } = row
  const today = todayIso()
  const stage = dueStage(row, today)
  if (!stage) return "not-due"
  const to = invoice.billTo?.email?.trim().toLowerCase() || ""
  if (!EMAIL_PATTERN.test(to)) return "no-address"
  if (!sender) return "no-sender"

  const cc = parseEmailList(invoice.reminderCc ?? []).valid.filter((email) => email !== to)
  const subject = reminderSubject(invoice, today)
  // Reminders go to open invoices, so the link and button open the public page with Pay now.
  const cta = { text: "Pay invoice", url: `${SITE_ORIGIN}/share/invoices/${encodeURIComponent(invoice.id)}` }
  const text = reminderBody(invoice, cta.url, today)
  const html = brandedEmail(markdownToHtml(text), subject, sender.brand, sender.from, cta)
  const footer = [sender.brand.name || "VisualCNS", extractEmailAddress(sender.from)].filter(Boolean).join(" · ")
  const plain = `${text}\n\n${cta.text}: ${cta.url}\n\n---\n${footer}\nX: ${X_URL}\nLinkedIn: ${LINKEDIN_URL}`

  // Same key for the same invoice, stage and day, so a retried run can't send twice.
  const key = `invoice-reminder-${invoice.id}-${stage}-${today}`
  const email = { to: [to], ...(cc.length ? { cc } : {}), subject, text: plain, html }
  const id = await postEmail(sender, key, email) || (retry ? await postEmail(sender, key, email) : "")
  if (!id) return "failed"

  // The email has gone, so a failed write below must not read as a failed reminder.
  invoice.remindersSent = [...(invoice.remindersSent ?? []), stage]
  const now = new Date().toISOString()
  try {
    await doc.ref.set({
      remindersSent: FieldValue.arrayUnion(stage),
      lastReminderAt: now,
      lastEmailSentAt: now,
      reminderCount: FieldValue.increment(1),
    }, { merge: true })
    // Show it in the email tool's Sent list like any other message.
    await db.collection("platformMail/shared/emailMessages").doc(id).set(withoutUndefined({
      id,
      companyId: "@platform",
      relatedCompanyId: invoice.companyId,
      createdBy: "automatic-reminder",
      providerId: id,
      to,
      ...(cc.length ? { cc } : {}),
      subject,
      createdAt: now,
      from: sender.from,
      replyTo: sender.replyTo,
      bodyHtml: html,
      bodyText: plain,
      recipients: [withoutUndefined({ email: to, name: invoice.billTo?.name || undefined, companyId: invoice.companyId })],
      documentType: "invoice",
      documentId: invoice.id,
      documentTitle: invoice.invoiceNumber,
      companyName: invoice.client,
      messageKind: "transactional",
      status: "sent",
    }))
  } catch (error) {
    console.error("A reminder was sent but couldn't be recorded", error)
  }
  void recordPlatformUsage("emailsSent", 1 + cc.length).catch(() => undefined)
  return "sent"
}
