import { NextRequest, NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"

export const runtime = "nodejs"

/** Name of the httpOnly cookie the server uses to know a visitor is signed in. */
export const SESSION_COOKIE = "vcns_session"
/** Firebase session cookies can live at most 14 days. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14

/**
 * Mint a session cookie from a freshly issued Firebase ID token. The client
 * calls this right after sign-in (and on each load while signed in) so the
 * server can gate private routes before any page renders — no login flash.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { idToken?: unknown }
    const idToken = typeof body.idToken === "string" ? body.idToken : ""
    if (!idToken) return NextResponse.json({ error: "Missing token." }, { status: 400 })

    const { auth } = adminServices()
    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn: MAX_AGE_SECONDS * 1000 })

    const response = NextResponse.json({ ok: true })
    response.cookies.set({
      name: SESSION_COOKIE,
      value: sessionCookie,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE_SECONDS,
    })
    return response
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not start session." }, { status: 401 })
  }
}

/** Clear the cookie on sign-out so the server stops treating the visitor as signed in. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.set({ name: SESSION_COOKIE, value: "", httpOnly: true, path: "/", maxAge: 0 })
  return response
}
