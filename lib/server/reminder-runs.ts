import { FieldValue, type DocumentSnapshot, type Firestore, type QueryDocumentSnapshot } from "firebase-admin/firestore"

import type { AutomationRun } from "@/lib/automations"
import type { Invoice } from "@/lib/billing"
import { parseEmailList } from "@/lib/email-composer"
import { invoiceIsOpen, reminderBody, reminderStageFor, reminderSubject, todayIso } from "@/lib/invoice-reminders"
import { markdownToHtml } from "@/lib/markdown"
import type { Project } from "@/lib/projects"
import { getPlatformSecret, recordPlatformUsage } from "@/lib/server/platform-secrets"
import { LINKEDIN_URL, SITE_ORIGIN, X_URL, brandedEmail, extractEmailAddress, normalizeEmailAddress } from "@/lib/server/email-branding"

/*
 * Sends invoice reminders, and runs the Autopilot automations that do it.
 * Used by the daily job and by Run now, so both send and record the same way.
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
async function postEmail(sender: NonNullable<Sender>, key: string, body: Record<string, unknown>): Promise<string> {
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
    await db.collection("emailMessages").doc(id).set(withoutUndefined({
      id,
      companyId: invoice.companyId,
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

const PROBLEMS: Partial<Record<SendResult, string>> = {
  failed: "A reminder email couldn't be sent.",
  "no-address": "An invoice has no billing email, so its reminder wasn't sent.",
  "no-sender": "Email sending isn't set up, so reminders weren't sent.",
}

const reminders = (count: number) => `${count} ${count === 1 ? "reminder" : "reminders"}`

/**
 * Runs one Invoice reminders automation over its company's invoices and records
 * the run. A scheduled run that needs approval only counts what is due; running
 * it by hand is the approval.
 */
export async function runReminderAutomation(db: Firestore, automation: DocumentSnapshot, rows: InvoiceRow[], sender: Sender, trigger: AutomationRun["trigger"]) {
  const started = Date.now()
  const settings = (automation.get("automation") ?? {}) as NonNullable<Project["automation"]>
  // Only the invoices chosen for it, when some were.
  const chosen = settings.content?.type === "invoices" ? settings.content.ids : undefined
  const due = rows.filter((row) => (!chosen || chosen.includes(row.invoice.id)) && dueStage(row))
  const waiting = trigger === "scheduled" && settings.approval === true ? due.length : 0
  let sent = 0
  const problems = new Set<string>()
  if (!waiting) {
    for (const row of due) {
      const result = await sendReminder(db, row, sender, { retry: settings.retry !== false })
      if (result === "sent") sent += 1
      const problem = PROBLEMS[result]
      if (problem) problems.add(problem)
    }
  }

  const problem = [...problems].join(" ")
  const status: AutomationRun["status"] = waiting ? "waiting" : problem ? "failed" : "successful"
  const summary = waiting
    ? `${reminders(waiting)} waiting for approval.`
    : [sent ? `Sent ${reminders(sent)}.` : "", problem].filter(Boolean).join(" ") || "No reminders were due."
  const at = new Date(started).toISOString()
  const title = String(automation.get("title") || "Invoice reminders")

  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(automation.ref)
    const stats = (current.get("automationStats") ?? {}) as NonNullable<Project["automationStats"]>
    const number = (stats.runs ?? 0) + 1
    transaction.update(automation.ref, {
      automationStats: {
        runs: number,
        failed: (stats.failed ?? 0) + (status === "failed" ? 1 : 0),
        successful: (stats.successful ?? 0) + (status === "successful" ? 1 : 0),
        actions: (stats.actions ?? 0) + sent,
        lastRunAt: at,
        lastError: problem,
        waiting,
      },
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.set(db.collection("automationRuns").doc(), {
      companyId: String(automation.get("companyId") || ""),
      projectId: automation.id,
      title,
      number,
      trigger,
      status,
      summary,
      at,
      durationMs: Date.now() - started,
    })
  })

  const notify = status === "successful" ? settings.notifySuccess === true && sent > 0 : settings.notifyFailure !== false
  if (notify && sender && settings.notifyUid && trigger === "scheduled") {
    const to = String((await db.collection("users").doc(settings.notifyUid).get()).get("email") || "")
    if (EMAIL_PATTERN.test(to)) {
      const subject = `${title}: ${status === "waiting" ? "waiting for approval" : status}`
      const html = brandedEmail(markdownToHtml(summary), subject, sender.brand, sender.from, undefined)
      await postEmail(sender, `automation-${automation.id}-${at}`, { to: [to], subject, text: summary, html })
    }
  }
  return { status, summary, sent, failed: problems.size }
}
