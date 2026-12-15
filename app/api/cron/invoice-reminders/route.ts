import { NextResponse } from "next/server"

import { runsOnDay } from "@/lib/automation-schedule"
import { adminServices } from "@/lib/firebase-admin"
import { daysUntilDue, invoiceIsOpen, todayIso } from "@/lib/invoice-reminders"
import { invoiceRow, loadSender, runReminderAutomation, sendReminder } from "@/lib/server/reminder-runs"

// Runs once a day (see vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET".
// 1. Open invoices past their due date become "overdue".
// 2. Invoice reminders automations that are on and scheduled for today run.
// 3. Invoices with automatic reminders on get the reminder for today's stage, once.

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 })
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 })
  }

  const { db } = adminServices()
  const today = todayIso()
  const snapshot = await db.collection("invoices").where("status", "in", ["sent", "overdue"]).get()
  const summary = { checked: snapshot.size, markedOverdue: 0, automationsRun: 0, remindersSent: 0, failed: 0 }
  const rows = snapshot.docs.map(invoiceRow).filter((row) => invoiceIsOpen(row.invoice))

  for (const { doc, invoice } of rows) {
    const days = invoice.dueOn ? daysUntilDue(invoice.dueOn, today) : null
    if (invoice.status === "sent" && days !== null && days < 0) {
      await doc.ref.set({ status: "overdue" }, { merge: true })
      invoice.status = "overdue"
      summary.markedOverdue += 1
    }
  }

  const sender = await loadSender(db)

  const automations = (await db.collection("projects").where("automation.job", "==", "invoice-reminders").get()).docs
    .filter((doc) => doc.get("status") === "in-progress" && doc.get("isArchived") !== true && doc.get("companyId"))
    .filter((doc) => runsOnDay(doc.get("automation.days"), new Date()))
  for (const automation of automations) {
    try {
      const result = await runReminderAutomation(db, automation, rows.filter((row) => row.invoice.companyId === automation.get("companyId")), sender, "scheduled")
      summary.automationsRun += 1
      summary.remindersSent += result.sent
      summary.failed += result.failed
    } catch (error) {
      summary.failed += 1
      console.error("An automation run failed", error)
    }
  }

  // Anything an automation just sent is no longer due, so nothing goes out twice.
  for (const row of rows) {
    if (row.invoice.autoReminders !== true) continue
    const result = await sendReminder(db, row, sender)
    if (result === "sent") summary.remindersSent += 1
    if (result === "failed") summary.failed += 1
  }

  return NextResponse.json(summary)
}
