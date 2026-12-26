import { createHmac, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"

import { setPlatformSecret, setCompanySecret } from "@/lib/server/platform-secrets"
import { GOOGLE_CALENDAR_EVENTS_SCOPE, gmailProfile, googleOAuthConfig } from "@/lib/server/google-gmail"

const STATE_COOKIE = "visualhq-google-oauth-state"

function stateSecret() {
  return process.env.GOOGLE_GMAIL_CLIENT_SECRET || "visualhq-google-oauth-state"
}

function decodeState(value: string) {
  const [payload, signature] = value.split(".")
  if (!payload || !signature) return null
  const expected = createHmac("sha256", stateSecret()).update(payload).digest("base64url")
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { companyId?: string; returnTo?: string; exp?: number }
    return parsed.exp && parsed.exp > Date.now() ? parsed : null
  } catch {
    return null
  }
}

function redirect(request: Request, status: "connected" | "error", message?: string, returnTo?: string) {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "")
  const safePath = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/admin/account/integrations"
  const url = new URL(`${origin}${safePath}`)
  url.searchParams.set("google", status)
  if (message) url.searchParams.set("message", message.slice(0, 180))
  const response = NextResponse.redirect(url)
  response.cookies.delete(STATE_COOKIE)
  return response
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const error = url.searchParams.get("error")
  const state = url.searchParams.get("state") || ""
  const code = url.searchParams.get("code") || ""
  const stateCookie = request.headers.get("cookie")?.match(new RegExp(`${STATE_COOKIE}=([^;]+)`))?.[1] || ""
  const decoded = state && stateCookie && state === stateCookie ? decodeState(state) : null
  const returnTo = decoded?.returnTo
  if (error) return redirect(request, "error", "Google mailbox connection was cancelled.", returnTo)
  if (!decoded) return redirect(request, "error", "The Google connection expired. Start the connection again.", returnTo)
  if (!code) return redirect(request, "error", "Google did not return an authorization code.", returnTo)

  try {
    const config = googleOAuthConfig(decoded.companyId?.trim() ? "shared" : "admin")
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri, grant_type: "authorization_code" }),
      cache: "no-store",
    })
    const tokens = await tokenResponse.json().catch(() => ({})) as { refresh_token?: string; scope?: string; id_token?: string; error_description?: string; error?: string }
    if (!tokenResponse.ok || !tokens.refresh_token) throw new Error(tokens.error_description || tokens.error || "Google did not return a refresh token.")
    const companyId = decoded.companyId?.trim() || ""
    // Company connections can't read the Gmail profile; the sign-in token (straight from Google) carries the address.
    const tokenEmail = (() => {
      try { return String(JSON.parse(Buffer.from((tokens.id_token || "").split(".")[1] || "", "base64url").toString("utf8")).email || "") } catch { return "" }
    })()
    if (companyId && !tokenEmail) throw new Error("Google did not confirm the company email address. Reconnect Gmail.")
    const writeSecret = (name: string, value: string) => companyId
      ? setCompanySecret(companyId, name, value)
      : setPlatformSecret(name, value)
    await writeSecret("GMAIL_REFRESH_TOKEN", tokens.refresh_token)
    if (!companyId) await setPlatformSecret("GMAIL_OAUTH_CLIENT", config.client)
    const grantedScopes = (tokens.scope || "").split(/\s+/)
    await writeSecret("GOOGLE_CALENDAR_CONNECTED", String(grantedScopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE)))
    const connectedEmail = companyId ? tokenEmail : (await gmailProfile())?.emailAddress || tokenEmail
    if (!connectedEmail) throw new Error("Google did not return an email address.")
    await writeSecret("GMAIL_CONNECTED_EMAIL", connectedEmail)
    await writeSecret("GMAIL_CONNECTED_AT", new Date().toISOString())
    return redirect(request, "connected", undefined, returnTo)
  } catch (error) {
    return redirect(request, "error", error instanceof Error ? error.message : "Google mailbox connection failed.", returnTo)
  }
}
