import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { getSiteAgencyId } from "@/lib/require-agency-id"
import { getAgencySecret } from "@/lib/server/agency-secrets"
import { normalizeEmailAddress } from "@/lib/server/email-branding"
import { hasGmailConnection, sendGmailMessage } from "@/lib/server/google-gmail"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://www.visualcns.com"
const ON_TIME = { yes: "Yes", mostly: "Mostly", no: "No" } as const

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

function whole(value: unknown, min: number, max: number) {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max ? (value as number) : undefined
}

/** Saves a response from the public form at /feedback and emails the agency. */
export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "The request could not be read." }, { status: 400 })
  }

  const name = text(body.name, 200)
  const email = text(body.email, 200)
  const overall = whole(body.overall, 1, 5)
  if (!name) return NextResponse.json({ error: "Please add your name." }, { status: 400 })
  if (!EMAIL_PATTERN.test(email)) return NextResponse.json({ error: "Please add a valid email." }, { status: 400 })
  if (!overall) return NextResponse.json({ error: "Please give an overall rating." }, { status: 400 })

  const onTime = typeof body.onTime === "string" && body.onTime in ON_TIME ? (body.onTime as keyof typeof ON_TIME) : undefined
  const feedback: Record<string, unknown> = {
    name,
    email,
    company: text(body.company, 200),
    overall,
    quality: whole(body.quality, 1, 5),
    communication: whole(body.communication, 1, 5),
    onTime,
    wentWell: text(body.wentWell, 2000),
    couldImprove: text(body.couldImprove, 2000),
    recommend: whole(body.recommend, 0, 10),
    testimonialOk: typeof body.testimonialOk === "boolean" ? body.testimonialOk : undefined,
    other: text(body.other, 2000),
  }
  for (const [key, value] of Object.entries(feedback)) if (value === undefined || value === "") delete feedback[key]

  // Save first so nothing is lost if email is down.
  const { db } = adminServices()
  try {
    await db.collection("feedback").add({ ...feedback, createdAt: FieldValue.serverTimestamp() })
  } catch {
    return NextResponse.json({ error: "Couldn't send your feedback. Try again." }, { status: 503 })
  }

  // Sent like the rest of the agency's mail: through the Gmail connected in
  // Admin > Account > Integrations, to that same inbox, so it lands in /admin/email.
  // Resend is the backup when no Gmail is connected.
  const agencyId = getSiteAgencyId()
  const secret = (name: string) => getAgencySecret(agencyId, name, process.env[name] || "").catch(() => process.env[name] || "")
  const gmailConnected = await hasGmailConnection(agencyId)
  const gmailEmail = gmailConnected ? normalizeEmailAddress(await secret("GMAIL_CONNECTED_EMAIL")) : ""
  const apiKey = await secret("RESEND_API_KEY")
  const from = normalizeEmailAddress(await secret("EMAIL_FROM"))
  const to = gmailEmail || normalizeEmailAddress(await secret("EMAIL_REPLY_TO")) || from
  if (to && (gmailEmail || (apiKey && from))) {
    const stars = (n?: unknown) => (typeof n === "number" ? `${"★".repeat(n)}${"☆".repeat(5 - n)}` : "—")
    const rows: [string, string][] = [
      ["Name", name],
      ["Email", email],
      ["Company", (feedback.company as string) || "—"],
      ["Overall", stars(overall)],
      ["Quality of work", stars(feedback.quality)],
      ["Communication", stars(feedback.communication)],
      ["On time", onTime ? ON_TIME[onTime] : "—"],
      ["What went well", (feedback.wentWell as string) || "—"],
      ["What could be better", (feedback.couldImprove as string) || "—"],
      ["Would recommend", feedback.recommend === undefined ? "—" : `${feedback.recommend} / 10`],
      ["Testimonial OK", feedback.testimonialOk === undefined ? "—" : feedback.testimonialOk ? "Yes" : "No"],
      ["Anything else", (feedback.other as string) || "—"],
    ]
    const html = `<h2>New feedback from ${escapeHtml(name)}</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${rows
      .map(([label, value]) => `<tr><td style="font-weight:700;vertical-align:top;">${escapeHtml(label)}</td><td style="white-space:pre-wrap;">${escapeHtml(value)}</td></tr>`)
      .join("")}</table><p><a href="${SITE_ORIGIN}/admin/feedback">See all feedback</a></p>`
    const plain = `New feedback from ${name}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\nSee all feedback: ${SITE_ORIGIN}/admin/feedback`
    const subject = `New feedback from ${name}`
    try {
      if (gmailEmail) {
        await sendGmailMessage(agencyId, { from: gmailEmail, to: [gmailEmail], replyTo: email, subject, text: plain, html })
      } else if (apiKey && from) {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({ from, to, reply_to: email, subject, html, text: plain }),
          cache: "no-store",
        })
      }
    } catch (error) {
      // The feedback is saved; a failed email must not fail the request.
      console.error("Feedback alert email failed:", error)
    }
  }

  return NextResponse.json({ ok: true })
}
