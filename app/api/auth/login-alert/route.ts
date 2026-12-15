import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { getSiteAgencyId } from "@/lib/require-agency-id"
import { getAgencySecret } from "@/lib/server/agency-secrets"
import { normalizeEmailAddress } from "@/lib/server/email-branding"
import { hasGmailConnection, sendGmailMessage } from "@/lib/server/google-gmail"

const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://www.visualcns.com"

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

/**
 * Emails the agency when someone signs in. Called by the browser right after a
 * sign-in, with that person's ID token, so only a real sign-in can trigger it.
 * Sent like the feedback alert: through the connected Gmail, else Resend.
 */
export async function POST(request: Request) {
  const authorization = request.headers.get("authorization")
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""
  if (!idToken) return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  const { auth } = adminServices()
  const decoded = await auth.verifyIdToken(idToken).catch(() => null)
  if (!decoded) return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  // Only a token minted moments ago counts as a fresh sign-in, so an old session can't resend it.
  if (Date.now() / 1000 - (decoded.auth_time ?? 0) > 5 * 60) return NextResponse.json({ ok: true, skipped: true })

  const agencyId = getSiteAgencyId()
  const secret = (name: string) => getAgencySecret(agencyId, name, process.env[name] || "").catch(() => process.env[name] || "")
  const gmailConnected = await hasGmailConnection(agencyId)
  const gmailEmail = gmailConnected ? normalizeEmailAddress(await secret("GMAIL_CONNECTED_EMAIL")) : ""
  const apiKey = await secret("RESEND_API_KEY")
  const from = normalizeEmailAddress(await secret("EMAIL_FROM"))
  const to = gmailEmail || normalizeEmailAddress(await secret("EMAIL_REPLY_TO")) || from
  if (!to || !(gmailEmail || (apiKey && from))) return NextResponse.json({ ok: true, skipped: true })

  const email = decoded.email || ""
  // Your own sign-ins don't need an alert.
  if (email && normalizeEmailAddress(email) === to) return NextResponse.json({ ok: true, skipped: true })

  const name = (typeof decoded.name === "string" && decoded.name) || email || decoded.uid
  const method = decoded.firebase?.sign_in_provider === "google.com" ? "Google" : "Email and password"
  const when = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email || "—"],
    ["Signed in with", method],
    ["When", `${when} (Lagos time)`],
  ]
  const subject = `${name} signed in`
  const html = `<h2>${escapeHtml(subject)}</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${rows
    .map(([label, value]) => `<tr><td style="font-weight:700;">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table><p><a href="${SITE_ORIGIN}/admin">Open VisualCNS</a></p>`
  const text = `${subject}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}`

  try {
    if (gmailEmail) {
      await sendGmailMessage(agencyId, { from: gmailEmail, to: [gmailEmail], subject, text, html })
    } else {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `login-${decoded.uid}-${decoded.auth_time}` },
        body: JSON.stringify({ from, to, subject, html, text }),
        cache: "no-store",
      })
    }
  } catch (error) {
    // A failed alert must never get in the way of signing in.
    console.error("Sign-in alert email failed:", error)
  }
  return NextResponse.json({ ok: true })
}
