import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { normalizeEmailAddress } from "@/lib/server/email-branding"
import { hasGmailConnection, sendGmailMessage } from "@/lib/server/google-gmail"
import { getPlatformSecret } from "@/lib/server/platform-secrets"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : ""
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

/** Saves a suggestion from the form on /integrations and emails VisualCNS. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const integration = clean(body?.integration, 120)
  const email = clean(body?.email, 200)
  if (!integration) return NextResponse.json({ error: "Add the integration's name." }, { status: 400 })
  if (!EMAIL_PATTERN.test(email)) return NextResponse.json({ error: "Add a valid email address." }, { status: 400 })

  // Save first so nothing is lost if email is down.
  try {
    await adminServices().db.collection("integrationSuggestions").add({ integration, email, createdAt: FieldValue.serverTimestamp() })
  } catch {
    return NextResponse.json({ error: "Couldn't send your suggestion. Try again." }, { status: 503 })
  }

  // The same route as feedback: the connected Gmail, to its own inbox, else Resend.
  try {
    const secret = (name: string) => getPlatformSecret(name, process.env[name] || "").catch(() => process.env[name] || "")
    const subject = `Integration suggestion: ${integration}`
    const text = `Integration: ${integration}\nFrom: ${email}`
    const gmail = (await hasGmailConnection()) ? normalizeEmailAddress(await secret("GMAIL_CONNECTED_EMAIL")) : ""
    if (gmail) {
      await sendGmailMessage({ from: gmail, to: [gmail], replyTo: email, subject, text, html: `<p>${escapeHtml(text).replace(/\n/g, "<br />")}</p>` })
    } else {
      const apiKey = await secret("RESEND_API_KEY")
      const from = normalizeEmailAddress(await secret("EMAIL_FROM"))
      const to = normalizeEmailAddress(await secret("EMAIL_REPLY_TO")) || from
      if (apiKey && from) {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({ from, to, reply_to: email, subject, text }),
          cache: "no-store",
        })
        if (!response.ok) console.error("Integration suggestion email failed:", response.status)
      }
    }
  } catch (error) {
    // The suggestion is saved; a failed email must not fail the request.
    console.error("Integration suggestion email failed:", error)
  }

  return NextResponse.json({ ok: true })
}
